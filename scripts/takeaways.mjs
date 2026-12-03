// This week's takeaways (AI, inside the weekly run): a short summary at the top of each tab, written by Claude only
// from claims with a checked source and from this run's checked evidence. Every sentence cites the items it rests on;
// the script checks the citations exist and that every figure in a sentence is in a cited item's checked quote; OpenAI
// then reviews each tab's summary for fairness against the same items. A tab whose summary fails keeps last week's.
// Tabs, topics and which data each draws on: agents/takeaways.json. Prompts: agents/prompts/takeaways.md, takeaways2.md.
import { numbersIn } from './verify.mjs';

export const LABEL_TK = 'AI-written summary of checked sources, not checked by a person. Every figure is checked against the cited quotes by a script; a second AI reviewed it for fairness.';
const str = { type: 'string' };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const SCHEMA = {
  write: obj({ tabs: { type: 'array', items: obj({ tab: str, sentences: { type: 'array', items: obj({ text: str, cites: { type: 'array', items: str } }) } }) } }),
  review: obj({ tabs: { type: 'array', items: obj({ tab: str, fair: { type: 'boolean' }, reason: str }) } }),
};

// The items a tab may draw on: checked claims from its files, the latest evidence and AI views (pure; tested)
export function evidenceFor(slot, { claims, signals, extra = [], max = 60 }) {
  const items = [];
  const ok = c => c.kind === 'fact' && (c.status === 'confirmed' || c.status === 'partial');
  for (const c of claims.filter(c => ok(c) && (slot.claimFiles || []).includes(c.file) && (!slot.paths || slot.paths.some(p => c.path.startsWith(p))))) {
    const s = c.sources.find(x => x.status === c.status && x.quote);
    if (s) items.push({ id: c.id, text: c.text, quote: s.quote, url: s.url, title: s.title || null, date: s.checked || null });
  }
  if (slot.signals) {
    const re = slot.signals === true ? null : new RegExp(slot.signals, 'i');
    for (const s of signals.filter(s => !re || re.test(`${s.kind} ${s.threat || ''}`)).slice(-20))
      items.push({ id: s.id, text: `${s.date}: ${s.title}. ${s.summary || ''}`, quote: s.source?.quote || '', url: s.source?.url || null, title: s.source?.title || null, date: s.date });
  }
  items.push(...extra.filter(x => (slot.extra || []).includes(x.kind)));
  return items.slice(-max);
}

// Check one tab's sentences against its items (pure; tested)
export function checkTab(sentences, items) {
  const byId = new Map(items.map(i => [i.id, i]));
  const ok = [], held = [];
  for (const s of sentences || []) {
    const cites = [...new Set(s.cites || [])];
    const bad = cites.filter(c => !byId.has(c));
    if (!s.text?.trim() || s.text.length > 400) { held.push({ text: s.text, reason: 'empty or too long' }); continue; }
    if (!cites.length || bad.length) { held.push({ text: s.text, reason: bad.length ? `cites items that do not exist: ${bad.join(', ')}` : 'cites nothing' }); continue; }
    const inQuotes = new Set(cites.flatMap(c => numbersIn(byId.get(c).quote || '')));
    const missing = numbersIn(s.text).filter(n => !inQuotes.has(n));
    if (missing.length) { held.push({ text: s.text, reason: `figures not in the cited quotes: ${missing.join(', ')}` }); continue; }
    ok.push({ text: s.text.trim(), cites: cites.map(c => { const i = byId.get(c); return { id: c, url: i.url, title: i.title }; }) });
  }
  return { ok, held };
}

export async function takeawayPass({ slots, claims, signals, extra = [], store, ask, prompts, today, log = () => {} }) {
  const ev = Object.fromEntries(slots.map(s => [s.tab, evidenceFor(s, { claims, signals, extra })]));
  const use = slots.filter(s => ev[s.tab].length);
  if (!use.length) return { written: [], held: [] };
  const user = `Today: ${today}.\n\n` + use.map(s => `<tab name="${s.tab}" topic="${s.topic}">\n` +
    ev[s.tab].map(i => `<item id="${i.id}"${i.date ? ` date="${i.date}"` : ''}>\n${i.text}\nChecked quote: "${i.quote}"\n</item>`).join('\n') + '\n</tab>').join('\n\n');
  const r = await ask('claude', { job: 'takeaways', system: prompts.takeaways, user, schema: SCHEMA.write });
  if (r.error) { log(`takeaways: ${r.error}`); return { written: [], held: [] }; }
  const drafts = [], held = [];
  for (const s of use) {
    const t = (r.json.tabs || []).find(x => x.tab === s.tab);
    if (!t) { held.push({ tab: s.tab, reason: 'no answer' }); continue; }
    const c = checkTab(t.sentences, ev[s.tab]);
    held.push(...c.held.map(h => ({ tab: s.tab, ...h })));
    if (c.ok.length >= (s.minSentences || 1)) drafts.push({ tab: s.tab, sentences: c.ok });
    else held.push({ tab: s.tab, reason: 'too few sentences passed the checks; last week\'s kept' });
  }
  if (!drafts.length) return { written: [], held };
  // A second AI reviews each tab's summary against the same items
  const rv = await ask('openai', { job: 'takeaways review', system: prompts.takeaways2, schema: SCHEMA.review,
    user: drafts.map(d => `<tab name="${d.tab}">\nSummary:\n${d.sentences.map(x => `- ${x.text} [${x.cites.map(c => c.id).join(', ')}]`).join('\n')}\n\nItems:\n` +
      ev[d.tab].filter(i => d.sentences.some(x => x.cites.some(c => c.id === i.id))).map(i => `<item id="${i.id}">${i.text}\nChecked quote: "${i.quote}"</item>`).join('\n') + '\n</tab>').join('\n\n') });
  const written = [];
  store.tabs ||= {};
  for (const d of drafts) {
    const v = rv.error ? null : (rv.json.tabs || []).find(x => x.tab === d.tab);
    if (!v || !v.fair) { held.push({ tab: d.tab, reason: v ? `second AI: ${v.reason}` : `no review (${rv.error || 'no answer'}); last week's kept` }); continue; }
    store.tabs[d.tab] = { date: today, sentences: d.sentences, by: r.model, review: { model: rv.model, reason: v.reason }, label: LABEL_TK };
    written.push(d.tab);
  }
  log(`takeaways: ${written.length} tabs written (${written.join(', ') || 'none'}), ${held.length} held`);
  return { written, held };
}
