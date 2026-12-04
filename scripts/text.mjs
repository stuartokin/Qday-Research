// Fetching and reading: pages to plain text, RSS/Atom feeds to items, text fingerprints. No AI.
import crypto from 'node:crypto';

const UA = 'QDayResearch-weekly/1.0 (+https://horizonqltd.com/Qday-Research/)';

export async function fetchText(url, { timeoutMs = 30000, maxBytes = 3_000_000 } = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.5' }, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const type = r.headers.get('content-type') || '';
  if (/pdf|octet-stream|image|video|audio/.test(type)) throw new Error(`not text (${type})`);
  const buf = Buffer.from(await r.arrayBuffer());
  return { body: buf.subarray(0, maxBytes).toString('utf8'), type, finalUrl: r.url || url };
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', times: '×', minus: '−', middot: '·' };
export const decode = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENT[e.toLowerCase()] ?? m));

export function htmlToText(html) {
  let h = String(html).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  h = h.replace(/<(script|style|noscript|svg|nav|header|footer|form|iframe)\b[\s\S]*?<\/\1>/gi, ' ');
  h = h.replace(/<!--[\s\S]*?-->/g, ' ');
  h = h.replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr|\/section|\/article)\b[^>]*>/gi, '\n');
  h = h.replace(/<[^>]+>/g, ' ');
  return decode(h).replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

export const titleOf = html => { const m = String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i); return m ? htmlToText(m[1]).slice(0, 200) : ''; };

