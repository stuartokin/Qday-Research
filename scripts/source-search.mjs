// The source search (AI, capped). For factual claims with no checked source (no source at all, no supporting words
// in their sources, or sources that cannot be read), Claude searches the web for pages that state them, official
// material first. The script reads every page itself and accepts only words it finds there word for word
// (`assess`); the quote finder looks in pages Claude gave without exact words. A claim searched for and still
// without a checked source is "withdrawn": the page hides it, and it is searched for again after retryDays.
//
//   node scripts/source-search.mjs [--budget=1] [--max=500]   after scripts/sources-check.mjs in the same run
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { norm } from './verify.mjs';
import { readSource, SourceError, fingerprint } from './text.mjs';
import { load, save, counts, claimStatus } from './claims.mjs';
import { assess, cacheFile, cached, readVia, CACHE } from './sources-check.mjs';
import { backfill } from './claims-backfill.mjs';
import { Meter, CapReached, makeAsk, makeSearch, withMonthCap } from './ai.mjs';
import { monthSpent } from './weekly.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DAY = 864e5;
const KIND_RANK = { official: 0, paper: 1, company: 2, press: 3, other: 4 };
const OWN = /(^|\.)horizonqltd\.com$|(^|\.)stuartokin\.github\.io$/i;

export const TOOL = {
  name: 'report_sources', description: 'Give the pages you found for each claim.',
  input_schema: { type: 'object', additionalProperties: false, required: ['claims'], properties: { claims: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['claim', 'about', 'pages'], properties: {
      claim: { type: 'string' }, about: { type: 'string', enum: ['world', 'this-site'] },
      pages: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['url', 'title', 'kind', 'quote', 'supports'], properties: {
        url: { type: 'string' }, title: { type: 'string' }, kind: { type: 'string', enum: Object.keys(KIND_RANK) },
        quote: { type: 'string' }, supports: { type: 'string', enum: ['yes', 'partly'] } } } } } } } } },
};

// Which claims to search for (pure; tested)
// A claim for which no page at all was found is searched again at once when the search prompt changes (promptId).
export function needsSearch(c, today, retryDays = 28, promptId = null) {
  if (c.kind !== 'fact' || ['confirmed', 'partial', 'site', 'unchecked'].includes(c.status)) return false;
  if (!c.sourceSearch?.date) return true;
  if (promptId && !(c.sourceSearch.tried || []).length && c.sourceSearch.prompt !== promptId) return true;
  return (Date.parse(today) - Date.parse(c.sourceSearch.date)) / DAY >= retryDays;
}

// Read a page once (kept in the run's cache for the quote finder), at most one request per site every 2 s
const lastHit = {};
export async function readPage(url) {
  const hit = cached(url);
  if (hit) return hit;
  const h = (() => { try { return new URL(url).hostname; } catch { return url; } })();
  const wait = (lastHit[h] || 0) + 2000 - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastHit[h] = Date.now();
  let res;
  try { const s = await readSource(readVia(url)); res = { ok: true, ...s, fingerprint: fingerprint(s.text) }; }
  catch (e) { res = { ok: false, kind: e instanceof SourceError ? e.kind : 'link-broken', note: e.message }; }
  fs.mkdirSync(CACHE, { recursive: true });
  fs.writeFileSync(cacheFile(url), JSON.stringify({ url, ...res }));
  return res;
}

