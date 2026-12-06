// Research (Stage 4, AI, capped): more countries in the Plan race, promised vs delivered quantum computers, and the
// share of web traffic using post-quantum key agreement. Tasks and lead pages: agents/research.json.
// For each task: read the lead pages (only on the task's own hosts); Claude finds the items with a quote; this script
// checks every quote word for word against the page and every year and figure against the quote; OpenAI gives a
// second opinion on each item; only items both accept are kept. If no lead gives anything and the task has a search,
// Claude's web search proposes pages on the same hosts, which go through the same checks.
// Plan items become rows in data/gantt.json (marked auto; hand-made rows are never changed). Everything is recorded
// in data/research.json, held items with their reason.
//
//   node scripts/research.mjs [--budget=2] [--all] [--only=plan-CA,pq-traffic]
import fs from 'node:fs';
import path from 'node:path';
import { norm, numbersIn } from './verify.mjs';
import { readPage } from './source-search.mjs';
import { passages } from './claims-backfill.mjs';
import { Meter, CapReached, makeAsk, makeSearch, withMonthCap } from './ai.mjs';
import { monthSpent } from './weekly.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const str = { type: 'string' }, int = { type: 'integer' }, arr = items => ({ type: 'array', items });
export const SCHEMAS = {
  plan: obj({ marks: arr(obj({ y: int, l: str, d: str, quote: str })) }),
  roadmap: obj({ items: arr(obj({ type: { type: 'string', enum: ['promised', 'delivered'] }, year: int, what: str, quote: str })) }),
  metric: obj({ points: arr(obj({ month: str, share: { type: 'number' }, quote: str })) }),
  volume: obj({ items: arr(obj({ year: int, count: int, quote: str })) }),
};
const LIST = { plan: 'marks', roadmap: 'items', metric: 'points', volume: 'items' };
export const CHECK = obj({ agree: arr({ type: 'boolean' }), why: arr(str) });
export const TOOL = { name: 'report_pages', description: 'Give the pages to read.', input_schema: obj({ urls: arr(str) }) };
export const LABEL = 'Found by AI on the page named and checked by script: every quote is on the page word for word, every year and figure is in its quote, and a second AI agreed. Not checked by a person.';

export const hostOk = (url, hosts = []) => { try { const h = new URL(url).hostname.toLowerCase(); return hosts.some(x => h === x || h.endsWith('.' + x)); } catch { return false; } };
const yearOf = d => String(d || '').slice(0, 4);
// Is the item's figure in the quote? Numbers as written ("1,121" and "1121" are the same); a share may be written "38%" or "38 percent".
const has = (quote, n) => numbersIn(quote).includes(String(n).replace(/,(?=\d{3}\b)/g, ''));

