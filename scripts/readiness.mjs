// The Readiness pass (AI, capped). For each vendor and organisation, Claude searches its own pages and official
// sources and writes short sentences on its products in scope and its post-quantum progress, each with the page it
// comes from and words copied from that page. The script reads every page itself and keeps a sentence only if:
// the page is the entity's own or official, the quote is on the page word for word, and every figure in the sentence
// is in the quote. Claude also gives a stage on a fixed scale; a new stage needs OpenAI to agree, otherwise the old
// one stands and the new one is shown as under review. Those judged longest ago go first; each is redone monthly.
//
//   node scripts/readiness.mjs [--budget=1] [--max=10]      results in data/readiness.json
// Settings: "readiness" in agents/models.json; prompts agents/prompts/readiness.md and readiness2.md.
import fs from 'node:fs';
import path from 'node:path';
import { norm, numbersIn } from './verify.mjs';
import { readPage } from './source-search.mjs';
import { passages } from './claims-backfill.mjs';
import { entities, host, ownHost } from './opinions.mjs';
import { Meter, CapReached, makeAsk, makeSearch, withMonthCap } from './ai.mjs';
import { monthSpent } from './weekly.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DAY = 864e5;
export const STAGES = ['in use', 'being tested', 'plan published', 'no public plan', "can't tell"];
export const LABEL_READY = 'AI-written from its own or official pages, not checked by a person. Every sentence’s quote is checked word for word against the page by a script; a new stage needs two AIs to agree.';
const str = { type: 'string' };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const sentence = obj({ text: str, url: str, title: str, quote: str });
export const TOOL = {
  name: 'report_readiness', description: 'Give the sentences you wrote, each with its page and quote, and the stage.',
  input_schema: obj({ products: { type: 'array', items: sentence }, progress: { type: 'array', items: sentence },
    stage: { type: 'string', enum: STAGES }, stageWhy: str }),
};
export const SCHEMA2 = obj({ stage: { type: 'string', enum: STAGES }, reason: str });
export const SCHEMA_QUOTE = obj({ quote: str });

// Which entities to do this run: never done first, then the oldest, once a month at most
export function due(ents, store, today, everyDays = 28) {
  const at = e => store.entities.find(x => x.key === e.key)?.tried || '';
  return ents.filter(e => !at(e) || (Date.parse(today) - Date.parse(at(e))) / DAY >= everyDays)
    .sort((a, b) => at(a).localeCompare(at(b)));
}