// Add what one claim's search found (pure apart from reading pages; tested with a stand-in reader)
export async function takeAnswer(c, a, { model, today, read = readPage, promptId = null }) {
  // No answer about this claim is not the same as "nothing found": leave it to be searched again
  if (!a) return c;
  const tried = [];
  if (a?.about === 'this-site' && c.file === 'text.json') c.site = true;
  const pages = (a?.pages || []).filter(p => /^https:\/\//.test(p.url) && !OWN.test(new URL(p.url).hostname))
    .sort((x, y) => KIND_RANK[x.kind] - KIND_RANK[y.kind]).slice(0, 3);
  for (const p of pages) {
    if (c.sources.some(s => s.url === p.url)) { tried.push({ url: p.url, result: 'already a source' }); continue; }
    const page = await read(p.url);
    if (!page.ok) { tried.push({ url: p.url, kind: p.kind, result: page.kind, note: page.note }); continue; }
    const base = { url: p.url, title: p.title || page.title || null, sourceKind: p.kind, foundBy: model, found: today, quote: null, quoteBy: null, date: null, fingerprint: page.fingerprint };
    let s;
    if (p.quote && norm(page.text).includes(norm(p.quote))) {
      s = assess(c, { ...base, quote: p.quote, quoteBy: model, quoteFound: today, supports: p.supports }, page.text, today);
    } else {
      s = { ...base, status: 'quote-missing', checked: today, note: p.quote ? `${model}'s quote is not in the page word for word; looked for supporting words instead.` : null, foundFigures: [], missingFigures: [] };
    }
    c.sources.push(s);
    tried.push({ url: p.url, kind: p.kind, result: s.status });
  }
  c.sourceSearch = { date: today, model, tried, ...(promptId ? { prompt: promptId } : {}) };
  return c;
}

// After the quote finder: keep only found pages that check out; record the rest under `tried`
export function settle(c) {
  // (a page the quote finder has not reached yet, because the budget ran out, stays for the next run)
  const keep = s => !s.foundBy || s.status === 'confirmed' || s.status === 'partial' || (s.status === 'quote-missing' && !s.searched);
  for (const s of c.sources.filter(x => !keep(x))) {
    const t = c.sourceSearch?.tried?.find(x => x.url === s.url);
    if (t) t.result = s.status === 'quote-missing' ? 'no supporting words found' : s.status;
  }
  c.sources = c.sources.filter(keep).sort((a, b) => (KIND_RANK[a.sourceKind] ?? -1) - (KIND_RANK[b.sourceKind] ?? -1));
  c.status = claimStatus(c);
  return c;
}

export async function searchAll({ claims, search, ask, prompts, today, cfg, max = 500, read = readPage, log = console.log }) {
  const promptId = createHash('sha256').update(prompts.search || '').digest('hex').slice(0, 10);
  const todo = claims.filter(c => needsSearch(c, today, cfg.search.retryDays, promptId)).slice(0, max);
  let stopped = null;
  const size = cfg.search.batch || 4, searched = [];
  const batches = []; for (let i = 0; i < todo.length; i += size) batches.push(todo.slice(i, i + size));
  // A few searches at a time (cfg.search.parallel); the budget is checked before each one
  async function worker() {
    for (let batch; !stopped && (batch = batches.shift());) {
      const user = batch.map((c, k) => `<claim key="c${k + 1}" about="${c.label.replace(/"/g, "'")}">\n${c.text}\n</claim>` +
        (c.sources.length ? `\n(Its current sources could not confirm it: ${c.sources.map(s => s.url).join(', ')})` : '')).join('\n\n');
      let r;
      try { r = await search({ job: 'source search', system: prompts.search, user, tool: TOOL }); }
      catch (e) { if (!(e instanceof CapReached)) throw e; stopped = e.message; log(`Stopped: ${stopped}`); return; }
      if (r.error) { log(`${batch[0].label}…: ${r.error}`); continue; }
      const answerFor = k => (r.json.claims || []).find(x => String(x.claim).trim().toLowerCase() === `c${k + 1}`);
      for (const [k, c] of batch.entries()) { const a = answerFor(k); if (!a) { log(`${c.label}: no answer this time`); continue; } await takeAnswer(c, a, { model: r.model, today, read, promptId }); searched.push(c); }
      log(`${searched.length}/${todo.length} claims searched (${r.searches} searches in this batch)`);
    }
  }
  await Promise.all(Array.from({ length: cfg.search.parallel || 1 }, worker));
  // Pages given without exact words: the quote finder looks for supporting words in them
  if (ask && searched.length) {
    try { await backfill({ claims: searched, ask, prompt: prompts.quotes, today, read: u => cached(u) }); }
    catch (e) { if (!(e instanceof CapReached)) throw e; stopped = e.message; }
  }
  searched.forEach(settle);
  return { asked: searched.length, waiting: todo.length - searched.length, stopped };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
  const today = new Date().toISOString().slice(0, 10);
  const base = withMonthCap(JSON.parse(fs.readFileSync(path.join(ROOT, 'agents', 'models.json'), 'utf8')), today.slice(0, 7));
  // Never more than is left of the month's cap (every job counts toward it)
  const runs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'run.json'), 'utf8')).runs;
  const left = Math.max(0, base.capGBP - monthSpent(runs, today.slice(0, 7)));
  const budget = Math.min(+(arg('budget') || base.search.weeklyBudgetGBP || 1), left);
  console.log(`Budget £${budget.toFixed(2)} (£${left.toFixed(2)} left of this month's £${base.capGBP} cap).`);
  const cfg = { ...base, capGBP: budget };
  const meter = new Meter(cfg, 0);
  const search = makeSearch(cfg, meter);
  const ask = makeAsk({ ...cfg, claude: { ...cfg.claude, effort: cfg.quotes?.effort || 'low', maxTokens: cfg.quotes?.maxTokens || 8000 } }, meter);
  const rules = fs.readFileSync(path.join(ROOT, 'agents', 'RULES.md'), 'utf8');
  const P = f => fs.readFileSync(path.join(ROOT, 'agents', 'prompts', f), 'utf8').replace('{{RULES}}', rules);
  const reg = load();
  const before = counts(reg.claims);
  const res = await searchAll({ claims: reg.claims, search, ask, prompts: { search: P('source-search.md'), quotes: P('quotes.md') }, today, cfg, max: +(arg('max') || 500) });
  save(reg.claims);
  const n = counts(reg.claims);
  const searches = meter.calls.reduce((a, c) => a + (c.searches || 0), 0);
  const line = `Searched for sources for ${res.asked} claims (${searches} web searches); ${res.waiting} still waiting; cost £${meter.spentGBP.toFixed(2)} (budget £${budget}).`;
  console.log(line, { before, after: n });
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    `### Source search ${today}\n\n${line}${res.stopped ? ` Stopped: ${res.stopped}` : ''}\n\n| Status | Before | After |\n|---|---|---|\n${Object.keys(n).map(k => `| ${k} | ${before[k]} | ${n[k]} |`).join('\n')}\n`);
  const runFile = path.join(ROOT, 'data', 'run.json');
  const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
  run.runs.unshift({ date: today, job: 'source search', read: 0, signals: 0, held: 0, clockMoved: false, models: [...new Set(meter.calls.map(c => c.model))], costGBP: +meter.spentGBP.toFixed(4), monthGBP: null, capGBP: budget, notes: [line], calls: meter.calls });
  fs.writeFileSync(runFile, JSON.stringify(run, null, 1) + '\n');
}
