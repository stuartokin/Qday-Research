// The rewording pass (5.9.0): claims whose sources support only part of what they say are rewritten, sentence by
// sentence, to say no more than their sources do. Nothing is published on the AIs' word alone:
//   1. Claude rewrites the claim from passages of its own sources: each sentence with the source and the exact
//      words that support it. What the sources do not support is left out (and listed in data/reword.json).
//   2. The script checks every quote word for word against the whole page, every figure and every name or version
//      with a digit in the sentence against its quote, and that any fixed prefix's figures (a milestone's year)
//      are in a quote.
//   3. OpenAI reads each sentence against its quote, and the new text against the old, and must agree that every
//      sentence is supported and that nothing misleads (no lost qualifier, no change of certainty or meaning).
//   A claim that fails any check gets one more try with the reasons; if that fails too it is left as it was.
// Then the data file is changed, the register rebuilt, and the claim carries its checked parts (scripts/claims.mjs).
//
//   node scripts/reword.mjs [--budget=3] [--max=400] [--only=vendors.json,orgs.json]   after scripts/sources-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { norm, numbersIn } from './verify.mjs';
import { load, save, counts, build, claimStatus } from './claims.mjs';
import { cached } from './sources-check.mjs';
import { passages } from './claims-backfill.mjs';
import { Meter, CapReached, makeAsk, withMonthCap } from './ai.mjs';
import { monthSpent } from './weekly.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// Which claims can be rewritten, and where their words live. Order: most visible and highest risk first.
export const ORDER = ['vendors.json', 'orgs.json', 'attacks.json', 'vulns.json', 'evidence/items.json', 'deadlines.json', 'model.json', 'gantt.json', 'const-data.json', 'cycle-data.json', 'mg-fw.json', 'rec-topics.json', 'text.json'];
const toks = p => (p.match(/[^.[\]]+|\[\d+\]/g) || []).map(t => (t[0] === '[' ? +t.slice(1, -1) : t));
const getAt = (o, p) => toks(p).reduce((a, k) => (a == null ? a : a[k]), o);
const setAt = (o, p, v) => { const t = toks(p), last = t.pop(); const parent = t.reduce((a, k) => a[k], o); parent[last] = v; };

// Where a claim's words are in its data file (pure; tested). Returns { prefix, value, write(data, newValue) } or null.
export function editable(c, data) {
  const v = getAt(data, c.path);
  if (c.file === 'model.json' && /^regulations\[\d+\]\.milestones\[\d+\]$/.test(c.path) && Array.isArray(v) && `${v[0]}: ${v[1]}` === c.text)
    return { prefix: `${v[0]}: `, value: v[1], write: (d, n) => { getAt(d, c.path)[1] = n; } };
  if (c.file === 'gantt.json' && /^\[\d+\]\.marks\[\d+\]$/.test(c.path) && v && `${v.y}: ${v.d}` === c.text)
    return { prefix: `${v.y}: `, value: v.d, write: (d, n) => { getAt(d, c.path).d = n; } };
  if (c.file === 'text.json' && !/^strings\./.test(c.path)) return null;          // page HTML: not rewritten by script
  if (typeof v !== 'string' || v !== c.text || /<[a-z][^>]*>/i.test(v)) return null;
  return { prefix: '', value: v, write: (d, n) => setAt(d, c.path, n) };
}

const hasNumber = (normText, n) => new RegExp(`(^|[^\\d.,])${n.replace(/\./g, '\\.')}(?![\\d]|[.,]\\d)`).test(normText.replace(/(\d),(?=\d{3}\b)/g, '$1'));
// Names and versions with a digit in them (ML-KEM-768, X25519, CVE-2014-0160, FIPS 203, Chrome 131)
const coded = s => [...new Set((String(s).match(/\b[A-Za-z][A-Za-z0-9+_.-]*\d[A-Za-z0-9+_.-]*\b/g) || []).map(x => x.replace(/[.-]+$/, '')))];

