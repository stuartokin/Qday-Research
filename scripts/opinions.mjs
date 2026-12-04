// Step 5 of the rebuild: AI opinions that run with the weekly run, after the reading (scripts/weekly.mjs).
//   verdictPass: a verdict per vendor and organisation, on a fixed scale, from its own pages or official sources
//   stackPass:   both AIs' gauge for each Stack component, citing the evidence
// Every quote is checked word for word by the script; a change of vendor verdict needs both AIs to agree.
// Settings (how many a week, the steadiness limit): "opinions" in agents/models.json. Plan: docs/PLAN-REBUILD.md §5.
import { norm } from './verify.mjs';
import { passages } from './claims-backfill.mjs';

export const VERDICTS = ['moved forward', 'announced only', 'no change', 'went backwards', "can't tell"];
export const MOVES = ['moved forward', 'announced only', 'went backwards'];
export const LABEL_VERDICT = 'AI opinion, not checked by a person. Quote checked word for word against the source; a change needs two AIs to agree.';
export const LABEL_STACK = 'AI opinion, not checked by a person: each AI’s view of how far along this part is, citing checked evidence.';
const str = { type: 'string' };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const SCHEMA = {
  verdict: obj({ answers: { type: 'array', items: obj({ entity: str, verdict: { type: 'string', enum: VERDICTS }, summary: str, quote: str, source: { type: 'integer' } }) } }),
  verdict2: obj({ verdict: { type: 'string', enum: VERDICTS }, reason: str }),
  stack: obj({ components: { type: 'array', items: obj({ name: str, gauge: { type: 'integer' }, change: { type: 'string', enum: ['up', 'down', 'same'] }, why: str, signals: { type: 'array', items: str } }) } }),
};

export const host = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const nameKey = n => n.toLowerCase().replace(/[^a-z0-9]/g, '');
const nameWords = n => n.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 4);
// A host is the entity's own when its name (or a word of it) is in the host: cloudflare.com, blog.cloudflare.com …
export const ownHost = (name, h) => !!h && (h.replace(/[^a-z0-9]/g, '').includes(nameKey(name)) || nameWords(name).some(w => h.includes(w)));
const mentions = (name, text) => new RegExp(`(^|[^A-Za-z])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`).test(text);

// The vendors and organisations, with the addresses of their own pages (from their evidence lists)
export function entities(vendors, orgs) {
  const one = (kind, file, x, i, now) => ({ key: `${kind}:${x.n}`, kind, file, i, name: x.n, now,
    own: (x.ev || []).filter(e => Array.isArray(e) && ownHost(x.n, host(e[1]))).map(e => e[1]) });
  return [...vendors.map((v, i) => one('vendor', 'vendors.json', v, i, `${v.prod} ${v.crypto}`)), ...orgs.map((o, i) => one('org', 'orgs.json', o, i, o.what))];
}

// The latest verdict both AIs agreed on (or the newest when none disputed), for the page and the next run
export function current(hist = []) { return [...hist].reverse().find(h => h.agreed) || null; }

// What each entity has to be judged on this week: feed documents from its own site or an official one that name it,
// and its own pages whose text changed since last week (the source checker notices; read from its cache)
export function candidates({ ents, docs, claims, official, read, today }) {
  const isOfficial = h => official.some(r => new RegExp(r, 'i').test(h));
  const out = [];
  for (const e of ents) {
    const got = [];
    for (const d of docs) if ((ownHost(e.name, host(d.url)) || isOfficial(host(d.url))) && mentions(e.name, d.title + ' ' + d.text)) got.push({ url: d.url, title: d.title, date: d.date, text: d.text, from: 'feed' });
    const changed = new Set((claims || []).filter(c => c.file === e.file && c.path.startsWith(`[${e.i}]`)).flatMap(c => c.sources).filter(s => s.changed === today && e.own.includes(s.url)).map(s => s.url));
    for (const u of changed) { const p = read(u); if (p?.ok && !got.some(g => g.url === u)) got.push({ url: u, title: p.title || u, date: today, text: p.text, from: 'own page (changed this week)' }); }
    if (got.length) out.push({ e, docs: got.slice(0, 3) });
  }
  return out;
}

