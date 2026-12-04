// The source checker (no AI, no cost). For every claim in data/claims.json, reads each source and records:
// can it be read; is the stored quote still there word for word; which of the claim's figures appear in it.
//
//   node scripts/sources-check.mjs            check every source, update data/claims.json
//   node scripts/sources-check.mjs --only=N   check at most N sources (for a quick look)
//   node scripts/sources-check.mjs --file=readiness.json   check only that data file's claims
//
// Pages it reads are kept in .agent-run/sources/ for the rest of the same run (the quote finder reads them there).
import fs from 'node:fs';
import path from 'node:path';
import { readSource, SourceError, fingerprint } from './text.mjs';
import { norm, numbersIn } from './verify.mjs';
import { build, load, save, counts, claimStatus, hash } from './claims.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const CACHE = path.join(ROOT, '.agent-run', 'sources');

// NIST's vulnerability pages need a browser; NIST provides an official data service for automated readers
export function readVia(u) {
  const nvd = u.match(/^https:\/\/nvd\.nist\.gov\/vuln\/detail\/(CVE-\d{4}-\d+)/i);
  return nvd ? `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${nvd[1].toUpperCase()}` : u;
}

const hasNumber = (normText, n) => new RegExp(`(^|[^\\d.,])${n.replace(/\./g, '\\.')}(?![\\d]|[.,]\\d)`).test(normText.replace(/(\d),(?=\d{3}\b)/g, '$1'));

// Judge one source of one claim against the source's text (pure; tested)
export function assess(claim, source, text, today) {
  const t = norm(text);
  const found = claim.figures.filter(n => hasNumber(t, n));
  const missing = claim.figures.filter(n => !found.includes(n));
  let status, note = null;
  if (source.quote) {
    if (!t.includes(norm(source.quote))) { status = 'quote-not-found'; note = 'The stored quote is no longer in the source.'; }
    else if (missing.length) { status = 'partial'; note = `Figures in the claim not found in the source: ${missing.join(', ')}.`; }
    // An AI's judgement that the quote supports only part of the claim stays, week after week
    else if (source.supports === 'partly') { status = 'partial'; note = `${source.quoteBy || 'The AI'} judged that this quote supports only part of the claim.`; }
    else status = 'confirmed';
  } else {
    status = 'quote-missing';
    if (claim.figures.length) note = `Figures found in the source: ${found.length} of ${claim.figures.length}.`;
  }
  return { ...source, status, note, checked: today, foundFigures: found, missingFigures: missing };
}

export const cacheFile = url => path.join(CACHE, hash(url) + '.json');
export function cached(url) { const f = cacheFile(url); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; }

// Read every source once: at most 6 at a time, 2 s apart on the same site
async function readAll(urls, log) {
  fs.mkdirSync(CACHE, { recursive: true });
  const lastHit = {}, out = new Map();
  const host = u => { try { return new URL(u).hostname; } catch { return u; } };
  const queue = [...urls];
  async function worker() {
    for (let u; (u = queue.shift());) {
      const h = host(u), wait = (lastHit[h] || 0) + 2000 - Date.now();
      lastHit[h] = Date.now() + Math.max(0, wait);
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      let res;
      try { const s = await readSource(readVia(u)); res = { ok: true, ...s, fingerprint: fingerprint(s.text), ...(readVia(u) !== u ? { viaNote: 'Read through NIST\'s official data service (the same record).' } : {}) }; }
      catch (e) { res = { ok: false, kind: e instanceof SourceError ? e.kind : 'link-broken', note: e.message }; }
      out.set(u, res);
      fs.writeFileSync(cacheFile(u), JSON.stringify({ url: u, ...res }));
      log(`${res.ok ? 'read ' : res.kind.padEnd(5)} ${u}${res.ok ? ` (${res.kind}, ${res.text.length} chars)` : ' — ' + res.note}`);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}

// A temporary failure (rate limit, server error, timeout) does not undo an earlier good check (5.8.0): the last
// result is kept, marked with the failure, for up to GRACE_DAYS after it was last read; then the failure counts.
export const GRACE_DAYS = 28;
export const transient = note => /\b(429|5\d\d)\b|time(d)? ?out|ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|socket hang up|fetch failed|aborted/i.test(String(note || ''));
export function failedCheck(s, p, today) {
  const good = ['confirmed', 'partial'].includes(s.status), age = (Date.parse(today) - Date.parse(s.checked || 0)) / 864e5;
  if (good && transient(p.note) && age <= GRACE_DAYS) return { ...s, failed: { date: today, kind: p.kind, note: p.note } };
  return { ...s, status: p.kind, note: p.note, checked: today };
}

export async function checkAll({ claims, limit = Infinity, today, log = console.log }) {
  const urls = [...new Set(claims.flatMap(c => [...c.sources.map(s => s.url), ...(c.parts || []).map(p => p.url)]))].slice(0, limit);
  const pages = await readAll(urls, log);
  for (const c of claims) {
    c.sources = c.sources.map(s => {
      const p = pages.get(s.url);
      if (!p) return s;
      if (!p.ok) return failedCheck(s, p, today);
      const a = assess(c, s, p.text, today);
      delete a.failed;
      if (p.viaNote) a.note = [p.viaNote, a.note].filter(Boolean).join(' ');
      if (s.fingerprint && s.fingerprint !== p.fingerprint) a.changed = today;
      return { ...a, fingerprint: p.fingerprint };
    });
    // parts (5.9.0): each sentence's quote must still be on its page, word for word
    if (c.parts) c.parts = c.parts.map(pt => {
      const p = pages.get(pt.url);
      if (!p) return pt;
      if (!p.ok) return failedCheck(pt, p, today);
      const ok = norm(p.text).includes(norm(pt.quote));
      const { failed, ...rest } = pt;
      return { ...rest, status: ok ? 'confirmed' : 'quote-not-found', checked: today, ...(ok ? {} : { note: 'The quote is no longer on the page.' }) };
    });
    c.status = claimStatus(c);
  }
  return { read: [...pages.values()].filter(p => p.ok).length, failed: [...pages.values()].filter(p => !p.ok).length, urls: urls.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const only = +(process.argv.find(a => a.startsWith('--only=')) || '=').split('=')[1] || Infinity;
  const today = new Date().toISOString().slice(0, 10);
  const claims = build(load(), today);
  const file = (process.argv.find(a => a.startsWith('--file=')) || '=').split('=')[1];   // only one data file's claims
  const r = await checkAll({ claims: file ? claims.filter(c => c.file === file) : claims, limit: only, today });
  save(claims);
  const n = counts(claims);
  console.log(`\n${r.urls} sources: ${r.read} read, ${r.failed} could not be read.`, n);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    `### Source check ${today}\n\n${r.urls} sources: ${r.read} read, ${r.failed} could not be read.\n\n| Status | Claims |\n|---|---|\n${Object.entries(n).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}\n`);
}