// The script's checks on one rewrite (pure; tested). pages: url -> page text. Returns [] when every check passes.
export function checkRewrite(c, ed, rw, pages) {
  const problems = [];
  const parts = rw.parts || [];
  if (!parts.length) return ['no sentences'];
  const text = parts.map(p => p.text.trim()).join(' ');
  if (/<[a-z][^>]*>/i.test(text)) problems.push('markup in the text');
  if (text.length > Math.max(ed.value.length * 1.15, ed.value.length + 40)) problems.push('longer than the original');
  parts.forEach((p, i) => {
    const s = c.sources[p.source - 1], page = s && pages.get(s.url);
    if (!s) { problems.push(`sentence ${i + 1}: no such source`); return; }
    if (!page) { problems.push(`sentence ${i + 1}: its source could not be read`); return; }
    const q = norm(p.quote || '');
    if (q.length < 20) { problems.push(`sentence ${i + 1}: quote too short`); return; }
    if (!norm(page).includes(q)) { problems.push(`sentence ${i + 1}: the quote is not on the page word for word`); return; }
    const miss = numbersIn(p.text).filter(n => !hasNumber(q, n));
    if (miss.length) problems.push(`sentence ${i + 1}: figures not in its quote: ${miss.join(', ')}`);
    const nm = coded(p.text).filter(x => !q.includes(norm(x)));
    if (nm.length) problems.push(`sentence ${i + 1}: names or versions not in its quote: ${nm.join(', ')}`);
  });
  if (ed.prefix) {
    const all = norm(parts.map(p => p.quote).join(' '));
    const miss = numbersIn(ed.prefix).filter(n => !hasNumber(all, n));
    if (miss.length) problems.push(`the fixed start "${ed.prefix.trim()}" has figures in no quote: ${miss.join(', ')}`);
  }
  return problems;
}

const SCHEMA_RW = { type: 'object', additionalProperties: false, required: ['answers'], properties: { answers: { type: 'array', items: { type: 'object', additionalProperties: false,
  required: ['claim', 'possible', 'parts', 'left_out'], properties: { claim: { type: 'string' }, possible: { type: 'boolean' }, left_out: { type: 'string' },
    parts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'source', 'quote'], properties: { text: { type: 'string' }, source: { type: 'integer' }, quote: { type: 'string' } } } } } } } } };
const SCHEMA_CK = { type: 'object', additionalProperties: false, required: ['answers'], properties: { answers: { type: 'array', items: { type: 'object', additionalProperties: false,
  required: ['claim', 'sentences', 'misleading', 'reason'], properties: { claim: { type: 'string' }, misleading: { type: 'boolean' }, reason: { type: 'string' },
    sentences: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'supported'], properties: { n: { type: 'integer' }, supported: { type: 'boolean' } } } } } } } } };

const FIELD = { prod: 'products in scope (a short list or one sentence)', crypto: 'its post-quantum progress', what: 'what the organisation has done', method: 'how the attack worked',
  impact: 'what the attack did', affects: 'what the flaw affects (a short phrase, products and versions)', desc: 'what the flaw is', claim: 'the evidence', d: 'a short explanation', t: 'a recommendation', info: 'a milestone note' };
const fieldOf = c => FIELD[(c.path.match(/\.(\w+)$/) || [])[1]] || 'a statement';