// Is one sentence acceptable? (pure; tested)
export function checkSentence(e, s, page, official = []) {
  const h = host(s.url);
  if (!/^https:\/\//.test(s.url)) return 'not an https address';
  if (!ownHost(e.name, h) && !official.some(r => new RegExp(r, 'i').test(h))) return `${h} is neither its own site nor an official one`;
  if (!s.text?.trim() || s.text.length > 320) return 'no sentence, or longer than one sentence';
  if (!page?.ok) return `page could not be read (${page?.kind || 'error'})`;
  if (!s.quote?.trim() || !norm(page.text).includes(norm(s.quote))) return 'quote not on the page word for word';
  const inQuote = new Set(numbersIn(s.quote));
  const missing = numbersIn(s.text).filter(n => !inQuote.has(n));
  if (missing.length) return `figures not in the quote: ${missing.join(', ')}`;
  return null;
}

export async function readinessPass({ ents, store, search, ask, askQuote = null, prompts, today, cfg, official = [], read = readPage, max = 10, log = console.log }) {
  const todo = due(ents, store, today, cfg.everyDays).slice(0, max);
  const done = [], held = [];
  let stopped = null;
  async function one(e) {
    const was = store.entities.find(x => x.key === e.key);
    const user = `<entity kind="${e.kind}">\nName: ${e.name}\nWhat this site said on 16 Jul 2026 (may be out of date or wrong): ${e.now}\n` +
      (e.own.length ? `Its own pages this site knew of: ${e.own.join(' ')}\n` : '') +
      (was?.stage ? `Last stage: ${was.stage} (${was.date})\n` : '') + '</entity>';
    let r;
    try { r = await search({ job: 'readiness', system: prompts.readiness, user, tool: TOOL }); }
    catch (err) { if (!(err instanceof CapReached)) throw err; stopped = err.message; return; }
    if (r.error) { log(`${e.name}: ${r.error}`); return; }
    const keep = async list => {
      const out = [];
      for (let s of (list || []).slice(0, 6)) {
        const page = /^https:\/\//.test(s.url) ? await read(s.url) : null;
        let why = checkSentence(e, s, page, official);
        // A sentence whose only fault is a quote not copied exactly: a second, cheap call looks for the exact words
        // on the page itself (the same checks then apply)
        if (why === 'quote not on the page word for word' && askQuote) {
          const q = await askQuote('claude', { job: 'readiness quotes', system: prompts.quote, schema: SCHEMA_QUOTE,
            user: `<sentence>${s.text}</sentence>\n<page url="${s.url}">\n${passages(page.text, { text: s.text, figures: numbersIn(s.text) }, 4000)}\n</page>` });
          if (!q.error && q.json.quote?.trim()) { const s2 = { ...s, quote: q.json.quote.trim() }; why = checkSentence(e, s2, page, official); if (!why) s = s2; }
        }
        if (why) held.push({ date: today, entity: e.name, text: s.text, url: s.url, reason: why, by: r.model });
        else out.push({ text: s.text.trim(), url: s.url, title: s.title || page.title || host(s.url), quote: s.quote, checked: today });
      }
      return out;
    };
    const products = await keep(r.json.products), progress = await keep(r.json.progress);
    const entry = was || { key: e.key, kind: e.kind, name: e.name };
    if (!was) store.entities.push(entry);
    entry.tried = today;
    if (!products.length && !progress.length) { log(`${e.name}: no sentence passed the checks; ${was?.date ? 'kept the earlier ones' : 'nothing to show yet'}`); return; }
    Object.assign(entry, { date: today, by: r.model, products, progress, label: LABEL_READY });
    // The stage: a new one needs a second AI to agree, from the checked sentences and quotes only
    const stage = STAGES.includes(r.json.stage) ? r.json.stage : "can't tell";
    if (stage !== entry.stage) {
      const s = await ask('openai', { job: 'readiness second opinion', system: prompts.readiness2, schema: SCHEMA2,
        user: `Vendor or organisation: ${e.name}\nStage put forward: ${stage}\nWhy: ${r.json.stageWhy}\n\nChecked sentences, each with words copied from its page:\n` +
          [...products, ...progress].map(x => `- ${x.text}\n  Page: ${x.url}\n  Quote: "${x.quote}"`).join('\n') });
      const second = s.error ? null : { model: s.model, stage: s.json.stage, reason: s.json.reason };
      if (second && second.stage === stage) {
        (entry.stages ||= []).push({ date: today, stage, why: r.json.stageWhy, by: r.model, second });
        Object.assign(entry, { stage, stageWhy: r.json.stageWhy, second, underReview: null });
      } else {
        entry.underReview = second ? `${r.model} says ${stage}; ${second.model} says ${second.stage}. ${entry.stage ? 'The earlier stage stands' : 'No stage is shown'} until they agree.`
          : `${r.model} says ${stage}; no second opinion this time (${s.error}).`;
      }
    } else entry.underReview = null;
    done.push(e.name);
    log(`${e.name}: ${products.length + progress.length} sentences kept; stage ${entry.stage || 'none yet'}${entry.underReview ? ' (new one under review)' : ''}`);
  }
  const queue = [...todo];
  await Promise.all(Array.from({ length: cfg.parallel || 1 }, async () => { for (let e; !stopped && (e = queue.shift());) await one(e); }));
  return { done, held, waiting: todo.length - done.length, stopped };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
  const today = new Date().toISOString().slice(0, 10);
  const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const base = withMonthCap(J('agents/models.json'), today.slice(0, 7));
  const runs = J('data/run.json').runs;
  const left = Math.max(0, base.capGBP - monthSpent(runs, today.slice(0, 7)));
  const budget = Math.min(+(arg('budget') || base.readiness.weeklyBudgetGBP || 1), left);
  console.log(`Budget £${budget.toFixed(2)} (£${left.toFixed(2)} left of this month's £${base.capGBP} cap).`);
  const cfg = { ...base, capGBP: budget, search: { ...base.search, ...base.readiness } };
  const meter = new Meter(cfg, 0);
  const rules = fs.readFileSync(path.join(ROOT, 'agents', 'RULES.md'), 'utf8');
  const P = f => fs.readFileSync(path.join(ROOT, 'agents', 'prompts', f), 'utf8').replace('{{RULES}}', rules);
  const file = path.join(ROOT, 'data', 'readiness.json');
  const store = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { entities: [] };
  const res = await readinessPass({ ents: entities(J('data/vendors.json'), J('data/orgs.json')), store, today, cfg,
    search: makeSearch(cfg, meter), ask: makeAsk(cfg, meter), askQuote: makeAsk({ ...cfg, claude: { ...cfg.claude, effort: 'low', maxTokens: 4000 } }, meter),
    prompts: { readiness: P('readiness.md'), readiness2: P('readiness2.md'), quote: P('readiness-quote.md') },
    official: J('agents/sources.json').officialHosts || [], max: +(arg('max') || base.readiness.perWeek || 10) });
  store.held = [...res.held, ...(store.held || [])].slice(0, 200);
  fs.writeFileSync(file, JSON.stringify(store, null, 1) + '\n');
  const line = `Readiness: ${res.done.length} done, ${res.held.length} sentences held back, ${res.waiting} waiting; cost £${meter.spentGBP.toFixed(2)} (budget £${budget.toFixed(2)}).`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Readiness ${today}\n\n${line}${res.stopped ? ` Stopped: ${res.stopped}` : ''}\n\nDone: ${res.done.join(', ') || 'none'}\n`);
  const runFile = path.join(ROOT, 'data', 'run.json');
  const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
  run.runs.unshift({ date: today, job: 'readiness', read: 0, signals: 0, held: res.held.length, clockMoved: false, models: [...new Set(meter.calls.map(c => c.model))], costGBP: +meter.spentGBP.toFixed(4), monthGBP: null, capGBP: budget, notes: [line], calls: meter.calls });
  fs.writeFileSync(runFile, JSON.stringify(run, null, 1) + '\n');
}