// A date the page states about itself (meta tags), as YYYY-MM-DD, or null
export function pageDate(html) {
  const m = String(html).match(/<meta[^>]+(?:property|name|itemprop)=["'](?:article:published_time|citation_publication_date|citation_date|dc\.date|date|datePublished|og:published_time)["'][^>]*content=["']([^"']+)["']/i)
    || String(html).match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:article:published_time|citation_publication_date|dc\.date)["']/i);
  if (m) return isoDay(m[1]);
  // Structured data ("datePublished": "…"), then a <time datetime> marked as the publication date
  const j = String(html).match(/"datePublished"\s*:\s*"([^"]+)"/i);
  if (j) return isoDay(j[1]);
  const t = String(html).match(/<time[^>]+(?:itemprop=["']datePublished["']|class=["'][^"']*(?:published|pubdate|post-date)[^"']*["'])[^>]*datetime=["']([^"']+)["']/i)
    || String(html).match(/<time[^>]+datetime=["']([^"']+)["'][^>]*(?:itemprop=["']datePublished["']|class=["'][^"']*(?:published|pubdate|post-date)[^"']*["'])/i);
  return t ? isoDay(t[1]) : null;
}

// A date in the web address (/2026/08/12/, /2026-08/): a day where it gives one, else the month (approx)
export function urlDate(url) {
  const m = String(url).match(/\/((?:19|20)\d{2})[-\/](0[1-9]|1[0-2])(?:[-\/](0[1-9]|[12]\d|3[01]))?(?=[\/._-]|$)/);
  if (!m) return null;
  return m[3] ? { date: `${m[1]}-${m[2]}-${m[3]}` } : { date: `${m[1]}-${m[2]}-01`, approx: 'month' };
}

// A date the text of a paper page states: arXiv's "[Submitted on 12 Aug 2026]", IACR ePrint's "Last updated: 2026-11-17"
export function textDate(text) {
  const a = String(text).match(/Submitted on (\d{1,2} [A-Z][a-z]{2} \d{4})/);
  if (a) return isoDay(a[1] + ' UTC');
  const e = String(text).match(/(?:Last updated|Date published|Published|Received)\s*:?\s*(\d{4}-\d{2}-\d{2})/i);
  return e ? e[1] : null;
}

export function isoDay(s) {
  if (!s) return null;
  const t = String(s).trim().replace(/\//g, '-');
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const d = new Date(t);
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
}

// RSS 2.0 or Atom → [{ title, url, date, summary }]
export function parseFeed(xml) {
  const items = [];
  const blocks = String(xml).match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  for (const b of blocks) {
    const tag = n => { const m = b.match(new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)<\\/${n}>`, 'i')); return m ? htmlToText(m[1]) : ''; };
    let url = tag('link');
    if (!/^https?:/.test(url)) {
      const alt = b.match(/<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i) || b.match(/<link\b[^>]*href=["']([^"']+)["']/i);
      url = alt ? decode(alt[1]) : '';
    }
    if (!url) { const g = tag('guid'); if (/^https?:/.test(g)) url = g; }
    const date = isoDay(tag('pubDate') || tag('published') || tag('dc:date') || tag('updated'));
    const title = tag('title').replace(/\s+/g, ' ');
    if (url && title) items.push({ title, url: url.trim(), date, summary: (tag('description') || tag('summary') || tag('content')).slice(0, 1500) });
  }
  return items;
}

export const fingerprint = text => crypto.createHash('sha256').update(String(text).replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 16);

// ---- reading any source: HTML or PDF, with failures sorted into kinds (for the source checker) -------------
export async function pdfToText(buf) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: false, verbosity: 0 }).promise;
  const pages = [];
  for (let i = 1; i <= Math.min(doc.numPages, 400); i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    pages.push(c.items.map(t => t.str + (t.hasEOL ? '\n' : ' ')).join(''));
  }
  // join words split by a line-end hyphen ("crypto-\ngraphy")
  return pages.join('\n').replace(/(\w)-\n(\w)/g, '$1$2').replace(/[ \t]+/g, ' ');
}

export class SourceError extends Error { constructor(kind, msg) { super(msg); this.kind = kind; } }

// → { text, kind: 'html' | 'pdf', title } or throws SourceError('blocked' | 'link-broken' | 'not-text')
export async function readSource(url, { timeoutMs = 45000 } = {}) {
  let r;
  try {
    r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.5', 'Accept-Language': 'en-GB,en;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) { throw new SourceError('link-broken', `could not connect (${e.cause?.code || e.message})`); }
  if ([401, 403, 429, 451, 503].includes(r.status)) throw new SourceError('blocked', `the site answered ${r.status}`);
  if (r.status === 404 || r.status === 410) throw new SourceError('link-broken', `the site answered ${r.status} (not found)`);
  if (!r.ok) throw new SourceError('link-broken', `the site answered ${r.status}`);
  const type = r.headers.get('content-type') || '';
  const buf = Buffer.from(await r.arrayBuffer());
  if (/pdf/i.test(type) || buf.subarray(0, 5).toString() === '%PDF-') {
    try { const u = urlDate(r.url || url); return { text: await pdfToText(buf), kind: 'pdf', title: null, date: u?.date || null, dateApprox: u?.approx || null }; }
    catch (e) { throw new SourceError('not-text', `PDF could not be read (${e.message})`); }
  }
  if (/json/i.test(type)) {
    const flat = []; (function walk(v) { if (typeof v === 'string') flat.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(JSON.parse(buf.toString('utf8')));
    return { text: flat.join('\n'), kind: 'json', title: null };
  }
  if (!/html|xml|text\/plain/i.test(type)) throw new SourceError('not-text', `not a page (${type})`);
  const body = buf.toString('utf8');
  const text = htmlToText(body);
  // Pages that are only a bot check or a script shell
  if (text.length < 200 || /verify you are human|enable javascript (and cookies )?to continue|attention required|access denied|checking your browser/i.test(text.slice(0, 2000)))
    throw new SourceError('blocked', 'the site showed a robot check or an empty page');
  const own = pageDate(body) || textDate(text), u = own ? null : urlDate(r.url || url);
  return { text, kind: 'html', title: titleOf(body), date: own || u?.date || null, dateApprox: own ? null : u?.approx || null };
}