export async function reword({ claims, data, ask, prompts, today, read = u => cached(u), max = 400, only = null, log = console.log }) {
  const todo = claims.filter(c => c.kind === 'fact' && ['partial', 'quote-missing'].includes(c.status) && (!only || only.includes(c.file)) && data[c.file] && editable(c, data[c.file]))
    .sort((a, b) => ORDER.indexOf(a.file) - ORDER.indexOf(b.file)).slice(0, max);
  log(`${todo.length} claims to reword.`);
  const done = [], failed = [];
  const pagesOf = c => new Map(c.sources.map(s => [s.url, read(s.url)]).filter(([, p]) => p && p.ok).map(([u, p]) => [u, p.text]));
  let queue = todo.map(c => ({ c, ed: editable(c, data[c.file]), tries: 0, why: null }));
  // The cap stops the run, never the claims already checked: they are returned and published
  try { while (queue.length) {
    const next = [];
    for (let i = 0; i < queue.length; i += 4) {
      const batch = queue.slice(i, i + 4).map((x, k) => ({ ...x, key: `c${k + 1}`, pages: pagesOf(x.c) })).filter(x => x.pages.size);
      if (!batch.length) continue;
      const user = batch.map(b => {
        const srcs = b.c.sources.map((s, j) => ({ s, j })).filter(x => b.pages.has(x.s.url));
        const each = Math.max(1500, Math.floor(6000 / srcs.length));
        return `<claim key="${b.key}" kind="${fieldOf(b.c)}" label="${b.c.label}">\n` + (b.ed.prefix ? `<fixed_start>${b.ed.prefix.trim()}</fixed_start>\n` : '') + `<text>${b.ed.value}</text>\n` +
          (b.why ? `<earlier_attempt_rejected>${b.why}</earlier_attempt_rejected>\n` : '') +
          srcs.map(x => `<source number="${x.j + 1}" title="${x.s.title || ''}" url="${x.s.url}">\n${passages(b.pages.get(x.s.url), { text: b.c.text, figures: b.c.figures }, each)}\n</source>`).join('\n') + '\n</claim>';
      }).join('\n\n');
      const r = await ask('claude', { job: 'reword', system: prompts.reword, user, schema: SCHEMA_RW });
      if (r.error) { log(`batch: ${r.error}`); batch.forEach(b => failed.push({ id: b.c.id, why: r.error })); continue; }
      const cands = [];
      for (const b of batch) {
        const a = (r.json.answers || []).find(x => x.claim === b.key);
        if (!a || !a.possible || !a.parts.length) { failed.push({ id: b.c.id, why: a?.left_out || 'Claude found nothing it could support' }); continue; }
        const probs = checkRewrite(b.c, b.ed, a, b.pages);
        if (probs.length) { if (b.tries < 1) next.push({ ...b, tries: b.tries + 1, why: `The script found: ${probs.join('; ')}.` }); else failed.push({ id: b.c.id, why: probs.join('; ') }); continue; }
        cands.push({ ...b, a });
      }
      if (!cands.length) continue;
      // The second opinion: every sentence against its quote, and the whole against the original
      const user2 = cands.map(x => `<claim key="${x.key}">\n<original>${x.ed.prefix}${x.ed.value}</original>\n` + (x.ed.prefix ? `<fixed_start>${x.ed.prefix.trim()}</fixed_start>\n` : '') +
        x.a.parts.map((p, n) => `<sentence n="${n + 1}">${p.text}</sentence>\n<quote n="${n + 1}" source="${x.c.sources[p.source - 1].title || x.c.sources[p.source - 1].url}">${p.quote}</quote>`).join('\n') + '\n</claim>').join('\n\n');
      const r2 = await ask('openai', { job: 'reword-check', system: prompts.check, user: user2, schema: SCHEMA_CK });
      if (r2.error) { log(`check: ${r2.error}`); cands.forEach(x => failed.push({ id: x.c.id, why: `second opinion: ${r2.error}` })); continue; }
      for (const x of cands) {
        const v = (r2.json.answers || []).find(y => y.claim === x.key);
        const bad = !v ? ['no answer'] : [...x.a.parts.map((p, n) => (v.sentences.find(s => s.n === n + 1)?.supported ? null : `sentence ${n + 1} is not supported by its quote`)).filter(Boolean), ...(v.misleading ? [`misleading: ${v.reason}`] : [])];
        if (bad.length) { const why = `The second AI found: ${bad.join('; ')}${v?.reason && !v.misleading ? ` (${v.reason})` : ''}.`; if (x.tries < 1) next.push({ ...x, tries: x.tries + 1, why }); else failed.push({ id: x.c.id, why }); continue; }
        done.push({ c: x.c, ed: x.ed, a: x.a, by: [r.model, r2.model] });
      }
      log(`reworded so far: ${done.length}; left as they were: ${failed.length}`);
    }
    queue = next;
  } } catch (e) { if (!(e instanceof CapReached)) throw e; log(`Stopped: ${e.message}`); return { done, failed, asked: todo.length, stopped: e.message }; }
  return { done, failed, asked: todo.length };
}

// Write the reworded claims into their data files, rebuild the register, attach the checked parts (pure apart from the
// data objects passed in; tested)
export function apply({ done, data, reg, today }) {
  const log = [];
  for (const d of done) {
    const text = d.a.parts.map(p => p.text.trim()).join(' ');
    d.ed.write(data[d.c.file], text);
    log.push({ id: d.c.id, date: today, before: d.c.text, after: d.ed.prefix + text, left_out: d.a.left_out || '', by: d.by, parts: d.a.parts.map(p => ({ text: p.text.trim(), url: d.c.sources[p.source - 1].url, quote: p.quote })) });
  }
  return log;
}