// The script's own checks (pure; tested). Returns null when the item passes, else the reason.
// opts.yearInUrl: a yearly report whose address names its year ("2024_IC3Report.pdf") counts that year, so a table row
// that does not repeat the year can still be checked; only for that one year, never the earlier years it compares.
export function checkFound(kind, x, page, opts = {}) {
  const q = norm(x?.quote), text = norm(page?.text);
  if (q.length < 20) return 'quote too short';
  if (q.length > 600) return 'quote too long';
  if (!text.includes(q)) return 'quote not found word for word on the page';
  if (kind === 'plan') {
    if (!(x.y >= 2024 && x.y <= 2060)) return `year ${x.y} out of range`;
    if (!has(x.quote, x.y)) return `year ${x.y} not in the quote`;
    if (!x.l || x.l.length > 40 || !x.d || x.d.length > 220) return 'label or sentence missing or too long';
    const miss = [...new Set([...numbersIn(x.l), ...numbersIn(x.d)])].filter(n => !has(x.quote, n));
    if (miss.length) return `figure not in the quote: ${miss.join(', ')}`;
  } else if (kind === 'roadmap') {
    if (!(x.year >= 2015 && x.year <= 2040)) return `year ${x.year} out of range`;
    if (!has(x.quote, x.year) && !(x.type === 'delivered' && yearOf(page.date) === String(x.year))) return `year ${x.year} not in the quote`;
    if (!x.what || x.what.length > 160) return 'description missing or too long';
    const miss = numbersIn(x.what).filter(n => n !== String(x.year) && !has(x.quote, n));
    if (miss.length) return `figure not in the quote: ${miss.join(', ')}`;
  } else if (kind === 'metric') {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(x.month))) return `month "${x.month}" not YYYY-MM`;
    if (!(x.share > 0 && x.share <= 100)) return `share ${x.share} out of range`;
    if (!has(x.quote, x.share)) return `share ${x.share} not in the quote`;
    if (!/%|per ?cent/i.test(x.quote)) return 'the quote gives no percentage';
    if (!has(x.quote, yearOf(x.month)) && yearOf(page.date) !== yearOf(x.month)) return `year ${yearOf(x.month)} not in the quote or the page date`;
  } else if (kind === 'volume') {
    if (!(x.year >= 2015 && x.year <= 2040)) return `year ${x.year} out of range`;
    if (!(Number.isInteger(x.count) && x.count > 0)) return `count ${x.count} not a positive whole number`;
    if (!has(x.quote, x.count)) return `count ${x.count} not in the quote`;
    const urlYear = opts.yearInUrl && (String(opts.url || '').match(/(?:^|[^\d])(20\d\d)(?=[^\d]|$)/g) || []).map(m => m.replace(/\D/g, '')).includes(String(x.year));
    if (!has(x.quote, x.year) && !urlYear && yearOf(page.date) !== String(x.year + 1) && yearOf(page.date) !== String(x.year)) return `year ${x.year} not in the quote, the page date or its address`;
  } else return `unknown kind ${kind}`;
  return null;
}

const near = (page, quote, span = 700) => { const t = String(page.text).replace(/\s+/g, ' '), i = norm(t).indexOf(norm(quote)); return i < 0 ? '' : t.slice(Math.max(0, i - span), i + quote.length + span); };
const brief = t => t.kind === 'plan' ? `plan: the post-quantum migration milestones set by ${t.body} (${t.region})` : t.kind === 'roadmap' ? `roadmap: ${t.company}'s quantum computers, promised and delivered` : t.kind === 'volume' ? `volume: ${t.what} per calendar year (${t.company || 'any'}${t.tracker ? `; only counts from ${t.tracker}` : ''})` : `metric: share of web traffic using post-quantum key agreement (${t.company || 'any'})`;

// One page through Claude, the script and OpenAI (tested with stand-in AIs)
async function readOne({ task, url, page, ask, prompts, log }) {
  const kind = task.kind, words = brief(task) + ' post-quantum quantum migration roadmap qubits percent traffic deadline ransomware complaints victims leak sites claimed', held = [];
  const text = page.text.length > 14000 ? passages(page.text, { text: words, figures: [] }, 12000) || page.text.slice(0, 12000) : page.text;
  const user = `Task: ${brief(task)}\nPage: ${url}\nTitle: ${page.title || ''}\nPublished: ${page.date || 'unknown'}\n\n<document>\n${text}\n</document>`;
  const A = await ask('claude', { job: 'research', system: prompts.extract, user, schema: SCHEMAS[kind] });
  if (A.error) { log(`${task.id}: ${A.error}`); return { kept: [], held: [{ url, reason: A.error }] }; }
  const found = (A.json[LIST[kind]] || []).slice(0, 20), passed = [];
  for (const x of found) { const r = checkFound(kind, x, page, { url, yearInUrl: task.yearInUrl }); if (r) held.push({ url, item: x, reason: r }); else passed.push(x); }
  if (!passed.length) return { kept: [], held };
  const B = await ask('openai', { job: 'research-check', system: prompts.check, schema: CHECK,
    user: `Task: ${brief(task)}\nPage: ${url} (published ${page.date || 'unknown'})\n\n` + passed.map((x, i) => `Item ${i + 1}: ${JSON.stringify({ ...x, quote: undefined })}\nQuote: "${x.quote}"\nAround it: <document>${near(page, x.quote)}</document>`).join('\n\n') });
  if (B.error) { log(`${task.id}: second opinion failed: ${B.error}`); return { kept: [], held: [...held, ...passed.map(x => ({ url, item: x, reason: 'no second opinion' }))] }; }
  const kept = [];
  passed.forEach((x, i) => { if (B.json.agree?.[i] === true) kept.push({ ...x, url, title: page.title || '', date: page.date || '', by: [A.model, B.model] });
    else held.push({ url, item: x, reason: `second opinion disagreed: ${B.json.why?.[i] || ''}`.trim() }); });
  return { kept, held };
}

