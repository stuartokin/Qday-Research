// node --test scripts/  — the word-for-word check and the feed reader
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkItem, checkPoint, norm, numbersIn } from './verify.mjs';
import { parseFeed, htmlToText, pageDate, textDate, urlDate } from './text.mjs';

const doc = { id: 'd1', url: 'https://example.org/p', text: 'We estimate that RSA-2048 could be factored with fewer than 1 million noisy qubits in under a week. The authors’ earlier 2019 estimate was 20 million.' };
const docs = new Map([['d1', doc]]);
const good = { doc: 'd1', title: 'RSA-2048 in under a million qubits', summary: 'Down from 20 million in 2019.', direction: 'closer', kind: 'estimate',
  quote: 'RSA-2048 could be factored with fewer than 1 million noisy qubits in under a week.', figures: ['1 million', '20 million', '2019'], why: 'w', about: [] };

test('a faithful item passes', () => assert.deepEqual(checkItem(good, docs), { ok: true, reasons: [] }));

test('a planted wrong figure is held', () => {
  const c = checkItem({ ...good, summary: 'Down from 30 million in 2019.' }, docs);
  assert.equal(c.ok, false);
  assert.match(c.reasons.join(), /not in the source: 30/);
});

test('a quote that is not word for word is held', () => {
  const c = checkItem({ ...good, quote: 'RSA-2048 could be broken with fewer than 1 million noisy qubits in under a week.' }, docs);
  assert.match(c.reasons.join(), /quote not found/);
});

test('quote marks, dashes, spaces and case are evened out', () => {
  assert.ok(checkItem({ ...good, quote: "the authors' EARLIER  2019 estimate was 20 million" }, docs).ok);
  assert.equal(norm('a – b “c”'), 'a - b "c"');
});

test('a document the run did not fetch is held', () => assert.match(checkItem({ ...good, doc: 'd9' }, docs).reasons[0], /did not fetch/));

test('bad direction or kind is held', () => {
  assert.match(checkItem({ ...good, direction: 'sooner' }, docs).reasons.join(), /direction/);
  assert.match(checkItem({ ...good, kind: 'rumour' }, docs).reasons.join(), /kind/);
});

test('numbers: thousands separators match; part of a bigger number does not', () => {
  assert.deepEqual(numbersIn('2,048 and 1.5'), ['2048', '1.5']);
  const d = new Map([['d1', { ...doc, text: 'It needs 2,048 logical qubits, about 12345 in all.' }]]);
  assert.ok(checkItem({ ...good, quote: 'It needs 2,048 logical qubits, about 12345 in all.', title: '2048 logical qubits', summary: 's', figures: [] }, d).ok);
  assert.equal(checkItem({ ...good, quote: 'It needs 2,048 logical qubits, about 12345 in all.', title: '234 in all', summary: 's', figures: [] }, d).ok, false);
});

test('feeds: RSS and Atom', () => {
  const rss = '<rss><channel><item><title>A &amp; B</title><link>https://a.org/1</link><pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>Shor</p>]]></description></item></channel></rss>';
  assert.deepEqual(parseFeed(rss), [{ title: 'A & B', url: 'https://a.org/1', date: '2026-11-30', summary: 'Shor' }]);
  const atom = '<feed><entry><title>T</title><link rel="alternate" href="https://b.org/2"/><published>2026-12-01T00:00:00Z</published><summary>S</summary></entry></feed>';
  assert.deepEqual(parseFeed(atom), [{ title: 'T', url: 'https://b.org/2', date: '2026-12-01', summary: 'S' }]);
  assert.equal(htmlToText('<p>a<script>x</script> b&nbsp;&#8217;c</p>'), 'a b ’c');
});

test('a Trends data point: number in the quote, year in the quote or the document\'s year', () => {
  const it = (p, quote = good.quote) => checkPoint({ quote, point: p });
  assert.deepEqual(it({ series: 'none', target: 'other', year: '', qubits: '' }), { point: null });
  assert.equal(checkPoint({ quote: good.quote, point: { series: 'qubits-required', target: 'rsa-2048', year: '2025', qubits: '1 million' } }, '2025-05-21').point.qubits, 1e6);
  assert.match(it({ series: 'qubits-required', target: 'rsa-2048', year: '2025', qubits: '1 million' }).reason, /2025 not in the quote/);
  assert.match(it({ series: 'qubits-required', target: 'other', year: '2025', qubits: '1 million' }).reason, /not for RSA/);
  assert.match(it({ series: 'qubits-built', target: 'other', year: 'soon', qubits: '1,121' }).reason, /not a year/);
  assert.equal(it({ series: 'qubits-built', target: 'other', year: '2023', qubits: '1,121' }, 'Condor, shown in 2023, has 1,121 qubits.').point.qubits, 1121);
  assert.match(it({ series: 'qubits-built', target: 'other', year: '2023', qubits: '1 billion' }, 'In 2023 it had 1 million qubits.').reason, /billion/);
});

test('a page\'s own date: meta tags, structured data, arXiv and ePrint text', () => {
  assert.equal(pageDate('<meta property="article:published_time" content="2026-09-10T08:00:00Z">'), '2026-09-10');
  assert.equal(pageDate('<script type="application/ld+json">{"datePublished": "2026-10-02"}</script>'), '2026-10-02');
  assert.equal(pageDate('<time class="published" datetime="2026-11-05">5 Nov</time>'), '2026-11-05');
  assert.equal(pageDate('<p>nothing</p>'), null);
  assert.equal(textDate('Title [Submitted on 12 Aug 2026 (v1)]'), '2026-08-12');
  assert.equal(textDate('Last updated: 2026-11-17'), '2026-11-17');
});

test('a data point written in words, and the kind of qubit', () => {
  const q = 'Breaking RSA-2048 would take one million noisy qubits; a cat qubit design needs 22,593 cat qubits.';
  assert.equal(checkPoint({ quote: q, point: { series: 'qubits-required', target: 'rsa-2048', year: '2026', qubits: 'one million' } }, '2026-10-01').point.qubits, 1e6);
  assert.match(checkPoint({ quote: q, point: { series: 'qubits-required', target: 'rsa-2048', year: '2026', qubits: 'two million' } }, '2026-10-01').reason, /two million/);
  assert.equal(checkPoint({ quote: q, point: { series: 'qubits-required', target: 'rsa-2048', year: '2026', qubits: '22,593' } }, '2026-10-01').point.kind, 'cat');
  assert.match(checkPoint({ quote: q, point: { series: 'qubits-built', target: 'other', year: '2026', qubits: 'million' } }, '2026-10-01').reason, /not a number/);
});

test('a date in the web address: a day, or a month marked approximate', () => {
  assert.deepEqual(urlDate('https://www.ncsc.gov.uk/sites/default/files/2026-08/Timelines.pdf'), { date: '2026-08-01', approx: 'month' });
  assert.deepEqual(urlDate('https://example.org/news/2026/09/14/story'), { date: '2026-09-14' });
  assert.equal(urlDate('https://eprint.iacr.org/2026/1'), null);
});