export async function verdictPass({ ents, docs, claims, history, ask, prompts, today, cfg, official = [], read = () => null, log = () => {} }) {
  const todo = candidates({ ents, docs, claims, official, read, today })
    .sort((a, b) => String(history[a.e.key]?.at(-1)?.date || '').localeCompare(String(history[b.e.key]?.at(-1)?.date || '')))
    .slice(0, cfg.maxVerdictsPerWeek || 12);
  const added = [], held = [];
  for (let i = 0; i < todo.length; i += 4) {
    const batch = todo.slice(i, i + 4);
    const user = batch.map(({ e, docs: ds }) => {
      const was = current(history[e.key]);
      const kw = { text: `${e.name} post-quantum PQC ML-KEM ML-DSA quantum cryptography migration`, figures: [] };
      return `<entity key="${e.key}" kind="${e.kind}">\nName: ${e.name}\nWhat the site says now: ${e.now}\nLast verdict: ${was ? `${was.verdict} (${was.date})` : 'none yet'}\n` +
        ds.map((d, j) => `<source number="${j + 1}" url="${d.url}" date="${d.date}" from="${d.from}">\n${passages(d.text, kw, 3000)}\n</source>`).join('\n') + '\n</entity>';
    }).join('\n\n');
    const r = await ask('claude', { job: 'verdicts', system: prompts.verdict, user, schema: SCHEMA.verdict });
    if (r.error) { log(`verdicts: ${r.error}`); continue; }
    for (const { e, docs: ds } of batch) {
      const a = (r.json.answers || []).find(x => x.entity === e.key);
      if (!a) continue;
      const d = ds[a.source - 1];
      const fail = !VERDICTS.includes(a.verdict) ? 'verdict not on the scale' : !d ? 'no such source' : !a.quote || !norm(d.text).includes(norm(a.quote)) ? 'quote not in the source word for word' : null;
      if (fail) { held.push({ date: today, url: d?.url || null, title: `${e.name}: ${a.verdict}`, quote: a.quote || null, reason: fail, by: r.model }); continue; }
      const entry = { date: today, verdict: a.verdict, summary: a.summary, source: { url: d.url, title: d.title, date: d.date, quote: a.quote, from: d.from }, by: r.model, label: LABEL_VERDICT };
      const was = current(history[e.key]);
      // A move needs a second AI to agree; "no change" and "can't tell" leave the verdict where it was
      if (MOVES.includes(a.verdict) && a.verdict !== was?.verdict) {
        const s = await ask('openai', { job: 'verdict second opinion', system: prompts.verdict2,
          user: `Vendor or organisation: ${e.name}\nVerdict put forward: ${a.verdict}\nSummary: ${a.summary}\nQuote: ${a.quote}\n\n<source url="${d.url}" date="${d.date}">\n${passages(d.text, { text: a.quote + ' ' + e.name, figures: [] }, 3000)}\n</source>`, schema: SCHEMA.verdict2 });
        if (s.error) { held.push({ date: today, url: d.url, title: `${e.name}: ${a.verdict}`, quote: a.quote, reason: `no second opinion (${s.error})`, by: r.model }); continue; }
        entry.second = { model: s.model, verdict: s.json.verdict, reason: s.json.reason };
        entry.agreed = s.json.verdict === a.verdict;
        if (!entry.agreed) entry.underReview = `${r.model} says ${a.verdict}; ${s.model} says ${s.json.verdict}. The earlier verdict stands until they agree.`;
      } else entry.agreed = true;
      (history[e.key] ||= []).push(entry);
      added.push({ key: e.key, name: e.name, ...entry });
    }
  }
  return { added, held };
}

// Both AIs' view of each Stack component. Runs when there is new evidence, or when the last view is a month old.
export function stackDue(stack, newSignals, today, everyDays = 28) {
  const last = stack.history.at(-1);
  return !last || newSignals > 0 || (Date.parse(today) - Date.parse(last.date)) / 864e5 >= everyDays;
}