export async function researchTask({ task, ask, search = null, read = readPage, prompts, log = () => {} }) {
  const kept = [], held = [], tried = [];
  const go = async urls => { for (const url of urls) {
    if (tried.includes(url)) continue; tried.push(url);
    if (!hostOk(url, task.hosts)) { held.push({ url, reason: 'not on the task\'s own sites' }); continue; }
    const page = await read(url);
    if (!page?.ok) { held.push({ url, reason: `could not read: ${page?.kind || 'error'}` }); log(`${task.id}: ${url} unreadable (${page?.kind})`); continue; }
    const r = await readOne({ task, url, page, ask, prompts, log }); kept.push(...r.kept); held.push(...r.held);
  } };
  await go(task.urls || []);
  if (!kept.length && task.search && search) {
    const s = await search({ job: 'research-search', system: prompts.search, tool: TOOL, user: `Task: ${task.search}\nSites allowed: ${task.hosts.join(', ')}` });
    if (s.error) log(`${task.id}: search failed: ${s.error}`);
    else await go((s.json.urls || []).filter(u => hostOk(u, task.hosts)).slice(0, 3));
  }
  // the same item from two pages is kept once (the first page's)
  const key = x => task.kind === 'plan' ? `${x.y}|${norm(x.l)}` : task.kind === 'roadmap' ? `${x.type}|${x.year}|${norm(x.what)}` : task.kind === 'volume' ? `${x.year}` : `${x.month}|${x.share}`;
  const seen = new Set(), items = kept.filter(x => !seen.has(key(x)) && seen.add(key(x)));
  return { items, held, tried };
}

