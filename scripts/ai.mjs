// Asking the two AIs for answers in a fixed JSON shape, and counting what it costs.
// Claude: Anthropic's SDK, structured output (output_config.format). OpenAI: the Responses API, json_schema format.
// Models and prices come from agents/models.json. Keys come from the environment (GitHub secrets), never from files.
import Anthropic from '@anthropic-ai/sdk';

export class Meter {
  constructor(cfg, spentGBP = 0) { this.cfg = cfg; this.spentGBP = spentGBP; this.calls = []; }
  price(provider, model) {
    if (provider === 'search') return this.cfg.search.usdPerMTok;
    const p = provider === 'claude' ? this.cfg.claude.usdPerMTok : this.cfg.openai.usdPerMTok[model] || this.cfg.openai.usdPerMTok[this.cfg.openai.model];
    return p;
  }
  costGBP(provider, model, inTok, outTok, searches = 0) {
    const p = this.price(provider, model);
    return ((inTok * p.in + outTok * p.out) / 1e6 + searches * (this.cfg.search?.usdPerSearch || 0)) * this.cfg.usdToGbp;
  }
  // Worst case for a call: input ~ chars/3.5 tokens, output at its maximum
  wouldPass(provider, model, chars, maxOut) {
    return this.spentGBP + this.costGBP(provider, model, Math.ceil(chars / 3.5), maxOut) > this.cfg.capGBP;
  }
  add(provider, model, job, usage) {
    const c = this.costGBP(provider, model, usage.in, usage.out, usage.searches || 0);
    this.spentGBP += c;
    this.calls.push({ provider, model, job, in: usage.in, out: usage.out, ...(usage.searches ? { searches: usage.searches } : {}), costGBP: +c.toFixed(4) });
    return c;
  }
}

export class CapReached extends Error {}

// The monthly cap for a month ("YYYY-MM"): capByMonth[month] when set (e.g. a raised cap while Stuart is building),
// otherwise the standing capGBP. So a raise for one month ends by itself when the month does.
export function monthCap(cfg, month) { const m = cfg.capByMonth || {}; return m[month] != null ? m[month] : cfg.capGBP; }
export function withMonthCap(cfg, month) { return { ...cfg, capGBP: monthCap(cfg, month) }; }

export function makeAsk(cfg, meter, env = process.env) {
  const claude = env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 3, timeout: 10 * 60 * 1000 }) : null;
  let openaiModel = cfg.openai.model, openaiNote = '';

  async function askClaude({ job, system, user, schema }) {
    if (!claude) return { error: 'ANTHROPIC_API_KEY is not set' };
    const model = cfg.claude.model;
    if (meter.wouldPass('claude', model, system.length + user.length, cfg.claude.maxTokens)) throw new CapReached(`Monthly cap of £${cfg.capGBP} would be passed`);
    try {
      const r = await claude.beta.messages.create({
        model, max_tokens: cfg.claude.maxTokens,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        output_config: { effort: cfg.claude.effort, format: { type: 'json_schema', schema } },
        system, messages: [{ role: 'user', content: user }],
      });
      const used = r.model || model;
      meter.add('claude', model, job, { in: (r.usage?.input_tokens || 0) + (r.usage?.cache_creation_input_tokens || 0) + (r.usage?.cache_read_input_tokens || 0), out: r.usage?.output_tokens || 0 });
      if (r.stop_reason === 'refusal') return { model: used, error: 'Claude declined' };
      if (r.stop_reason === 'max_tokens') return { model: used, error: 'Claude ran out of room' };
      const text = r.content.filter(b => b.type === 'text').map(b => b.text).join('');
      return { model: used, json: JSON.parse(text) };
    } catch (e) {
      if (e instanceof CapReached) throw e;
      if (e instanceof SyntaxError) return { model, error: 'Claude did not return valid JSON' };
      if (e instanceof Anthropic.APIError) return { model, error: `Claude ${e.status ?? ''}: ${String(e.message).slice(0, 200)}` };
      return { model, error: String(e.message || e).slice(0, 200) };
    }
  }

  async function askOpenAI({ job, system, user, schema }) {
    if (!env.OPENAI_API_KEY) return { error: 'OPENAI_API_KEY is not set' };
    if (meter.wouldPass('openai', openaiModel, system.length + user.length, cfg.openai.maxTokens)) throw new CapReached(`Monthly cap of £${cfg.capGBP} would be passed`);
    const call = m => fetch('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: m, instructions: system, input: [{ role: 'user', content: user }], max_output_tokens: cfg.openai.maxTokens,
        text: { format: { type: 'json_schema', name: job.replace(/[^a-z0-9_]/gi, '_'), schema, strict: true } } }),
      signal: AbortSignal.timeout(5 * 60 * 1000),
    });
    try {
      let r = await call(openaiModel), j = await r.json().catch(() => ({}));
      // OpenAI's newest models need the organisation verified; until then use the fallback and say so (energy-resilience 4.187)
      if (!r.ok && /verif/i.test(j?.error?.message || '') && cfg.openai.fallback && openaiModel !== cfg.openai.fallback) {
        openaiNote = ` (${openaiModel} needs OpenAI organisation verification)`; openaiModel = cfg.openai.fallback;
        r = await call(openaiModel); j = await r.json().catch(() => ({}));
      }
      if (!r.ok) return { model: openaiModel, error: `OpenAI ${r.status}: ${String(j?.error?.message || '').slice(0, 200)}` };
      meter.add('openai', openaiModel, job, { in: j.usage?.input_tokens || 0, out: j.usage?.output_tokens || 0 });
      let text = '';
      for (const it of j.output || []) if (it.type === 'message') for (const c of it.content || []) {
        if (c.type === 'refusal') return { model: openaiModel + openaiNote, error: 'OpenAI declined' };
        if (c.type === 'output_text') text += c.text || '';
      }
      if (!text) return { model: openaiModel + openaiNote, error: `OpenAI returned no text (${j.status || ''})` };
      return { model: (j.model || openaiModel) + openaiNote, json: JSON.parse(text) };
    } catch (e) {
      if (e instanceof SyntaxError) return { model: openaiModel, error: 'OpenAI did not return valid JSON' };
      return { model: openaiModel, error: String(e.message || e).slice(0, 200) };
    }
  }

  return (provider, req) => (provider === 'claude' ? askClaude(req) : askOpenAI(req));
}

