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
  return m ? isoDay(m[1]) : null;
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
