import test from 'node:test';
import assert from 'node:assert/strict';
import { threatDocs, threatSearch } from './threat-search.mjs';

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