// A plan task's items as a row in the Plan race (pure; tested). Needs two milestones in different years.
export function ganttRow(task, items, today) {
  const by = new Map(); for (const m of items.slice().sort((a, b) => a.y - b.y)) if (!by.has(m.y)) by.set(m.y, m);
  const marks = [...by.values()];
  if (marks.length < 2) return null;
  return { region: task.region, body: task.body, start: marks[0].y, end: marks.at(-1).y, url: marks[0].url, auto: true, checked: today, label: LABEL,
    marks: marks.map(m => ({ y: m.y, l: m.l, d: m.d, quote: m.quote, url: m.url, by: m.by })) };
}
// Into gantt.json: replaces an earlier auto row for the region, never a hand-made one (pure; tested)
export function mergeGantt(gantt, row) {
  const i = gantt.findIndex(g => g.region === row.region);
  if (i < 0) return [...gantt, row];
  if (!gantt[i].auto) return gantt;
  return gantt.map((g, j) => (j === i ? row : g));
}
export const due = (tasks, store, today, everyDays = 28, all = false) => tasks.filter(t => all || !store.tasks?.[t.id]?.date ||
  (Date.parse(today) - Date.parse(store.tasks[t.id].date)) / 864e5 >= everyDays);

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
  const today = new Date().toISOString().slice(0, 10);
  const F = f => path.join(ROOT, f), J = f => JSON.parse(fs.readFileSync(F(f), 'utf8'));
  const base = withMonthCap(J('agents/models.json'), today.slice(0, 7)), set = base.research || {}, R = J('agents/research.json');
  const runs = J('data/run.json').runs, left = Math.max(0, base.capGBP - monthSpent(runs, today.slice(0, 7)));
  const budget = Math.min(+(arg('budget') || set.weeklyBudgetGBP || 0.5), left);
  console.log(`Budget £${budget.toFixed(2)} (£${left.toFixed(2)} left of this month's £${base.capGBP} cap).`);
  const cfg = { ...base, capGBP: budget, search: { ...base.search, ...(set.search || {}) } }, meter = new Meter(cfg, 0);
  const rules = fs.readFileSync(F('agents/RULES.md'), 'utf8'), P = f => fs.readFileSync(F(`agents/prompts/${f}`), 'utf8').replace('{{RULES}}', rules);
  const prompts = { extract: P('research.md'), check: P('research-check.md'), search: P('research-search.md') };
  const sf = F('data/research.json'), store = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
  store._readme = 'Research found by the weekly run (scripts/research.mjs; tasks in agents/research.json): plan milestones (also in gantt.json), roadmaps promised and delivered, the share of web traffic using post-quantum key agreement, and ransomware volume by year (Threats chart). Every item: quote found on its page word for word, years and figures in the quote, agreed by a second AI. held: what was dropped and why.';
  store.label = LABEL; store.tasks ||= {};
  const only = (arg('only') || '').split(',').filter(Boolean);
  const list = only.length ? R.tasks.filter(t => only.includes(t.id)) : due(R.tasks, store, today, R.everyDays, process.argv.includes('--all'));
  let gantt = J('data/gantt.json'); const lines = [];
  const log = m => { lines.push(m); console.log(m); };
  for (const task of list) {
    let r;
    try { r = await researchTask({ task, ask: makeAsk(cfg, meter), search: task.search ? makeSearch(cfg, meter) : null, prompts, log }); }
    catch (e) { if (e instanceof CapReached) { log(`stopped: ${e.message}`); break; } throw e; }
    const prev = store.tasks[task.id];
    // keep what was found before if nothing new was found (a page that cannot be read this month does not wipe it)
    store.tasks[task.id] = { kind: task.kind, date: today, ...(task.kind === 'plan' ? { region: task.region, body: task.body } : { company: task.company }),
      items: r.items.length ? r.items : (prev?.items || []), ...(r.items.length ? {} : prev?.items?.length ? { note: `nothing new on ${today}; earlier items kept` } : {}),
      held: r.held.slice(0, 40), tried: r.tried };
    if (task.kind === 'plan') { const row = ganttRow(task, store.tasks[task.id].items, today); if (row) gantt = mergeGantt(gantt, row); }
    log(`${task.id}: ${r.items.length} kept, ${r.held.length} held (${r.tried.length} pages)`);
  }
  store.updated = today;
  fs.writeFileSync(sf, JSON.stringify(store, null, 1) + '\n');
  fs.writeFileSync(F('data/gantt.json'), JSON.stringify(gantt, null, 1) + '\n');
  const line = `Research: ${list.length} tasks; cost £${meter.spentGBP.toFixed(2)} (budget £${budget.toFixed(2)}).`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Research ${today}\n\n${line}\n\n${lines.map(l => '- ' + l).join('\n')}\n`);
  const run = J('data/run.json');
  run.runs.unshift({ date: today, job: 'research', read: 0, signals: 0, held: 0, clockMoved: false, models: [...new Set(meter.calls.map(c => c.model))], costGBP: +meter.spentGBP.toFixed(4), monthGBP: null, capGBP: budget, notes: [line], calls: meter.calls });
  fs.writeFileSync(F('data/run.json'), JSON.stringify(run, null, 1) + '\n');
}
