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

// The text around the quote, for the second opinion
export function excerpt(doc, quote, span = 1500) {
  const t = String(doc.text).replace(/\s+/g, ' ');
  const i = norm(t).indexOf(norm(quote));
  if (i < 0) return t.slice(0, span * 2);
  return t.slice(Math.max(0, i - span), i + quote.length + span);
}
