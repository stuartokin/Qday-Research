// Vendor scores, re-scored by two AIs (AI, capped). Each vendor's five scores (data/sublabels.json, maxima in
// data/submax.json) are scored by Claude and by OpenAI separately, from the vendor's checked Readiness sentences
// (data/readiness.json), its latest agreed verdict and stage, and the earlier unchecked summary. Where the two agree
// closely (within tolerance of the part's maximum) the new score is their average; where they do not, the old score
// stands for that part and the disagreement is recorded. Vendors with no checked sentences wait.
// Each vendor records when it was scored ("scored"), shown on the page as the score's age.
//
//   node scripts/rescore.mjs [--budget=1] [--max=5] [--all]   --all: every vendor with evidence, however recent
// Settings: "rescore" in agents/models.json; prompt agents/prompts/rescore.md. History: data/scores.json.
import fs from 'node:fs';
import path from 'node:path';
import { Meter, CapReached, makeAsk, withMonthCap } from './ai.mjs';
import { monthSpent } from './weekly.mjs';
import { current } from './opinions.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const SCHEMA = obj({ scores: { type: 'array', items: { type: 'integer' } }, why: { type: 'array', items: { type: 'string' } } });
export const LABEL_SCORE = 'AI opinion, not checked by a person: two AIs scored this separately from checked evidence; where they differ by much, the earlier score stands.';

// The evidence block both AIs see (pure; tested)
export function evidence(v, r, verdict) {
  const sent = [...(r?.products || []), ...(r?.progress || [])];
  return `Vendor: ${v.n}\n\nChecked sentences:\n${sent.map(x => `- ${x.text}\n  Page: ${x.url}\n  Quote: "${x.quote}"`).join('\n') || '- none'}\n\n` +
    `Stage (agreed by two AIs): ${r?.stage || 'none'}\nLatest verdict: ${verdict ? `${verdict.verdict} (${verdict.date}): ${verdict.summary}` : 'none'}\n\n` +
    `Earlier summary (July 2026, not checked): Products: ${v.prod} Cryptography: ${v.crypto} Why: ${v.why || ''}\nEarlier scores: ${(v.s || []).join(', ')}`;
}
// Two AIs' scores to the new ones (pure; tested). tol: share of each part's maximum the two may differ by.
export function combine(old, a, b, max, tol = 0.2) {
  const ok = x => Array.isArray(x) && x.length === max.length && x.every(n => Number.isFinite(+n));
  if (!ok(a) || !ok(b)) return null;
  const clamp = (n, i) => Math.max(0, Math.min(max[i], Math.round(+n)));
  const A = a.map(clamp), B = b.map(clamp), off = [];
  const s = max.map((m, i) => { if (Math.abs(A[i] - B[i]) <= Math.ceil(m * tol)) return Math.round((A[i] + B[i]) / 2); off.push(i); return old[i]; });
  return { s, a: A, b: B, off };
}
// Which vendors to do: those with checked sentences, never scored since the evidence was written first (pure; tested)
export function todo(vendors, store, all = false) {
  return vendors.filter(v => { const r = store.entities.find(e => e.key === `vendor:${v.n}`); const n = (r?.products?.length || 0) + (r?.progress?.length || 0);
    return n > 0 && (all || !v.scored || (r.date && r.date > v.scored)); })
    .sort((a, b) => String(a.scored || '').localeCompare(String(b.scored || '')));
}

