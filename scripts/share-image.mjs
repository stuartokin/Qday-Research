// The weekly share image (no AI, no cost): a 1200×627 picture of this week's Q-Day estimate and headroom, for
// LinkedIn and other link previews (the page's og:image). Written as data/share.svg and data/share.png.
// Words in data/text.json (share*); figures from data/clock.json and data/ncsc-deadline.json.
//
//   node scripts/share-image.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Clock dates to the quarter (5.8.0), as the page shows them
export const ym = s => { const [y, m] = String(s).split('-'); return m ? `Q${Math.floor((+m - 1) / 3) + 1} ${y}` : String(s); };
export const day = s => { const d = new Date(s); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fill = (t, o) => String(t).replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));

// The picture (pure; tested)
export function shareSvg({ clock, ncsc, T, today }) {
  const P = clock.positions, now = P[P.length - 1], first = P[0];
  const toMonths = s => { const [y, m] = s.split('-').map(Number); return y * 12 + m; };
  const mv = toMonths(now.likely) - toMonths(first.likely);
  const nd = new Date(ncsc), [ly, lm] = now.likely.split('-').map(Number);
  const head = (Date.UTC(ly, lm - 1, 1) - nd) / 864e5 / 365.25;
  const moved = mv === 0 ? T.shareSame : fill(T[mv < 0 ? 'shareEarlier' : 'shareLater'], { n: Math.abs(mv) }).replace(/^1 months/, '1 month');
  const hTxt = fill(T[head >= 0 ? 'shareHeadPlus' : 'shareHeadMinus'], { n: Math.abs(head).toFixed(1) });
  const W = 1200, H = 627, teal = '#46d4c4', amber = '#ff9e3d', red = '#ff5a5f', ink = '#e8f1ef', mute = '#8fa7a3';
  // the bar: today to the latest estimate, with the deadline and the estimate range
  const y0 = new Date(today).getUTCFullYear(), y1 = +now.latest.slice(0, 4) + 1, bx = 80, bw = W - 160, by = 430;
  const X = y => bx + (y - y0) / (y1 - y0) * bw, yr = s => { const [y, m] = s.split('-').map(Number); return y + (m - 1) / 12; };
  const nX = X(nd.getUTCFullYear() + nd.getUTCMonth() / 12);
  const ticks = []; for (let y = y0; y <= y1; y += 2) ticks.push(`<text x="${X(y)}" y="${by + 44}" fill="${mute}" font-size="18" text-anchor="middle">${y}</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="DejaVu Sans, Liberation Sans, sans-serif">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1316"/><stop offset="1" stop-color="#101d21"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/><rect x="0" y="0" width="${W}" height="6" fill="${teal}"/>
<text x="80" y="82" fill="${teal}" font-size="22" font-family="DejaVu Sans Mono, monospace" letter-spacing="3">${esc(fill(T.shareKicker, { d: day(today) }))}</text>
<text x="80" y="168" fill="${amber}" font-size="64" font-weight="bold">${esc(fill(T.shareQday, { q: ym(now.likely) }))}</text>
<text x="80" y="218" fill="${ink}" font-size="26">${esc(fill(T.shareRange, { a: ym(now.earliest), b: ym(now.latest), m: moved, first: day(first.date) }))}</text>
<text x="80" y="300" fill="${head >= 0 ? teal : red}" font-size="34" font-weight="bold">${esc(fill(T.shareHead, { n: nd.getUTCFullYear(), h: hTxt }))}</text>
<text x="80" y="334" fill="${mute}" font-size="20">${esc(fill(T[head - 10 < 0 ? 'shareMoscaLate' : 'shareMoscaOk'], { n: Math.abs(head - 10).toFixed(1) }))}</text>
<line x1="${bx}" x2="${bx + bw}" y1="${by}" y2="${by}" stroke="#2a3b3f" stroke-width="4"/>
<rect x="${X(yr(now.earliest))}" y="${by - 16}" width="${X(yr(now.latest)) - X(yr(now.earliest))}" height="32" rx="8" fill="${amber}" opacity=".22"/>
<line x1="${nX}" x2="${nX}" y1="${by - 46}" y2="${by + 18}" stroke="${teal}" stroke-width="4"/>
<text x="${nX - 8}" y="${by - 54}" fill="${teal}" font-size="20" text-anchor="end">NCSC</text>
<circle cx="${X(yr(now.likely))}" cy="${by}" r="13" fill="${amber}"/>
<text x="${X(yr(now.likely)) + 8}" y="${by - 54}" fill="${amber}" font-size="20">Q-Day</text>
<line x1="${bx}" x2="${bx}" y1="${by - 14}" y2="${by + 14}" stroke="${ink}" stroke-width="3"/>
<text x="${bx}" y="${by - 26}" fill="${ink}" font-size="20">${esc(T.shareToday)}</text>
${ticks.join('')}
<text x="80" y="526" fill="${mute}" font-size="19">${esc(T.shareFoot)}</text>
<text x="80" y="560" fill="${ink}" font-size="19">${esc(T.shareBy)}</text>
<text x="80" y="596" fill="${mute}" font-size="16">${esc(T.shareDisc)}</text>
<text x="${W - 80}" y="560" fill="${teal}" font-size="22" text-anchor="end" font-weight="bold">${esc(T.shareUrl)}</text>
</svg>`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const T = J('data/text.json').strings || J('data/text.json');
  const svg = shareSvg({ clock: J('data/clock.json'), ncsc: J('data/ncsc-deadline.json'), T, today: new Date().toISOString().slice(0, 10) });
  fs.writeFileSync(path.join(ROOT, 'data', 'share.svg'), svg);
  const { Resvg } = await import('@resvg/resvg-js');
  const fonts = ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'].filter(f => fs.existsSync(f));
  const png = new Resvg(svg, { font: { fontFiles: fonts, loadSystemFonts: !fonts.length, defaultFontFamily: 'DejaVu Sans' }, fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  fs.writeFileSync(path.join(ROOT, 'data', 'share.png'), png);
  console.log(`Share image written: data/share.png (${png.length} bytes)`);
}
