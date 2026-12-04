// The word-for-word check (plan §3 rules 3 and 4). Pure: no network, no files.
// An AI item is kept only if:
//  - it cites a document this run fetched;
//  - its quote appears in that document (after evening out spaces, quote marks, dashes and case);
//  - every figure it lists, and every number in its title and summary, appears in the document;
//  - its fields fit the shape (direction and kind from fixed lists, lengths sensible).
// Anything else is held back with the reason.

export const DIRECTIONS = ['closer', 'further', 'none'];
export const KINDS = ['estimate', 'hardware', 'attack', 'deadline', 'survey', 'other'];

export function norm(s) {
  return String(s ?? '')
    .normalize('NFKC')
    .replace(/[­​-‍﻿]/g, '')
    .replace(/[‘’‚‛′`´]/g, "'").replace(/[“”„‟″]/g, '"')
    .replace(/[‐‑‒–—―−]/g, '-')
    .replace(/…/g, '...')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

// Numbers as written: 2,048 / 1.5 / 2030 / 20 — commas inside numbers are evened out so "2,048" matches "2048"
const NUM = /\d+(?:[.,]\d+)*/g;
export const numbersIn = s => (norm(s).match(NUM) || []).map(n => n.replace(/,(?=\d{3}\b)/g, ''));
const hasNumber = (normText, n) => new RegExp(`(^|[^\\d.,])${n.replace(/\./g, '\\.')}(?![\\d]|[.,]\\d)`).test(normText.replace(/(\d),(?=\d{3}\b)/g, '$1'));

export function checkItem(item, docs) {
  const reasons = [];
  const doc = docs.get(item?.doc);
  if (!doc) return { ok: false, reasons: ['cites a document this run did not fetch'] };
  const text = norm(doc.text);
  const quote = norm(item.quote);
  if (quote.length < 20) reasons.push('quote too short');
  else if (!text.includes(quote)) reasons.push('quote not found word for word in the source');
  if (!DIRECTIONS.includes(item.direction)) reasons.push(`direction "${item.direction}" not allowed`);
  if (!KINDS.includes(item.kind)) reasons.push(`kind "${item.kind}" not allowed`);
  if (!item.title || String(item.title).length > 140) reasons.push('title missing or too long');
  if (!item.summary || String(item.summary).length > 600) reasons.push('summary missing or too long');
  const figs = [...(item.figures || []).flatMap(numbersIn), ...numbersIn(item.title), ...numbersIn(item.summary)];
  const missing = [...new Set(figs)].filter(n => !hasNumber(text, n));
  if (missing.length) reasons.push(`figure${missing.length > 1 ? 's' : ''} not in the source: ${missing.join(', ')}`);
  return { ok: reasons.length === 0, reasons };
}

// A data point for the Trends chart (qubits needed to break RSA-2048 or ECC-256, or qubits a machine has shown), offered
// with an item: kept only if its number is in the item's quote, and its year is in the quote or is the year the
// document was published. Returns the point, or a reason.
export const SERIES = ['none', 'qubits-required', 'qubits-built'];
export const TARGETS = ['rsa-2048', 'ecc-256', 'other'];
const SCALE = { thousand: 1e3, million: 1e6, billion: 1e9 };
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, fifty: 50, hundred: 100 };
export function checkPoint(item, docDate = '') {
  const p = item?.point;
  if (!p || p.series === 'none') return { point: null };
  if (!SERIES.includes(p.series) || !TARGETS.includes(p.target)) return { reason: 'data point: series or target not allowed' };
  if (p.series === 'qubits-required' && p.target === 'other') return { reason: 'data point: qubits required, but not for RSA-2048 or ECC-256' };
  const year = +String(p.year).trim();
  if (!/^\d{4}$/.test(String(p.year).trim()) || year < 2010 || year > 2060) return { reason: `data point: year "${p.year}" not a year` };
  const m = norm(p.qubits).match(/^(\d+(?:[.,]\d+)*|an?|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|a hundred|one hundred)\s*(thousand|million|billion)?\b/);
  if (!m || (!/\d/.test(m[1]) && !m[2])) return { reason: `data point: "${p.qubits}" not a number of qubits` };
  const word = !/\d/.test(m[1]);
  const n = Math.round((word ? WORDS[m[1].replace(/^(a|one) hundred$/, 'hundred')] : +m[1].replace(/,/g, '')) * (SCALE[m[2]] || 1));
  if (!(n >= 1 && n <= 1e10)) return { reason: `data point: ${p.qubits} qubits out of range` };
  const inQuote = new Set(numbersIn(item.quote));
  const missing = [String(year) === String(docDate).slice(0, 4) ? null : String(year), word ? null : m[1].replace(/,(?=\d{3}\b)/g, '')].filter(x => x && !inQuote.has(x));
  if (missing.length) return { reason: `data point: ${missing.join(' and ')} not in the quote` };
  if (word && !norm(item.quote).includes(m[0].trim())) return { reason: `data point: "${m[0].trim()}" not in the quote` };
  if (m[2] && !norm(item.quote).includes(m[2])) return { reason: `data point: "${m[2]}" not in the quote` };
  // What kind of qubit: cat and logical qubits are not the physical qubits the chart's lines count
  const kind = /\bcat[- ]qubits?\b/i.test(`${p.qubits} ${item.quote}`) ? 'cat' : /\blogical qubits?\b/i.test(`${p.qubits} ${item.quote}`) ? 'logical' : 'physical';
  return { point: { series: p.series, target: p.target, year, qubits: n, as: String(p.qubits).trim(), kind } };
}

// The text around the quote, for the second opinion
export function excerpt(doc, quote, span = 1500) {
  const t = String(doc.text).replace(/\s+/g, ' ');
  const i = norm(t).indexOf(norm(quote));
  if (i < 0) return t.slice(0, span * 2);
  return t.slice(Math.max(0, i - span), i + quote.length + span);
}