export async function rescorePass({ vendors, store, verdicts, max, ask, prompt, today, all = false, limit = 5, log = () => {} }) {
  const list = todo(vendors, store, all).slice(0, limit), done = [], hist = [];
  for (const v of list) {
    const r = store.entities.find(e => e.key === `vendor:${v.n}`), vd = current(verdicts[`vendor:${v.n}`]);
    const user = evidence(v, r, vd);
    let A, B;
    try { [A, B] = await Promise.all(['claude', 'openai'].map(p => ask(p, { job: 'rescore', system: prompt, user, schema: SCHEMA }))); }
    catch (e) { if (e instanceof CapReached) { log(`rescore: stopped (${e.message})`); break; } throw e; }
    if (A.error || B.error) { log(`rescore ${v.n}: ${A.error || B.error}`); continue; }
    const c = combine(v.s, A.json.scores, B.json.scores, max);
    if (!c) { log(`rescore ${v.n}: an answer was not five scores`); continue; }
    hist.push({ key: `vendor:${v.n}`, date: today, old: v.s, new: c.s, [A.model]: { scores: c.a, why: A.json.why }, [B.model]: { scores: c.b, why: B.json.why }, ...(c.off.length ? { disagreed: c.off } : {}) });
    Object.assign(v, { s: c.s, scored: today, scoredBy: [A.model, B.model], scoreLabel: LABEL_SCORE, ...(c.off.length ? { scoreSplit: c.off } : { scoreSplit: undefined }) });
    if (!c.off.length) delete v.scoreSplit;
    done.push(v.n); log(`rescore ${v.n}: ${c.s.join('/')} (was ${(hist.at(-1).old || []).join('/')})${c.off.length ? `; parts ${c.off.map(i => i + 1).join(', ')} disputed, kept` : ''}`);
  }
  return { done, hist, waiting: todo(vendors, store, all).length - done.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
  const today = new Date().toISOString().slice(0, 10);
  const F = f => path.join(ROOT, f), J = f => JSON.parse(fs.readFileSync(F(f), 'utf8'));
  const base = withMonthCap(J('agents/models.json'), today.slice(0, 7)), set = base.rescore || {};
  const runs = J('data/run.json').runs, left = Math.max(0, base.capGBP - monthSpent(runs, today.slice(0, 7)));
  const budget = Math.min(+(arg('budget') || set.weeklyBudgetGBP || 0.5), left);
  console.log(`Budget £${budget.toFixed(2)} (£${left.toFixed(2)} left of this month's £${base.capGBP} cap).`);
  const cfg = { ...base, capGBP: budget }, meter = new Meter(cfg, 0);
  const rules = fs.readFileSync(F('agents/RULES.md'), 'utf8'), prompt = fs.readFileSync(F('agents/prompts/rescore.md'), 'utf8').replace('{{RULES}}', rules);
  const vendors = J('data/vendors.json'), lines = [];
  const res = await rescorePass({ vendors, store: J('data/readiness.json'), verdicts: J('data/verdicts.json').history || {}, max: J('data/submax.json'),
    ask: makeAsk(cfg, meter), prompt, today, all: process.argv.includes('--all'), limit: +(arg('max') || set.perWeek || 5), log: m => { lines.push(m); console.log(m); } });
  fs.writeFileSync(F('data/vendors.json'), JSON.stringify(vendors, null, 1) + '\n');
  const sf = F('data/scores.json'), sc = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : { _readme: 'Vendor re-scores by two AIs (scripts/rescore.mjs): old and new scores, each AI\'s scores and reasons, and the parts they disagreed on (kept at the old score).', history: [] };
  sc.history.push(...res.hist); fs.writeFileSync(sf, JSON.stringify(sc, null, 1) + '\n');
  const line = `Re-score: ${res.done.length} vendors, ${res.waiting} waiting; cost £${meter.spentGBP.toFixed(2)} (budget £${budget.toFixed(2)}).`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Re-score ${today}\n\n${line}\n\n${lines.map(l => '- ' + l).join('\n')}\n`);
  const run = J('data/run.json');
  run.runs.unshift({ date: today, job: 'rescore', read: 0, signals: 0, held: 0, clockMoved: false, models: [...new Set(meter.calls.map(c => c.model))], costGBP: +meter.spentGBP.toFixed(4), monthGBP: null, capGBP: budget, notes: [line], calls: meter.calls });
  fs.writeFileSync(F('data/run.json'), JSON.stringify(run, null, 1) + '\n');
}