export function attach(claims, log, today) {
  const byId = new Map(log.map(l => [l.id, l]));
  for (const c of claims) {
    const l = byId.get(c.id);
    if (!l || c.text !== l.after) continue;
    c.parts = l.parts.map(p => ({ text: p.text, url: p.url, title: (c.sources.find(s => s.url === p.url) || {}).title || null, quote: p.quote, quoteBy: `${l.by[0]}, agreed by ${l.by[1]}`, status: 'confirmed', checked: today }));
    c.partsHash = c.textHash; c.reworded = today; c.status = claimStatus(c);
  }
}

// JSON written back in each file's own indentation
const indentOf = s => ((s.match(/^\{?\[?\n( +)/) || [])[1] || ' ').length;

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
  const today = new Date().toISOString().slice(0, 10);
  const cfg = withMonthCap(JSON.parse(fs.readFileSync(path.join(ROOT, 'agents', 'models.json'), 'utf8')), today.slice(0, 7));
  const runs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'run.json'), 'utf8')).runs;
  const left = Math.max(0, cfg.capGBP - monthSpent(runs, today.slice(0, 7)));
  const budget = Math.min(+(arg('budget') || 3), left);
  console.log(`Budget £${budget.toFixed(2)} (£${left.toFixed(2)} left of this month's £${cfg.capGBP} cap).`);
  const meter = new Meter({ ...cfg, capGBP: budget }, 0);
  const ask = makeAsk({ ...cfg, claude: { ...cfg.claude, effort: cfg.reword?.effort || 'medium', maxTokens: cfg.reword?.maxTokens || 12000 } }, meter);
  const rules = fs.readFileSync(path.join(ROOT, 'agents', 'RULES.md'), 'utf8');
  const P = f => fs.readFileSync(path.join(ROOT, 'agents', 'prompts', f), 'utf8').replace('{{RULES}}', rules);
  const reg = load();
  const files = [...new Set(reg.claims.map(c => c.file))].filter(f => ORDER.includes(f));
  const raw = Object.fromEntries(files.map(f => [f, fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')]));
  const data = Object.fromEntries(files.map(f => [f, JSON.parse(raw[f])]));
  const res = await reword({ claims: reg.claims, data, ask, prompts: { reword: P('reword.md'), check: P('reword-check.md') }, today, max: +(arg('max') || 400), only: arg('only') ? arg('only').split(',') : null });
  const log = apply({ done: res.done, data, reg, today });
  for (const f of new Set(res.done.map(d => d.c.file))) fs.writeFileSync(path.join(ROOT, 'data', f), JSON.stringify(data[f], null, indentOf(raw[f])) + '\n');
  const claims = build(reg, today);
  attach(claims, log, today);
  save(claims);
  const logFile = path.join(ROOT, 'data', 'reword.json');
  const old = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : { _readme: 'Claims rewritten by scripts/reword.mjs to say no more than their sources: before, after, what was left out, and each sentence with its source and checked quote. Newest first.', changes: [], notDone: [] };
  old.changes = [...log, ...old.changes];
  old.notDone = [...res.failed.map(f => ({ ...f, date: today })), ...(old.notDone || []).filter(n => !log.some(l => l.id === n.id) && !res.failed.some(f => f.id === n.id))];
  fs.writeFileSync(logFile, JSON.stringify(old, null, 1) + '\n');
  const n = counts(claims);
  const summary = `Reworded ${log.length} of ${res.asked} claims; ${res.failed.length} left as they were${res.stopped ? '; the rest wait for the next run (cap reached)' : ''}; cost £${meter.spentGBP.toFixed(2)}.`;
  console.log(summary, n);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Rewording ${today}\n\n${summary}\n\n${Object.entries(n).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`);
  const runFile = path.join(ROOT, 'data', 'run.json');
  const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
  run.runs.unshift({ date: today, job: 'rewording', read: 0, signals: 0, held: 0, clockMoved: false, models: [...new Set(meter.calls.map(c => c.model))], costGBP: +meter.spentGBP.toFixed(4), monthGBP: null, capGBP: budget, notes: [summary], calls: meter.calls });
  fs.writeFileSync(runFile, JSON.stringify(run, null, 1) + '\n');
}
