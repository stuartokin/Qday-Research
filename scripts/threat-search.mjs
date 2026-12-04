// The weekly threat search (AI, small and capped), inside the weekly run. Claude with web search looks for pages from
// the past week about threats to public-key cryptography: quantum cryptanalysis results, attacks on post-quantum
// algorithms, classical breaks of RSA or elliptic curves, harvest-now-decrypt-later warnings, official warnings.
// Official sources and papers first. The pages it finds are read by the script and go into the week's reading like
// any feed item: the extraction, the word-for-word checks and the second opinion all apply (scripts/weekly.mjs).
// Settings: "threats" in agents/models.json; prompt agents/prompts/threat-search.md.
import { readPage } from './source-search.mjs';

const OWN = /(^|\.)horizonqltd\.com$|(^|\.)stuartokin\.github\.io$/i;
const str = { type: 'string' };
export const TOOL = {
  name: 'report_threats', description: 'Give the pages you found.',
  input_schema: { type: 'object', additionalProperties: false, required: ['pages'], properties: { pages: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['url', 'title', 'kind', 'date', 'what'], properties: {
      url: str, title: str, kind: { type: 'string', enum: ['official', 'paper', 'company', 'press', 'other'] }, date: str, what: str } } } } },
};
const RANK = { official: 0, paper: 1, company: 2, press: 3, other: 4 };

// Pages to read (pure apart from reading; tested with a stand-in reader)
// pageDates: use the date the page states about itself where it has one (the deep search); the weekly threat search
// keeps the search's own date, as before
export async function threatDocs({ answer, since, today, seen = [], have = [], read = readPage, max = 8, from = 'threat search', pageDates = false, log = () => {} }) {
  const skip = new Set([...seen, ...have]);
  const out = [];
  const pages = (answer?.pages || []).filter(p => /^https:\/\//.test(p.url)).sort((a, b) => (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9));
  for (const p of pages) {
    if (out.length >= max) break;
    let h; try { h = new URL(p.url).hostname; } catch { continue; }
    if (OWN.test(h) || skip.has(p.url)) continue;
    // The date the page states about itself comes first; the AI's date only when the page states none
    const said = /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : null;
    if (!pageDates && !said) { log(`${from}: ${p.url} skipped (no date)`); continue; }
    if (said && !pageDates && (said < since || said > today)) { log(`${from}: ${p.url} skipped (date ${said} outside ${since} to ${today})`); continue; }
    const page = await read(p.url);
    if (!page?.ok) { log(`${from}: ${p.url} could not be read (${page?.kind || 'error'})`); continue; }
    if (page.text.length < 300) continue;
    const date = (pageDates && page.date) || said, approx = pageDates && page.date && page.dateApprox ? page.dateApprox : null;
    // a month-only date counts if any of that month is inside the dates
    const inside = d => d && (approx ? d.slice(0, 7) >= since.slice(0, 7) : d >= since) && d <= today;
    if (!inside(date)) { log(`${from}: ${p.url} skipped (${date ? `dated ${date}, outside ${since} to ${today}` : 'no date on the page or from the search'})`); continue; }
    out.push({ url: p.url, title: p.title || page.title || h, date, ...(approx ? { dateApprox: approx } : {}), from: `${from} (${p.kind})`, text: page.text.slice(0, 12000) });
    skip.add(p.url);
  }
  return out;
}

export async function threatSearch({ search, prompt, since, today, seen, have, read, log = () => {} }) {
  const r = await search({ job: 'threat search', system: prompt, user: `Today is ${today}. Find pages published from ${since} to ${today}.`, tool: TOOL });
  if (r.error) { log(`threat search: ${r.error}`); return []; }
  const docs = await threatDocs({ answer: r.json, since, today, seen, have, read, log });
  log(`threat search: ${r.json.pages?.length || 0} pages proposed, ${docs.length} new and read (${r.searches} searches)`);
  return docs;
}

// The deep search (mode 'deep', by hand): one search per topic in agents/deep.json, for pages since a date given;
// the pages join the reading like the threat search's. Stops cleanly when the budget is reached.
export async function deepSearch({ search, prompt, topics, since, today, seen, have, read, max = 6, log = () => {} }) {
  const docs = [];
  for (const t of topics) {
    const r = await search({ job: `deep search (${t.section})`, system: prompt, user: `Today is ${today}. Topic: ${t.find}.\nFind pages published from ${since} to ${today}.`, tool: TOOL });
    if (r.error) { log(`deep search, ${t.section}: ${r.error}`); continue; }
    const got = await threatDocs({ answer: r.json, since, today, seen, have: [...have, ...docs.map(d => d.url)], read, max, from: `deep search, ${t.section}`, pageDates: true, log });
    log(`deep search, ${t.section}: ${r.json.pages?.length || 0} pages proposed, ${got.length} new and read (${r.searches} searches)`);
    docs.push(...got);
  }
  return docs;
}
