// The claims register (data/claims.json): every factual claim in data/, in one shape, with its sources and
// whether each source has been checked. The page's own data files keep their shapes; this register points into
// them (file + path) so the page and the AIs can look a claim up.
//
//   node scripts/claims.mjs           rebuild the register from data/ (keeps quotes and checks already found)
//
// A claim: { id, file, path, label, kind, origin, text, textHash, figures[], sources[], status }
//   kind: fact (a statement that a source should support), assessment (the site's own judgement or score:
//         shown as opinion, not checked as fact)
//   source: { url, title, quote, quoteBy, date, checked, status, note, foundFigures[], missingFigures[] }
//   status (claim and source):
//     confirmed      the quote is in the source word for word and every figure in the claim is in the source
//     partial        the quote is in the source but supports only part of the claim (some of its figures are not in
//                    the source, or the AI judged the quote covers only part of it; the note says which)
//     quote-missing  the source can be read but no supporting quote has been found yet
//     quote-not-found the stored quote is no longer in the source
//     blocked        the site refuses automated checks (not the same as a broken link)
//     link-broken    the address does not work
//     not-text       the source is a file the checker cannot read
//     unchecked      not checked yet
//     no-source      the claim has no source at all
//     withdrawn      no checked source could be found, even after a web search (scripts/source-search.mjs): the page
//                    hides it (scripts and page read `remove`); it comes back by itself if a later search finds one
//     site           page wording that describes this site itself (a heading, a help line, a disclaimer), not the
//                    world: no outside source is needed (only page text can be this, never data)
//     assessment     the site's own judgement
//
// Parts (5.9.0, scripts/reword.mjs): a claim rewritten sentence by sentence carries parts: [{ text, url, title, quote,
// quoteBy, status, checked, failed? }] and partsHash (the textHash they were checked against). Each part is one
// sentence of the claim with its own source and quote; the script checked the quote word for word on the page and
// every figure of the sentence in the quote, and a second AI agreed the quote supports the sentence. A claim whose
// parts are all confirmed for its present words is confirmed, whatever its sources say on their own.
// Extra fields: sourceSearch { date, model, tried[] } once searched; site: true when the search judged the words
// describe this site; remove (how the page hides it: 'blank' fields, 'drop' the list item, or 'cut' the words)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { numbersIn } from './verify.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const D = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
export const hash = s => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 12);
// Same figure pattern as tests/figures.js
const FIGURE = /\b(?:19|20)\d{2}\b|\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s?%|[~≈]\s?\d|\b\d+(?:\.\d+)?\s?(?:k|K|M|bn|million|billion|qubits?|bytes?|KB|years?|yrs?|days?|months?)\b|\b\d+(?:\.\d+)?×/;
const plain = h => String(h).replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ').replace(/\{\{\w+\}\}/g, '…').replace(/\s+/g, ' ').trim();
const src = (url, title) => (url && /^https?:\/\//.test(url) ? [{ url, title: title || null }] : []);
const evList = ev => (ev || []).filter(e => Array.isArray(e) && /^https?:/.test(e[1])).map(e => ({ url: e[1], title: e[0] }));

// Status order, best first: a claim takes the best status among its sources
export const ORDER = ['confirmed', 'partial', 'quote-missing', 'quote-not-found', 'blocked', 'not-text', 'link-broken', 'unchecked', 'no-source', 'withdrawn', 'site', 'assessment'];
export const LABEL = {
  confirmed: 'Source checked: quote and figures found', partial: 'Source checked: supports part of the claim',
  'quote-missing': 'Source readable; supporting words not found yet', 'quote-not-found': 'Quote no longer in the source',
  blocked: 'Source refuses automated checks', 'link-broken': 'Source link broken', 'not-text': 'Source cannot be read automatically',
  unchecked: 'Not checked yet', 'no-source': 'No source given', withdrawn: 'Removed: no checked source could be found',
  site: 'Describes this site (no outside source needed)', assessment: "The site's own assessment (opinion)",
};

// One rule per data file: what is a claim and what is its source
function* rules() {
  for (const [i, v] of D('vendors.json').entries()) {
    const s = evList(v.ev);
    yield { file: 'vendors.json', path: `[${i}].prod`, label: `${v.n}: products`, kind: 'fact', text: v.prod, sources: s, remove: { blank: ['prod'] } };
    yield { file: 'vendors.json', path: `[${i}].crypto`, label: `${v.n}: post-quantum progress`, kind: 'fact', text: v.crypto, sources: s, remove: { blank: ['crypto'] } };
    yield { file: 'vendors.json', path: `[${i}].why`, label: `${v.n}: score and reasons`, kind: 'assessment', text: v.why, sources: s };
  }
  for (const [i, o] of D('orgs.json').entries()) {
    const s = evList(o.ev);
    yield { file: 'orgs.json', path: `[${i}].what`, label: `${o.n}: what it has done`, kind: 'fact', text: o.what, sources: s, remove: { blank: ['what'] } };
    yield { file: 'orgs.json', path: `[${i}].why`, label: `${o.n}: score and reasons`, kind: 'assessment', text: o.why, sources: s };
  }
  for (const [i, a] of D('attacks.json').entries()) {
    for (const f of ['method', 'impact']) yield { file: 'attacks.json', path: `[${i}].${f}`, label: `${a.name}: ${f}`, kind: 'fact', text: a[f], sources: src(a.url, a.src), remove: { blank: [f] } };
  }
  for (const [i, v] of D('vulns.json').entries()) {
    for (const f of ['affects', 'desc']) yield { file: 'vulns.json', path: `[${i}].${f}`, label: `${v.name} (${v.cve}): ${f === 'desc' ? 'what it is' : 'what it affects'}`, kind: 'fact', text: v[f], sources: src(v.url, v.src), remove: { blank: [f] } };
  }
  // Readiness sentences written by the Readiness pass (scripts/readiness.mjs), each with its own page and checked quote
  const R = fs.existsSync(path.join(ROOT, 'data', 'readiness.json')) ? D('readiness.json') : { entities: [] };
  for (const [i, e] of R.entities.entries()) for (const f of ['products', 'progress']) for (const [j, x] of (e[f] || []).entries())
    yield { file: 'readiness.json', path: `entities[${i}].${f}[${j}]`, label: `${e.name}: ${f === 'products' ? 'products' : 'post-quantum progress'}`, kind: 'fact', text: x.text,
      sources: [{ url: x.url, title: x.title, quote: x.quote, quoteBy: e.by, quoteFound: x.checked }], origin: 'Readiness pass (AI-written)', remove: { drop: true } };
  // New vulnerabilities from NVD and CISA KEV (scripts/vulns-new.mjs): the description is the official record's own words
  const V = fs.existsSync(path.join(ROOT, 'data', 'vulns-new.json')) ? D('vulns-new.json') : { items: [] };
  for (const [i, v] of V.items.entries()) yield { file: 'vulns-new.json', path: `items[${i}].desc`, label: `${v.cve}: what it is`, kind: 'fact', text: v.desc,
    sources: [{ url: v.url, title: `${v.cve} (NVD)`, quote: v.quote, quoteBy: 'NVD record (no AI)', quoteFound: v.found }], origin: 'Weekly vulnerability check (no AI)', remove: { drop: true } };
  const m = D('model.json');
  for (const k of Object.keys(m.targets)) yield { file: 'model.json', path: `targets.${k}.src`, label: `Qubits needed: ${m.targets[k].label}`, kind: 'fact', text: m.targets[k].src, sources: [], remove: { blank: ['src'] } };
  for (const [i, n] of m.ncsc.entries()) yield { file: 'model.json', path: `ncsc[${i}].info`, label: `NCSC ${n.year}: ${n.title}`, kind: 'fact', text: n.info, sources: src(n.href, 'NCSC'), remove: { blank: ['info'] } };
  for (const [i, c] of m.components.entries()) yield { file: 'model.json', path: `components[${i}].detail`, label: `Stack: ${c.name}`, kind: 'fact', text: `${c.metric}. ${c.detail}`, sources: src(c.href, c.srcLabel), remove: { blank: ['metric', 'detail'] } };
  for (const [i, r] of m.regulations.entries()) for (const [j, ms] of (r.milestones || []).entries())
    yield { file: 'model.json', path: `regulations[${i}].milestones[${j}]`, label: `${r.region} ${r.body}: ${ms[0]}`, kind: 'fact', text: `${ms[0]}: ${ms[1]}`, sources: src(r.href, r.srcLabel), remove: { drop: true } };
  for (const [i, s] of D('sizes.json').entries()) yield { file: 'sizes.json', path: `[${i}].bytes`, label: `Size: ${s.name}`, kind: 'fact', text: `${s.name}: ${s.bytes} bytes`, sources: src(s.url), remove: { drop: true } };
  for (const [i, g] of D('gantt.json').entries()) for (const [j, mk] of (g.marks || []).entries())
    yield { file: 'gantt.json', path: `[${i}].marks[${j}]`, label: `${g.region} ${g.body}: ${mk.y} ${mk.l}`, kind: 'fact', text: `${mk.y}: ${mk.d}`, sources: mk.quote ? [{ url: mk.url || g.url, title: g.body, quote: mk.quote, quoteBy: 'Research: found by AI, checked word for word by script, agreed by a second AI', quoteFound: g.checked }] : src(g.url, g.body),
      ...(g.auto ? { origin: 'Research (weekly run)' } : {}), remove: { drop: true } };
  for (const f of ['const-data.json', 'cycle-data.json', 'mg-fw.json']) for (const [i, x] of D(f).entries())
    yield { file: f, path: `[${i}].d`, label: x.n, kind: 'fact', text: x.d, sources: src(x.u, x.s), remove: { blank: ['d'] } };   // other lists point at these by position: keep the name
  for (const [k, t] of Object.entries(D('rec-topics.json'))) yield { file: 'rec-topics.json', path: `${k}.t`, label: `Recommendation: ${k}`, kind: 'fact', text: t.t, sources: evList(t.l), remove: { blank: ['t'] } };
  const c = D('collapse.json');
  for (const series of ['required', 'builtReported', 'builtRoadmap']) for (const [i, p] of c[series].entries())
    yield { file: 'collapse.json', path: `${series}[${i}]`, label: `Trends: ${p.ev}`, kind: 'fact', text: `${p.x}: ${p.ev}`, sources: [], remove: { drop: true } };
  for (const [i, p] of c.vendors.entries()) yield { file: 'collapse.json', path: `vendors[${i}]`, label: `Trends: ${p.name}`, kind: 'fact', text: `${p.y}: ${p.ev}`, sources: [], remove: { drop: true } };
  for (const [i, p] of D('outlook.json').entries()) yield { file: 'outlook.json', path: `[${i}]`, label: `GRI survey ${p.yr}`, kind: 'fact', text: `${p.yr}: ${p.lo}%–${p.hi}%`, sources: [], remove: { drop: true } };
  for (const [i, p] of D('gri-curve.json').entries()) yield { file: 'gri-curve.json', path: `[${i}]`, label: `GRI curve ${p.y}`, kind: 'fact', text: `By ${p.y}: ${p.p}%`, sources: [], remove: { drop: true } };
  for (const [y, n] of Object.entries(D('ransom-volume.json'))) yield { file: 'ransom-volume.json', path: y, label: `Ransomware victims ${y}`, kind: 'fact', text: `${y}: ${n}`, sources: [], remove: { drop: true } };
  // Sentences with figures moved out of the page code (data/text.json): each paragraph, row or item with a figure
  const T = D('text.json');
  // Short pieces (under 40 characters: headings, buttons, link names, "last checked" dates) are labels, not claims
  const pieces = h => String(h).split(/<\/(?:p|tr|li|h\d|div|td)>/i).map(x => ({ raw: x, text: plain(x), links: [...x.matchAll(/href="(https?:[^"]+)"/g)].map(m => m[1]) })).filter(x => FIGURE.test(x.text) && x.text.length >= 40);
  for (const [k, p] of Object.entries(T.panes || {})) if (!['author', 'applog', 'menu', 'glossary'].includes(k))
    for (const [j, x] of pieces(p.html).entries()) yield { file: 'text.json', path: `panes.${k}[${j}]`, label: `Reference: ${k}`, kind: k === 'vmeth' ? 'assessment' : 'fact', text: x.text, sources: x.links.map(u => ({ url: u, title: null })), remove: { cut: x.raw } };
  for (const [k, p] of Object.entries(T.html || {})) for (const [j, x] of pieces(p.html).entries())
    yield { file: 'text.json', path: `html.${k}[${j}]`, label: `Page text: ${x.text.slice(0, 50)}`, kind: 'fact', text: x.text, sources: x.links.map(u => ({ url: u, title: null })), remove: { cut: x.raw } };
  for (const [k, v] of Object.entries(T.strings || {})) if (FIGURE.test(plain(v)) && plain(v).length >= 40 && !/^axis/.test(k))
    yield { file: 'text.json', path: `strings.${k}`, label: `Page text: ${k}`, kind: /Foot$|Caveat$/.test(k) ? 'assessment' : 'fact', text: plain(v), sources: [], remove: { blank: true } };
  for (const [i, d] of D('deadlines.json').deadlines.entries()) yield { file: 'deadlines.json', path: `deadlines[${i}].what`, label: d.title, kind: 'fact', text: d.what, sources: src(d.source?.url, d.source?.title), origin: 'Quantum Observatory', remove: { drop: true } };
  for (const [i, it] of D('evidence/items.json').items.entries()) if (it.evidence?.claim)
    yield { file: 'evidence/items.json', path: `items[${i}].evidence.claim`, label: it.title, kind: 'fact', text: it.evidence.claim, sources: (it.evidence.sources || []).flatMap(s => src(s.url, s.title)), origin: 'Quantum Observatory', remove: { drop: true } };
}

const best = statuses => ORDER.find(s => statuses.includes(s)) || 'unchecked';
export const partsOk = c => !!(c.parts && c.parts.length && c.partsHash === c.textHash && c.parts.every(p => p.status === 'confirmed'));
export function claimStatus(c) {
  if (c.kind === 'assessment') return 'assessment';
  if (partsOk(c)) return 'confirmed';
  const s = c.sources.length ? best(c.sources.map(x => x.status || 'unchecked')) : 'no-source';
  if (s === 'confirmed' || s === 'partial') return s;
  if (c.site && c.file === 'text.json') return 'site';
  // Searched the web and still nothing checked: removed from the page until a source is found
  if (c.sourceSearch?.date) return 'withdrawn';
  return s;
}

// Rebuild, keeping what earlier checks found for claims whose words have not changed
export function build(prev = { claims: [] }, today = new Date().toISOString().slice(0, 10)) {
  const old = new Map(prev.claims.map(c => [c.id, c]));
  const claims = [];
  for (const r of rules()) {
    if (!r.text) continue;
    const id = `${r.file}:${r.path}`, textHash = hash(r.text);
    const was = old.get(id), same = was && was.textHash === textHash;
    const sources = r.sources.map(s => {
      const o = same && was.sources.find(x => x.url === s.url);
      return o ? { ...o, title: s.title || o.title } : { url: s.url, title: s.title, quote: s.quote || null, quoteBy: s.quoteBy || null, ...(s.quoteFound ? { quoteFound: s.quoteFound } : {}), date: null, checked: null, status: 'unchecked', note: null, foundFigures: [], missingFigures: [] };
    });
    // Sources the web search found live only here, not in the data file: keep them while the words are unchanged
    if (same) for (const o of was.sources) if (o.foundBy && !sources.some(x => x.url === o.url)) sources.push(o);
    const c = { id, file: r.file, path: r.path, label: r.label, kind: r.kind, origin: r.origin || 'Q-Day Research v3.5', text: r.text, textHash,
      figures: [...new Set(numbersIn(r.text))], sources, since: same ? was.since : today, remove: r.remove || { blank: true } };
    if (same && was.sourceSearch) c.sourceSearch = was.sourceSearch;
    if (same && was.site) c.site = true;
    if (same && was.parts) { c.parts = was.parts; c.partsHash = was.partsHash; }
    if (same && was.reworded) c.reworded = was.reworded;
    c.status = claimStatus(c);
    claims.push(c);
  }
  return claims;
}

export function counts(claims) {
  const n = Object.fromEntries(ORDER.map(s => [s, 0]));
  claims.forEach(c => n[c.status]++);
  return n;
}

export function save(claims, file = path.join(ROOT, 'data', 'claims.json')) {
  fs.writeFileSync(file, JSON.stringify({
    _readme: 'Every factual claim in data/ in one shape, with its sources and whether each was checked (see scripts/claims.mjs for the statuses). Checked by scripts/sources-check.mjs (no AI); supporting quotes found by scripts/claims-backfill.mjs (AI) and then checked word for word by the script.',
    labels: LABEL, counts: counts(claims), claims,
  }, null, 1) + '\n');
}

export const load = (file = path.join(ROOT, 'data', 'claims.json')) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { claims: [] });

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const claims = build(load());
  save(claims);
  console.log(`${claims.length} claims`, counts(claims));
}
