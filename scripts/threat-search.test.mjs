import test from 'node:test';
import assert from 'node:assert/strict';
import { threatDocs, threatSearch, deepSearch } from './threat-search.mjs';

const text = 'x'.repeat(400);
const read = async u => (/blocked/.test(u) ? { ok: false, kind: 'blocked' } : { ok: true, title: 'T', text });
const page = (o = {}) => ({ url: 'https://eprint.iacr.org/2026/1', title: 'Paper', kind: 'paper', date: '2026-12-01', what: 'w', ...o });

test('threat pages: official first, inside the dates, not seen before, not this site, readable', async () => {
  const answer = { pages: [
    page({ url: 'https://news.example.com/a', kind: 'press' }),
    page({ url: 'https://www.ncsc.gov.uk/x', kind: 'official' }),
    page({ url: 'https://old.example.org/o', date: '2026-10-01' }),
    page({ url: 'https://seen.example.org/s' }),
    page({ url: 'https://horizonqltd.com/x' }),
    page({ url: 'https://blocked.example.org/b' }),
    page({ url: 'http://insecure.example.org/i' }),
    page({ url: 'https://future.example.org/f', date: '2026-12-09' }),
  ] };
  const d = await threatDocs({ answer, since: '2026-11-25', today: '2026-12-03', seen: ['https://seen.example.org/s'], read });
  assert.deepEqual(d.map(x => x.url), ['https://www.ncsc.gov.uk/x', 'https://news.example.com/a']);
  assert.equal(d[0].from, 'threat search (official)');
  assert.equal(d[0].date, '2026-12-01');
});

test('a failed search adds nothing and says why', async () => {
  const notes = [];
  const d = await threatSearch({ search: async () => ({ error: 'no key' }), prompt: '', since: '2026-11-25', today: '2026-12-03', log: m => notes.push(m) });
  assert.deepEqual(d, []);
  assert.match(notes[0], /no key/);
});

test('deep search: one search per topic, dated pages since the date given, no page twice', async () => {
  const jobs = [];
  const search = async req => { jobs.push(req.job); return { json: { pages: [page({ url: 'https://eprint.iacr.org/2026/9', date: '2026-08-01' }), page({ url: 'https://x.example.org/' + jobs.length, date: '2026-07-01' })] }, searches: 2 }; };
  const d = await deepSearch({ search, prompt: 'p', topics: [{ section: 'trends', find: 'a' }, { section: 'plan', find: 'b' }], since: '2026-07-16', today: '2026-12-04', seen: [], have: [], read });
  assert.deepEqual(jobs, ['deep search (trends)', 'deep search (plan)']);
  assert.deepEqual(d.map(x => x.url), ['https://eprint.iacr.org/2026/9']);
  assert.equal(d[0].date, '2026-08-01'); assert.match(d[0].from, /deep search, trends/);
});

test('deep search dates a page by what the page says, and drops pages with no date', async () => {
  const read2 = async u => ({ ok: true, title: 'T', text, date: /dated/.test(u) ? '2026-09-10' : /old/.test(u) ? '2025-01-01' : null });
  const answer = { pages: [page({ url: 'https://a.example.org/dated', date: '' }), page({ url: 'https://a.example.org/old', date: '2026-09-01' }),
    page({ url: 'https://a.example.org/none', date: '' }), page({ url: 'https://a.example.org/ai-only', date: '2026-08-02' })] };
  const d = await threatDocs({ answer, since: '2026-07-16', today: '2026-12-04', read: read2, pageDates: true });
  assert.deepEqual(d.map(x => [x.url.split('/').pop(), x.date]), [['dated', '2026-09-10'], ['ai-only', '2026-08-02']]);
});

test('deep search: a page dated only by its month counts if the month is inside the dates', async () => {
  const read3 = async () => ({ ok: true, title: 'T', text, date: '2026-07-01', dateApprox: 'month' });
  const d = await threatDocs({ answer: { pages: [page({ url: 'https://www.ncsc.gov.uk/files/2026-07/a.pdf', date: '' })] }, since: '2026-07-16', today: '2026-12-04', read: read3, pageDates: true });
  assert.equal(d.length, 1); assert.equal(d[0].dateApprox, 'month');
});
