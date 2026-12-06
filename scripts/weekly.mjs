// The weekly run (plan §6). Started by .github/workflows/weekly.yml on Mondays, or by hand:
//
//   node scripts/weekly.mjs                 collect, ask the AIs, write data/
//   node scripts/weekly.mjs --dry           the same, but write nothing (prints what it would do)
//   node scripts/weekly.mjs --collect-only  fetch and list what would be read; no AI, writes nothing
//   QDAY_DOCS=file.json node scripts/weekly.mjs   read documents from a file instead of the web (tests)
//
// Only files in data/ are written. History is appended, never edited.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fetchText, htmlToText, parseFeed, pageDate, titleOf, fingerprint } from './text.mjs';
import { checkItem, checkPoint, excerpt, norm, DIRECTIONS, KINDS, SERIES, TARGETS } from './verify.mjs';
import { combine, reviewDue, strongEvidence, isPreprint } from './clock.mjs';
import { Meter, CapReached, makeAsk, makeSearch, withMonthCap } from './ai.mjs';
import { threatSearch, deepSearch } from './threat-search.mjs';
import { takeawayPass } from './takeaways.mjs';
import { entities, verdictPass, stackPass, stackDue } from './opinions.mjs';
import { cached } from './sources-check.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const P = (...a) => path.join(ROOT, ...a);
const readJson = (f, dflt) => (fs.existsSync(P(f)) ? JSON.parse(fs.readFileSync(P(f), 'utf8')) : dflt);
// Cryptographic threats (plan §5 Threats): an item may also be one of these; the page's Threats timeline lists them
export const THREATS = ['none', 'quantum-cryptanalysis', 'pqc-attack', 'classical-break', 'hndl', 'warning'];
// A real attack (not research) from a primary source becomes a diamond on the Threats chart, its impact rated by
// the AI that read it (labelled AI opinion). Primary: an official site, a paper, or the company's own page.
export const ATTACK_THREATS = ['classical-break', 'hndl'];
export const LABEL_IMPACT = 'Impact 1 to 10: AI opinion from the source, not checked by a person';
export function primarySource(d, official = []) {
  const h = (() => { try { return new URL(d.url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  return /\((official|paper|company)\)$/.test(d.from || '') || /^official page/.test(d.from || '') ||
    /(^|\.)(arxiv\.org|eprint\.iacr\.org)$/.test(h) || official.some(r => new RegExp(r, 'i').test(h));
}
export function attackOf(it, d, official = []) {
  if (!ATTACK_THREATS.includes(it.threat) || it.incident !== true || !Number.isFinite(+it.impact) || !primarySource(d, official)) return null;
  return { impact: Math.max(1, Math.min(10, Math.round(+it.impact))), label: LABEL_IMPACT };
}
const LABEL_SIGNAL = 'Found by AI; quote and figures checked against the source automatically; second opinion from another AI; not checked by a person';

// ---- the fixed shapes the AIs must answer in --------------------------------------------------------------
const str = { type: 'string' };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const SCHEMA = {
  extract: obj({ items: { type: 'array', items: obj({ doc: str, title: str, summary: str, direction: { type: 'string', enum: DIRECTIONS }, kind: { type: 'string', enum: KINDS }, quote: str, figures: { type: 'array', items: str }, why: str, about: { type: 'array', items: str }, threat: { type: 'string', enum: THREATS }, meaning: str, incident: { type: 'boolean' }, impact: { type: 'integer' },
    point: obj({ series: { type: 'string', enum: SERIES }, target: { type: 'string', enum: TARGETS }, year: str, qubits: str }) }) } }),
  second: obj({ in_scope: { type: 'boolean' }, supported: { type: 'boolean' }, direction: { type: 'string', enum: DIRECTIONS }, point_ok: { type: 'boolean' }, reason: str }),
  clock: obj({ earliest: str, likely: str, latest: str, why: obj({ earliest: str, likely: str, latest: str }), reasoning: str, signals: { type: 'array', items: str } }),
};

export const loadPrompts = () => {
  const rules = fs.readFileSync(P('agents', 'RULES.md'), 'utf8');
  const p = n => fs.readFileSync(P('agents', 'prompts', n + '.md'), 'utf8').replace('{{RULES}}', rules);
  return { extract: p('extract'), second: p('second'), clock: p('clock'), verdict: p('verdict'), verdict2: p('verdict2'), stack: p('stack'), threats: p('threat-search'), deep: p('deep-search'), takeaways: p('takeaways'), takeaways2: p('takeaways2') };
};

// How the AIs see a claim's source check (RULES.md rule 9)
export const sourceMark = (claims = [], id) => {
  const c = claims.find(x => x.id === id);
  if (!c) return 'source not checked';
  return c.status === 'confirmed' ? 'source confirmed: quote and figures found' : c.status === 'partial' ? 'source partly confirmed' : `UNCONFIRMED (${c.status})`;
};

const sigId = (date, url, quote) => `sig-${String(date).replace(/-/g, '')}-${crypto.createHash('sha256').update(url + '|' + norm(quote)).digest('hex').slice(0, 8)}`;
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const docBlock = d => `<document id="${d.id}" url="${d.url}" date="${d.date}" from="${d.from}">\n${d.title}\n\n${d.text}\n</document>`;

// Some hosts (arXiv) refuse rapid requests: wait 4 s between requests to the same host, and once 20 s after a 429
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function politeFetch(url, lastHit) {
  const h = host(url), wait = (lastHit[h] || 0) + 4000 - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit[h] = Date.now();
  try { return await fetchText(url); }
  catch (e) { if (!/HTTP 429|HTTP 503/.test(e.message)) throw e; await sleep(20000); lastHit[h] = Date.now(); return fetchText(url); }
}

// ---- collect (no AI) ---------------------------------------------------------------------------------------
export async function collect({ sources, watch, since, log = console.log }) {
  const scope = new RegExp(sources.scope, 'i');
  const seen = new Set(watch.seen || []);
  const cands = [];
  const lastHit = {};
  for (const f of sources.feeds) {
    try {
      const { body } = await politeFetch(f.url, lastHit);
      const items = parseFeed(body);
      const sc = f.scope ? new RegExp(f.scope, 'i') : scope;
      const fresh = items.filter(i => (!i.date || i.date >= since) && sc.test(i.title + ' ' + i.summary) && !seen.has(i.url));
      log(`feed  ${f.name}: ${items.length} items, ${fresh.length} new and in scope`);
      cands.push(...fresh.map(i => ({ ...i, from: f.name })));
    } catch (e) { log(`feed  ${f.name}: failed (${e.message})`); }
  }
  // Take from each feed in turn, newest first, so one busy feed cannot crowd out the rest
  const queues = sources.feeds.map(f => cands.filter(c => c.from === f.name).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))));
  const picked = new Map();
  while (picked.size < sources.maxItems && queues.some(q => q.length)) for (const q of queues) { const c = q.shift(); if (c && !picked.has(c.url) && picked.size < sources.maxItems) picked.set(c.url, c); }
  const docs = [];
  const uniq = [...picked.values()];
  for (const c of uniq) {
    try {
      const { body } = await politeFetch(c.url, lastHit);
      const text = htmlToText(body).slice(0, sources.maxCharsPerDoc);
      const date = c.date || pageDate(body);
      if (!date) { log(`skip  ${c.url}: no date`); continue; }
      if (text.length < 300) { log(`skip  ${c.url}: too little text`); continue; }
      docs.push({ url: c.url, title: c.title || titleOf(body), date, from: c.from, text });
    } catch (e) { log(`skip  ${c.url}: ${e.message}`); }
  }
  // Official pages: fingerprint; a page seen before whose text changed is read this week
  const pages = { ...(watch.pages || {}) };
  for (const pg of sources.pages) {
    try {
      const { body } = await fetchText(pg.url);
      const text = htmlToText(body);
      const fp = fingerprint(text);
      const before = pages[pg.url];
      pages[pg.url] = { fingerprint: fp, checked: new Date().toISOString().slice(0, 10), changed: before && before.fingerprint !== fp ? new Date().toISOString().slice(0, 10) : before?.changed || null };
      if (before && before.fingerprint !== fp) {
        docs.push({ url: pg.url, title: pg.name, date: new Date().toISOString().slice(0, 10), from: 'official page (changed since last week)', text: text.slice(0, sources.maxCharsPerDoc) });
        log(`page  ${pg.name}: changed`);
      } else log(`page  ${pg.name}: ${before ? 'unchanged' : 'first fingerprint'}`);
    } catch (e) { log(`page  ${pg.name}: failed (${e.message})`); }
  }
  return { docs: docs.map((d, i) => ({ id: `d${i + 1}`, ...d })), pages };
}

// ---- the week's work, given documents and an `ask` function (tests pass a fake one) ------------------------
export async function runWeek({ docs, data, ask, prompts, rulesCfg, today, official = [], log = console.log }) {
  const day = today.toISOString().slice(0, 10);
  const byId = new Map(docs.map(d => [d.id, d]));
  const topics = data.items.map(i => i.id);
  const known = new Set(data.signals.map(s => s.id));
  const accepted = [], held = [], retry = new Set(), notes = [];
  const holdIt = (it, reason, by, transient = false) => {
    const d = byId.get(it.doc);
    held.push({ date: day, url: d?.url || null, title: it.title || null, quote: it.quote || null, reason, by });
    if (transient && d) retry.add(d.url);
  };

  // 1. Extract (Claude), a few documents at a time
  for (let i = 0; i < docs.length; i += 6) {
    const batch = docs.slice(i, i + 6);
    const r = await ask('claude', { job: 'extract', system: prompts.extract.replace('{{TOPICS}}', topics.join(', ')), user: batch.map(docBlock).join('\n\n'), schema: SCHEMA.extract });
    if (r.error) { notes.push(`Extract: ${r.error}`); batch.forEach(d => retry.add(d.url)); continue; }
    for (const it of r.json.items || []) {
      // 2. Verify (script)
      const c = checkItem(it, byId);
      if (!c.ok) { holdIt(it, c.reasons.join('; '), r.model); continue; }
      // An offered Trends data point is kept only if its year and number are in the quote; the item stands either way
      const pt = checkPoint(it, byId.get(it.doc)?.date);
      if (pt.reason) notes.push(`${it.title}: ${pt.reason}; the item is kept without it`);
      accepted.push({ it, by: r.model, point: pt.point || null });
    }
  }

  // 3. Second opinion (OpenAI) on every item that passed
  const signals = [];
  for (const { it, by, point } of accepted) {
    const d = byId.get(it.doc);
    const id = sigId(d.date, d.url, it.quote);
    if (known.has(id) || signals.some(s => s.id === id)) continue;
    const r = await ask('openai', { job: 'second', system: prompts.second,
      user: `Item put forward:\nTitle: ${it.title}\nSummary: ${it.summary}\nDirection: ${it.direction}\nQuote: ${it.quote}\n` +
        `Data point put forward: ${point ? `${point.series === 'qubits-required' ? `qubits needed to break ${point.target}` : `qubits shown on a machine (${point.target})`}: ${point.as} in ${point.year}` : 'none'}\n\n<document url="${d.url}" date="${d.date}">\n${excerpt(d, it.quote)}\n</document>`, schema: SCHEMA.second });
    if (r.error) { holdIt(it, `no second opinion (${r.error}); will try again`, by, true); continue; }
    const o = r.json;
    if (!o.in_scope) { holdIt(it, `second AI (${r.model}): not about Q-Day: ${o.reason}`, by); continue; }
    if (!o.supported) { holdIt(it, `second AI (${r.model}): the source does not support it: ${o.reason}`, by); continue; }
    const agree = o.direction === it.direction;
    signals.push({
      id, date: d.date, ...(d.dateApprox ? { dateApprox: d.dateApprox } : {}), direction: agree ? it.direction : 'disputed', kind: it.kind,
      title: it.title, summary: it.summary, why: it.why,
      source: { url: d.url, title: d.title, publisher: d.from || host(d.url), date: d.date, quote: it.quote },
      about: (it.about || []).filter(a => topics.includes(a)),
      ...(it.threat && it.threat !== 'none' ? { threat: it.threat, meaning: it.meaning || '', meaningLabel: `What this means for Q-Day: AI opinion (${by}), not checked by a person` } : {}),
      ...(attackOf(it, d, official) ? { attack: attackOf(it, d, official) } : {}),
      by, second: { model: r.model, direction: o.direction, reason: o.reason },
      ...(agree ? {} : { disputed: `${by} says ${it.direction}; ${r.model} says ${o.direction}` }),
      ...(point && o.point_ok ? { point } : {}),
      checked: day, label: LABEL_SIGNAL,
    });
  }

  // 4. The clock: both AIs give an opinion when there is new evidence (or on the first run); combine() decides
  let position = null;
  const prev = data.clock.positions[data.clock.positions.length - 1];
  const rev = reviewDue(data.clock.positions, day, data.clock.rules);
  if (!rev.due) notes.push(`The clock is reviewed once a month; the next review is on or after ${rev.next}. This week's evidence is kept for it.`);
  else if (signals.length || data.clock.positions.length === 1) {
    // a monthly review weighs everything found since the last one, not just this week's
    const since = ([...data.clock.positions].reverse().find(p => p.kind === 'ai') || {}).date || '';
    const fresh = [...data.signals.filter(s => s.date > since), ...signals];
    const allSig = [...data.signals, ...signals];
    const recent = allSig.filter(s => s.date >= new Date(today - 365 * 864e5).toISOString().slice(0, 10)).slice(-60);
    const orig = data.clock.positions[0];
    const ctx = [
      `Today: ${day}.`,
      `Original estimate (${orig.by}, ${orig.date}): earliest ${orig.earliest}, likely ${orig.likely}, latest ${orig.latest}.`,
      `Present position (${prev.by}, ${prev.date}): earliest ${prev.earliest}, likely ${prev.likely}, latest ${prev.latest}.`,
      data.forecast ? `The Quantum Observatory's last range (kept for reference): ${JSON.stringify(data.forecast.estimates)}` : '',
      '', 'Evidence gathered so far (claim; evidence level E1 strongest to E4; first source date):',
      // Evidence whose claim was withdrawn (no checked source found) is left out altogether
      ...data.items.map((i, k) => [i, k]).filter(([i, k]) => i.evidence && (i.qdayImpact || ['cryptanalysis', 'resource-estimation'].includes(i.cluster)) &&
        (data.claims || []).find(c => c.id === `evidence/items.json:items[${k}].evidence.claim`)?.status !== 'withdrawn').map(([i, k]) =>
        `- ${i.id}: ${i.title}. ${i.evidence.claim} (${i.evidence.level}; ${i.evidence.sources?.[0]?.date || 'undated'}; ${sourceMark(data.claims, `evidence/items.json:items[${k}].evidence.claim`)})`),
      '', `Signals from the last year (${recent.length}):`,
      ...recent.map(s => `- [${s.id}] ${s.date} ${s.direction}: ${s.title}. Quote: "${s.source.quote}" (${s.source.publisher})`),
      '', `New since the last review: ${fresh.length ? fresh.map(s => `${s.id}${isPreprint(s.source?.url) ? ' (preprint)' : ''}`).join(', ') : 'none (first run: give your starting view)'}.`,
    ].join('\n');
    const ops = [];
    for (const p of ['claude', 'openai']) {
      const r = await ask(p, { job: 'clock', system: prompts.clock, user: ctx, schema: SCHEMA.clock });
      if (r.error) notes.push(`Clock opinion: ${r.error}`); else ops.push({ ...r.json, model: r.model });
    }
    const { position: pos, note } = combine(prev, ops, { rules: data.clock.rules, signalIds: new Set(fresh.map(s => s.id)), date: day, today, strong: strongEvidence(fresh) });
    if (pos) {
      pos.sources = pos.signals.map(id => fresh.find(s => s.id === id)).filter(Boolean).map(s => ({ url: s.source.url, title: s.source.title, date: s.source.date }));
      position = pos;
    } else notes.push(note);
  } else notes.push('No new evidence passed the checks this week, so the clock was not reconsidered.');

  return { signals, held, retry: [...retry], position, notes };
}

// Dates as the page writes them ("8 Jan 2034", "Jan 2034"), for text the AIs are given to write from
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const niceMonth = ym => { const [y, m] = String(ym).split('-'); return m ? `${MON[+m - 1]} ${y}` : String(ym); };
export const niceDay = d => { const [y, m, dd] = String(d).split('-'); return dd ? `${+dd} ${MON[+m - 1]} ${y}` : niceMonth(d); };

// What this month's runs have cost so far: every job counts toward the monthly cap (agents/models.json capGBP)
export const monthSpent = (runs, month) => runs.filter(r => String(r.date).startsWith(month)).reduce((a, r) => a + (+r.costGBP || 0), 0);

// ---- reading and writing data/ -----------------------------------------------------------------------------
export function loadData() {
  return {
    clock: readJson('data/clock.json'), signals: readJson('data/signals.json').signals,
    items: readJson('data/evidence/items.json').items, forecast: readJson('data/evidence/observatory-forecast.json', {}).forecast || null,
    run: readJson('data/run.json', { _readme: 'The weekly run\'s log: what it read, what it found, what it cost. Written by scripts/weekly.mjs.', runs: [] }),
    held: readJson('data/held.json', { _readme: 'Items an AI put forward that failed a check. Never shown on the page; kept so the checks can be seen working.', held: [] }),
    changes: readJson('data/changes.json', { _readme: "What's changed, newest first. Written by the weekly run.", changes: [] }),
    claims: readJson('data/claims.json', { claims: [] }).claims,
    watch: readJson('data/watch.json', { _readme: 'What the weekly run has already read (so it is not read twice) and fingerprints of official pages.', seen: [], pages: {} }),
    vendors: readJson('data/vendors.json', []), orgs: readJson('data/orgs.json', []), model: readJson('data/model.json'),
    verdicts: readJson('data/verdicts.json', { _readme: 'Each vendor\'s and organisation\'s post-quantum verdicts from the weekly run, oldest first (scripts/opinions.mjs). AI opinion, not checked by a person; every quote checked word for word; a change needs two AIs to agree. The v3.5 scores in vendors.json and orgs.json are the dated original.', history: {} }),
    stack: readJson('data/stack.json', { _readme: 'Both AIs\' view of each Stack component, oldest first (scripts/opinions.mjs). AI opinion, not checked by a person. model.json holds the original reading (v3.5, July 2026).', history: [] }),
  };
}

function write(f, v) { fs.writeFileSync(P(f), JSON.stringify(v, null, 1) + '\n'); }

async function main() {
  const args = new Set(process.argv.slice(2));
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
  const dry = args.has('--dry'), collectOnly = args.has('--collect-only'), deep = args.has('--deep');
  const today = new Date();
  const day = today.toISOString().slice(0, 10), month = day.slice(0, 7);
  const cfg = withMonthCap(readJson('agents/models.json'), month), sources = readJson('agents/sources.json');
  const data = loadData();
  const last = data.run.runs.find(r => !r.job);
  const deepCfg = deep ? readJson('agents/deep.json') : null;
  const since = deep ? (arg('since') || deepCfg.since) : new Date(Math.min(today - sources.lookbackDays * 864e5, last ? Date.parse(last.date) : Infinity)).toISOString().slice(0, 10);
  if (deep && !/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error(`--since must be YYYY-MM-DD, not ${since}`);

  const { docs, pages } = process.env.QDAY_DOCS
    ? { docs: JSON.parse(fs.readFileSync(process.env.QDAY_DOCS, 'utf8')), pages: data.watch.pages }
    : deep ? { docs: [], pages: data.watch.pages }   // the deep search finds its own pages (below); the feeds are the weekly run's
    : await collect({ sources, watch: data.watch, since });
  console.log(`\n${docs.length} document(s) to read (since ${since}).`);
  if (collectOnly) { docs.forEach(d => console.log(`  ${d.id} ${d.date} ${d.title} — ${d.url}`)); return; }

  const spent = monthSpent(data.run.runs, month);
  // The deep search may spend at most its budget this run, and never past the month's cap
  const budget = deep ? +(arg('budget') || 5) : null;
  const meter = new Meter(deep ? { ...cfg, capGBP: Math.min(cfg.capGBP, spent + budget) } : cfg, spent);
  if (deep) console.log(`Deep search since ${since}: budget £${budget.toFixed(2)} (£${Math.max(0, cfg.capGBP - spent).toFixed(2)} left of this month's £${cfg.capGBP} cap).`);
  const ask = makeAsk(cfg, meter);
  // The weekly threat search: pages it finds join this week's reading and go through the same checks
  const threatNotes = [];
  if (deep && !process.env.QDAY_DOCS) try {
    const found = await deepSearch({ search: makeSearch({ ...cfg, search: { ...cfg.search, ...cfg.deep } }, meter), prompt: loadPrompts().deep, topics: deepCfg.topics,
      since, today: day, seen: data.watch.seen, have: docs.map(d => d.url), max: deepCfg.maxPages, log: m => { threatNotes.push(m); console.log(m); } });
    found.forEach(d => docs.push({ id: `d${docs.length + 1}`, ...d }));
  } catch (e) { if (!(e instanceof CapReached)) throw e; threatNotes.push(`Deep search stopped: ${e.message}`); }
  if (cfg.threats && !deep && !process.env.QDAY_DOCS) try {
    const found = await threatSearch({ search: makeSearch({ ...cfg, search: { ...cfg.search, ...cfg.threats } }, meter), prompt: loadPrompts().threats,
      since, today: day, seen: data.watch.seen, have: docs.map(d => d.url), log: m => { threatNotes.push(m); console.log(m); } });
    found.forEach(d => docs.push({ id: `d${docs.length + 1}`, ...d }));
  } catch (e) { if (!(e instanceof CapReached)) throw e; threatNotes.push(`Threat search skipped: ${e.message}`); }
  let res, stopped = null;
  try {
    res = await runWeek({ docs, data, ask, prompts: loadPrompts(), today, official: sources.officialHosts || [] });
  } catch (e) {
    if (!(e instanceof CapReached)) throw e;
    stopped = e.message;
    res = { signals: [], held: [], retry: docs.map(d => d.url), position: null, notes: [`Stopped: ${e.message}. This week was skipped.`] };
  }

  res.notes.unshift(...threatNotes);
  // Step 5: vendor and organisation verdicts, then the Stack view (after the reading, so they see this week's evidence)
  let verd = { added: [], held: [] }, stackRes = { entry: null, held: [] };
  if (!stopped) try {
    const o = cfg.opinions || {};
    verd = await verdictPass({ ents: entities(data.vendors, data.orgs), docs, claims: data.claims, history: data.verdicts.history, ask, prompts: loadPrompts(), today: day, cfg: o, official: sources.officialHosts || [], read: cached, log: m => res.notes.push(m) });
    if (deep || stackDue(data.stack, res.signals.length, day, o.stackEveryDays))
      stackRes = await stackPass({ model: data.model, stack: data.stack, signals: [...data.signals, ...res.signals], items: data.items, claims: data.claims, ask, prompts: loadPrompts(), today: day, cfg: o });
  } catch (e) { if (!(e instanceof CapReached)) throw e; stopped = e.message; res.notes.push(`Stopped before finishing the opinions: ${e.message}`); }
  res.held.push(...verd.held);
  if (stackRes.held.length) res.notes.push(...stackRes.held.map(h => `Stack: ${h}`));

  // This week's takeaways for each tab, from checked claims, this run's evidence and the AI views above
  const takeaways = readJson('data/takeaways.json', { tabs: {} });
  let tk = { written: [], held: [] };
  if (!stopped) try {
    const pos = res.position || data.clock.positions.at(-1);
    const views = (stackRes.entry || data.stack.history.at(-1))?.models || [];
    const extra = [
      { kind: 'clock', id: 'clock', text: `This site's Q-Day estimate (${niceDay(pos.date)}): earliest ${niceMonth(pos.earliest)}, most likely ${niceMonth(pos.likely)}, latest ${niceMonth(pos.latest)}; first estimate ${niceMonth(data.clock.positions[0].likely)}.`,
        quote: `earliest ${niceMonth(pos.earliest)}, most likely ${niceMonth(pos.likely)}, latest ${niceMonth(pos.latest)}; first estimate ${niceMonth(data.clock.positions[0].likely)}`, url: null, title: 'This site\'s clock', date: pos.date },
      ...views.flatMap(m => m.components.map(c => ({ kind: 'stack', id: `stack:${m.provider}:${c.name}`, text: `${m.model}'s view of ${c.name}: ${c.gauge} out of 100. ${c.why}`, quote: `${c.name}: ${c.gauge} out of 100`, url: null, title: 'AI view (Stack)', date: day }))),
      ...Object.entries(data.verdicts.history).map(([k, h]) => [k, h.filter(x => x.agreed).at(-1)]).filter(([, v]) => v)
        .map(([k, v]) => ({ kind: 'verdict', id: `verdict:${k}`, text: `${k.split(':')[1]}: ${v.verdict} (${v.date}). ${v.summary}`, quote: v.source.quote, url: v.source.url, title: v.source.title, date: v.date })),
    ];
    tk = await takeawayPass({ slots: readJson('agents/takeaways.json').slots, claims: data.claims, signals: [...data.signals, ...res.signals], extra, store: takeaways, ask, prompts: loadPrompts(), today: day, log: m => res.notes.push(m) });
  } catch (e) { if (!(e instanceof CapReached)) throw e; stopped = e.message; res.notes.push(`Stopped before the takeaways: ${e.message}`); }
  res.held.push(...tk.held.map(h => ({ date: day, url: null, title: `Takeaway (${h.tab})${h.text ? ': ' + h.text : ''}`, quote: null, reason: h.reason, by: 'takeaways' })));

  const cost = +(meter.spentGBP - spent).toFixed(4);
  const run = { date: day, ...(deep ? { job: 'deep', since } : {}), read: docs.length, signals: res.signals.length, held: res.held.length, verdicts: verd.added.length, stack: !!stackRes.entry, clockMoved: !!res.position && res.position.likely !== data.clock.positions.at(-1).likely,
    models: [...new Set(meter.calls.map(c => c.model))], costGBP: cost, monthGBP: +meter.spentGBP.toFixed(4), capGBP: cfg.capGBP,
    warning: meter.spentGBP > cfg.capGBP * cfg.warnAt ? `Over ${Math.round(cfg.warnAt * 100)}% of the monthly cap` : null, stopped, notes: res.notes, calls: meter.calls };
  console.log(JSON.stringify({ ...run, calls: undefined }, null, 1));
  res.held.forEach(h => console.log(`HELD  ${h.title} — ${h.reason}`));
  res.signals.forEach(s => console.log(`NEW   ${s.date} ${s.direction} ${s.title}`));
  if (res.position) console.log(`CLOCK ${res.position.earliest} / ${res.position.likely} / ${res.position.latest}${res.position.held ? ' (' + res.position.held + ')' : ''}`);
  if (dry) { console.log('\n--dry: nothing written.'); return; }

  // Append only
  data.signals.push(...res.signals);
  if (res.position) data.clock.positions.push(res.position);
  data.held.held = [...res.held, ...data.held.held].slice(0, 300);
  const ch = [
    ...res.signals.map(s => ({ date: day, kind: 'signal', ref: s.id, text: `New evidence (${s.direction}): ${s.title}` })),
    ...verd.added.map(v => ({ date: day, kind: 'verdict', ref: v.key, text: v.agreed ? `${v.name}: ${v.verdict} (AI opinion)` : `${v.name}: under review by the AIs` })),
    ...(tk.written.length ? [{ date: day, kind: 'takeaways', ref: day, text: `This week's takeaways rewritten: ${tk.written.join(', ')}.` }] : []),
    ...(stackRes.entry ? [{ date: day, kind: 'stack', ref: day, text: 'Stack: both AIs gave their view of each part.' }] : []),
    ...(res.position ? [{ date: day, kind: 'clock', ref: day, text: res.position.likely === data.clock.positions.at(-2).likely ? `Clock reconsidered by both AIs; most likely date unchanged (${res.position.likely}).` : `Clock moved: most likely ${data.clock.positions.at(-2).likely} → ${res.position.likely}.` }] : []),
  ];
  data.changes.changes = [...ch, ...data.changes.changes].slice(0, 500);
  const retry = new Set(res.retry);
  data.watch.seen = [...new Set([...docs.map(d => d.url).filter(u => !retry.has(u)), ...data.watch.seen])].slice(0, 2000);
  data.watch.pages = pages;
  data.run.runs = [run, ...data.run.runs].slice(0, 104);

  write('data/signals.json', { _readme: readJson('data/signals.json')._readme, signals: data.signals });
  write('data/clock.json', data.clock);
  write('data/held.json', data.held);
  write('data/changes.json', data.changes);
  write('data/watch.json', data.watch);
  write('data/run.json', data.run);
  write('data/verdicts.json', data.verdicts);
  if (stackRes.entry) { data.stack.history.push(stackRes.entry); }
  write('data/stack.json', data.stack);
  write('data/takeaways.json', takeaways);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    `### Weekly run ${day}\n\nRead ${run.read}, new signals ${run.signals}, held ${run.held}, clock ${res.position ? `${res.position.earliest} / **${res.position.likely}** / ${res.position.latest}` : 'not reconsidered'}.\n\nCost this run £${cost.toFixed(2)}; this month £${run.monthGBP.toFixed(2)} of £${cfg.capGBP}.${run.warning ? ' **' + run.warning + '**' : ''}\n\n${res.notes.map(n => '- ' + n).join('\n')}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch(e => { console.error(e); process.exit(1); });
}
