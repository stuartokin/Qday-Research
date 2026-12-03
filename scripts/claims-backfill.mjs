// The quote finder (AI): for claims whose source can be read but has no supporting quote yet, Claude picks the
// exact words from the source; scripts/sources-check.mjs's `assess` then checks them word for word. Nothing is
// invented: a claim with no supporting words stays "quote-missing", with a note.
//
//   node scripts/claims-backfill.mjs [--budget=3] [--max=400]   after scripts/sources-check.mjs in the same run
import fs from 'node:fs';
import path from 'node:path';
import { norm } from './verify.mjs';
import { load, save, counts, claimStatus } from './claims.mjs';
import { assess, cached } from './sources-check.mjs';
import { Meter, CapReached, makeAsk } from './ai.mjs';
import { monthSpent } from './weekly.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const STOP = new Set('the and for with that this from have has are was were its into than their they them which will would been also more most such only over under about after before other these those there where when what while within without across between including'.split(' '));
const words = s => [...new Set(norm(s).replace(/[^a-z0-9.\- ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)))];

// The parts of a source most likely to hold the claim: sentences scored by shared words and figures (pure; tested)
export function passages(text, claim, max = 2500) {
  const sents = String(text).replace(/\s+/g, ' ').split(/(?<=[.!?;:])\s+(?=[A-Z0-9“"(])/);
  const w = words(claim.text), figs = claim.figures;
  const score = sents.map(s => { const n = norm(s); return w.filter(x => n.includes(x)).length + 3 * figs.filter(f => n.includes(f)).length; });
  const keep = new Set();
  [...score.keys()].sort((a, b) => score[b] - score[a]).filter(i => score[i] > 1).slice(0, 12).forEach(i => [i - 1, i, i + 1].forEach(j => j >= 0 && j < sents.length && keep.add(j)));
  let out = '', last = -2;
  for (const i of [...keep].sort((a, b) => a - b)) { const piece = (i === last + 1 ? ' ' : ' … ') + sents[i]; if (out.length + piece.length > max) break; out += piece; last = i; }
  return out.trim();
}

const SCHEMA = { type: 'object', additionalProperties: false, required: ['answers'], properties: { answers: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['claim', 'source', 'quote', 'supports'],
  properties: { claim: { type: 'string' }, source: { type: 'integer' }, quote: { type: 'string' }, supports: { type: 'string', enum: ['yes', 'partly', 'no'] } } } } } };

export async function backfill({ claims, ask, prompt, today, max = 400, read = cached, log = console.log }) {
  const todo = claims.filter(c => c.kind === 'fact' && c.status !== 'confirmed' && c.sources.some(s => ['quote-missing', 'quote-not-found', 'partial'].includes(s.status) && !(s.searched && s.searchedFingerprint === s.fingerprint))).slice(0, max);
  let asked = 0, found = 0;
  for (let i = 0; i < todo.length; i += 8) {
    const batch = todo.slice(i, i + 8).map((c, k) => {
      const srcs = c.sources.map((s, j) => ({ s, j, page: ['quote-missing', 'quote-not-found', 'partial'].includes(s.status) ? read(s.url) : null })).filter(x => x.page?.ok);
      const each = Math.max(1200, Math.floor(5000 / Math.max(1, srcs.length)));
      return { key: `c${k + 1}`, c, srcs: srcs.map(x => ({ ...x, text: passages(x.page.text, c, each) })).filter(x => x.text) };
    }).filter(b => b.srcs.length);
    if (!batch.length) continue;
    const user = batch.map(b => `<claim key="${b.key}">\n${b.c.text}\n</claim>\n` + b.srcs.map(x => `<source number="${x.j + 1}" url="${x.s.url}">\n${x.text}\n</source>`).join('\n')).join('\n\n');
    const r = await ask('claude', { job: 'quotes', system: prompt, user, schema: SCHEMA });
    asked += batch.length;
    if (r.error) { log(`batch ${i / 8 + 1}: ${r.error}`); continue; }
    for (const b of batch) {
      const a = (r.json.answers || []).find(x => x.claim === b.key);
      for (const x of b.srcs) Object.assign(b.c.sources[x.j], { searched: today, searchedFingerprint: x.page.fingerprint });
      const hit = a && a.supports !== 'no' && a.quote && b.srcs.find(x => x.j === a.source - 1);
      if (!hit) { b.c.sources.forEach(s => { if (s.searched === today && s.status === 'quote-missing') s.note = `${r.model} found no words in this source that support the claim (${today}).`; }); b.c.status = claimStatus(b.c); continue; }
      // The script, not the AI, decides: the quote must be in the whole source word for word
      if (!norm(x_text(hit)).includes(norm(a.quote))) { hit.s.note = `${r.model} offered words that are not in the source word for word; not used.`; b.c.status = claimStatus(b.c); continue; }
      const checked = assess(b.c, { ...hit.s, quote: a.quote, quoteBy: r.model, quoteFound: today }, x_text(hit), today);
      if (a.supports === 'partly' && checked.status === 'confirmed') { checked.status = 'partial'; checked.note = `${r.model} judged that this quote supports only part of the claim.`; }
      b.c.sources[hit.j] = { ...b.c.sources[hit.j], ...checked };
      b.c.status = claimStatus(b.c);
      if (b.c.status === 'confirmed') found++;
    }
    log(`batch ${i / 8 + 1}: ${batch.length} claims; confirmed so far ${found}`);
  }
  return { asked, found };
}
const x_text = x => x.page.text;

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
  const today = new Date().toISOString().slice(0, 10);
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'agents', 'models.json'), 'utf8'));
  // Never more than is left of the month's cap (every job counts toward it)
  const runs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'run.json'), 'utf8')).runs;
  const left = Math.max(0, cfg.capGBP - monthSpent(runs, today.slice(0, 7)));
  const budget = Math.min(+(arg('budget') || 3), left);
  console.log(`Budget £${budget.toFixed(2)} (£${left.toFixed(2)} left of this month's £${cfg.capGBP} cap).`);
  const meter = new Meter({ ...cfg, capGBP: budget }, 0);
  const ask = makeAsk({ ...cfg, claude: { ...cfg.claude, effort: cfg.quotes?.effort || 'low', maxTokens: cfg.quotes?.maxTokens || 8000 } }, meter);
  const rules = fs.readFileSync(path.join(ROOT, 'agents', 'RULES.md'), 'utf8');
  const prompt = fs.readFileSync(path.join(ROOT, 'agents', 'prompts', 'quotes.md'), 'utf8').replace('{{RULES}}', rules);
  const reg = load();
  let res;
  try { res = await backfill({ claims: reg.claims, ask, prompt, today, max: +(arg('max') || 400) }); }
  catch (e) { if (!(e instanceof CapReached)) throw e; console.log(`Stopped: ${e.message}`); res = { asked: '?', found: '?' }; }
  save(reg.claims);
  const n = counts(reg.claims);
  console.log(`Asked about ${res.asked} claims; cost £${meter.spentGBP.toFixed(2)}.`, n);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    `### Quote finder ${today}\n\nAsked about ${res.asked} claims; cost £${meter.spentGBP.toFixed(2)} (budget £${budget}).\n\n${Object.entries(n).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`);
  const runFile = path.join(ROOT, 'data', 'run.json');
  const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
  run.runs.unshift({ date: today, job: 'quote finder', read: 0, signals: 0, held: 0, clockMoved: false, models: [...new Set(meter.calls.map(c => c.model))], costGBP: +meter.spentGBP.toFixed(4), monthGBP: null, capGBP: budget, notes: [`Asked about ${res.asked} claims.`], calls: meter.calls });
  fs.writeFileSync(runFile, JSON.stringify(run, null, 1) + '\n');
}