// Web search (Claude's own search tool, run on Anthropic's servers): Claude searches, then answers by calling the
// `tool` given (a fixed JSON shape). Its answer is only a list of pages to read: the scripts read them and check every
// word themselves. Model, effort, searches per call and prices: "search" in agents/models.json.
export function makeSearch(cfg, meter, env = process.env) {
  const s = cfg.search;
  const client = env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 3, timeout: 10 * 60 * 1000 }) : null;
  return async function search({ job, system, user, tool }) {
    if (!client) return { error: 'ANTHROPIC_API_KEY is not set' };
    // Worst case: search results can add a lot of reading; s.worstInTok allows for it
    // Searching may use only part of the budget (s.shareOfBudget): the rest is kept for checking the pages it finds
    const cap = cfg.capGBP * (s.shareOfBudget || 1);
    const worst = meter.costGBP('search', s.model, Math.ceil((system.length + user.length) / 3.5) + s.worstInTok, s.maxTokens, s.maxUses);
    if (meter.spentGBP + worst > cap) throw new CapReached(`Search budget of £${cap.toFixed(2)} would be passed`);
    const messages = [{ role: 'user', content: user }];
    const used = { in: 0, out: 0, searches: 0 };
    let answer = null, model = s.model, nudged = false;
    try {
      for (let turn = 0; turn < 5 && !answer; turn++) {
        const r = await client.messages.create({
          model: s.model, max_tokens: s.maxTokens, output_config: { effort: s.effort }, system, messages,
          tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: s.maxUses }, { ...tool, strict: true }],
        });
        model = r.model || model;
        used.in += (r.usage?.input_tokens || 0) + (r.usage?.cache_creation_input_tokens || 0) + (r.usage?.cache_read_input_tokens || 0);
        used.out += r.usage?.output_tokens || 0;
        used.searches += r.usage?.server_tool_use?.web_search_requests || 0;
        const call = r.content.find(b => b.type === 'tool_use' && b.name === tool.name);
        if (call) { answer = call.input; break; }
        if (r.stop_reason === 'refusal') break;
        messages.push({ role: 'assistant', content: r.content });
        // A long search pauses; sending its turn back lets it carry on. Otherwise ask once for the answer.
        if (r.stop_reason !== 'pause_turn') { if (nudged) break; nudged = true; messages.push({ role: 'user', content: `Now give your answer with the ${tool.name} tool.` }); }
      }
    } catch (e) {
      meter.add('search', s.model, job, used);
      if (e instanceof Anthropic.APIError) return { model, error: `Claude ${e.status ?? ''}: ${String(e.message).slice(0, 200)}` };
      return { model, error: String(e.message || e).slice(0, 200) };
    }
    meter.add('search', s.model, job, used);
    return answer ? { model, json: answer, searches: used.searches } : { model, error: 'Claude gave no answer' };
  };
}