export function checkStack(json, { names, signalIds, prev, maxStep }) {
  const ok = [], held = [];
  for (const n of names) {
    const c = (json.components || []).find(x => x.name === n);
    // An AI sometimes writes an id as "[sig-…]": the id is what counts
    if (c) c.signals = (c.signals || []).map(x => String(x).replace(/^[\s[("']+|[\s\])"']+$/g, ''));
    const p = prev?.components.find(x => x.name === n);
    if (!c) { held.push(`${n}: no answer`); if (p) ok.push({ ...p, held: true }); continue; }
    if (!Number.isInteger(c.gauge) || c.gauge < 0 || c.gauge > 100) held.push(`${n}: gauge ${c.gauge} is not 0 to 100`);
    else if (!c.why?.trim()) held.push(`${n}: no reason given`);
    else if (c.signals.some(s => !signalIds.has(s))) held.push(`${n}: cites evidence that does not exist (${c.signals.filter(s => !signalIds.has(s)).join(', ')})`);
    else if (p && Math.abs(c.gauge - p.gauge) > maxStep) held.push(`${n}: moved ${c.gauge - p.gauge} points in one go (limit ${maxStep}); kept at ${p.gauge}`);
    else { ok.push(c); continue; }
    if (p) ok.push({ ...p, held: true });
  }
  return { components: ok, held };
}

export async function stackPass({ model, stack, signals, items, claims, ask, prompts, today, cfg, log = () => {} }) {
  const names = model.components.map(c => c.name);
  const signalIds = new Set(signals.map(s => s.id));
  const status = i => (claims || []).find(c => c.id === `model.json:components[${i}].detail`)?.status || 'unchecked';
  const last = stack.history.at(-1);
  const ctx = [
    `Today: ${today}.`, '', 'The components (the site\'s original reading, v3.5, July 2026: pct = how far along, 0 to 100):',
    ...model.components.map((c, i) => status(i) === 'withdrawn' ? `- ${c.name} (original ${c.pct}): its figures were removed (no checked source)` : `- ${c.name} (original ${c.pct}): ${c.metric}. ${c.detail} [source check: ${status(i)}]`),
    '', last ? `Your last views (${last.date}):\n` + last.models.map(m => `${m.model}: ` + m.components.map(c => `${c.name} ${c.gauge}`).join('; ')).join('\n') : 'No earlier AI views: give your starting view.',
    '', `Evidence from the weekly run (id, date, direction, title, quote):`,
    ...signals.slice(-60).map(s => `- [${s.id}] ${s.date} ${s.direction}: ${s.title}. "${s.source.quote}"`),
    '', 'Evidence carried over from the Quantum Observatory (hardware and error correction):',
    ...items.map((i, k) => [i, k]).filter(([i, k]) => i.evidence && /hardware|qubit|code|fault|logical|software|cryptanaly/.test(String(i.cluster)) &&
      (claims || []).find(c => c.id === `evidence/items.json:items[${k}].evidence.claim`)?.status !== 'withdrawn').slice(0, 30).map(([i]) => `- ${i.title}: ${i.evidence.claim}`),
  ].join('\n');
  const models = [], held = [];
  for (const p of ['claude', 'openai']) {
    const r = await ask(p, { job: 'stack', system: prompts.stack, user: ctx, schema: SCHEMA.stack });
    if (r.error) { held.push(`${p}: ${r.error}`); continue; }
    const prev = last?.models.find(m => m.provider === p);
    const c = checkStack(r.json, { names, signalIds, prev, maxStep: cfg.stackMaxStep || 10 });
    held.push(...c.held.map(h => `${r.model}: ${h}`));
    if (c.components.length) models.push({ provider: p, model: r.model, components: c.components });
  }
  if (!models.length) return { entry: null, held };
  return { entry: { date: today, models, label: LABEL_STACK }, held };
}
