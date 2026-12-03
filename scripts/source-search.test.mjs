// node --test scripts/  — the source search: which claims, how answers are taken, and removal (stand-in AI and reader)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { needsSearch, takeAnswer, settle, searchAll } from './source-search.mjs';
import { claimStatus } from './claims.mjs';

const today = '2026-12-04';
const PAGE = 'NIST published FIPS 203, FIPS 204 and FIPS 205 on 13 August 2024. They are the first post-quantum standards.';
const reader = pages => async url => (pages[url] ? { ok: true, text: pages[url], kind: 'html', fingerprint: 'f' + url.length } : { ok: false, kind: 'blocked', note: 'the site answered 403' });
const claim = (o = {}) => ({ id: 'model.json:x', file: 'model.json', path: 'x', label: 'L', kind: 'fact', text: 'NIST published FIPS 203 on 13 August 2024.', figures: ['203', '13', '2024'], sources: [], status: 'no-source', ...o });

test('which claims are searched for', () => {
  assert.equal(needsSearch(claim(), today), true);
  assert.equal(needsSearch(claim({ status: 'confirmed' }), today), false);
  assert.equal(needsSearch(claim({ status: 'partial' }), today), false);
  assert.equal(needsSearch(claim({ kind: 'assessment', status: 'assessment' }), today), false);
  assert.equal(needsSearch(claim({ status: 'unchecked' }), today), false, 'sources are checked first');
  assert.equal(needsSearch(claim({ status: 'withdrawn', sourceSearch: { date: '2026-11-30' } }), today, 28), false);
  assert.equal(needsSearch(claim({ status: 'withdrawn', sourceSearch: { date: '2026-10-01' } }), today, 28), true, 'searched again later');
});

test('a quote found in the page word for word confirms the claim; official sources come first', async () => {
  const c = claim();
  await takeAnswer(c, { about: 'world', pages: [
    { url: 'https://press.example/a', title: 'P', kind: 'press', quote: 'NIST published FIPS 203', supports: 'yes' },
    { url: 'https://csrc.nist.gov/fips203', title: 'FIPS 203', kind: 'official', quote: 'NIST published FIPS 203, FIPS 204 and FIPS 205 on 13 August 2024.', supports: 'yes' }] },
  { model: 'm', today, read: reader({ 'https://csrc.nist.gov/fips203': PAGE, 'https://press.example/a': PAGE }) });
  settle(c);
  assert.equal(c.status, 'confirmed');
  assert.equal(c.sources[0].sourceKind, 'official');
  assert.equal(c.sources[0].foundBy, 'm');
});

test('words not in the page, pages that cannot be read and this site itself are not accepted; the claim is withdrawn', async () => {
  const c = claim();
  await takeAnswer(c, { about: 'world', pages: [
    { url: 'https://csrc.nist.gov/fips203', title: 'x', kind: 'official', quote: 'NIST published FIPS 203 in 2023.', supports: 'yes' },
    { url: 'https://blocked.example/b', title: 'x', kind: 'official', quote: 'NIST published FIPS 203', supports: 'yes' },
    { url: 'https://horizonqltd.com/Qday-Research/', title: 'x', kind: 'other', quote: 'NIST published FIPS 203', supports: 'yes' }] },
  { model: 'm', today, read: reader({ 'https://csrc.nist.gov/fips203': 'Nothing relevant here at all, only about something else entirely.' }) });
  assert.equal(c.sources.length, 1, 'the readable page waits for the quote finder');
  c.sources[0].searched = today;                 // the quote finder looked and found nothing
  settle(c);
  assert.equal(c.sources.length, 0);
  assert.equal(c.status, 'withdrawn');
  assert.deepEqual(c.sourceSearch.tried.map(t => t.result), ['no supporting words found', 'blocked']);
});

test('a partly supporting quote is partial, not confirmed; only page text can describe the site', async () => {
  const c = claim();
  await takeAnswer(c, { about: 'world', pages: [{ url: 'https://csrc.nist.gov/fips203', title: 'x', kind: 'official', quote: 'They are the first post-quantum standards.', supports: 'partly' }] },
    { model: 'm', today, read: reader({ 'https://csrc.nist.gov/fips203': PAGE }) });
  settle(c);
  assert.equal(c.status, 'partial');
  const d = claim({ about: 'x' }); await takeAnswer(d, { about: 'this-site', pages: [] }, { model: 'm', today }); settle(d);
  assert.equal(d.status, 'withdrawn', 'data cannot be "this site"');
  const t = claim({ file: 'text.json' }); await takeAnswer(t, { about: 'this-site', pages: [] }, { model: 'm', today }); settle(t);
  assert.equal(t.status, 'site');
});

test('searchAll asks in batches and leaves claims for next time when the budget runs out', async () => {
  const claims = [claim({ id: 'a' }), claim({ id: 'b' }), claim({ id: 'c' })];
  let calls = 0;
  const search = async ({ user }) => { calls++; return { model: 'm', searches: 1, json: { claims: [...user.matchAll(/key="(c\d)"/g)].map(m => ({ claim: m[1], about: 'world', pages: [] })) } }; };
  const r = await searchAll({ claims, search, ask: null, prompts: {}, today, cfg: { search: { batch: 2, retryDays: 28 } }, read: reader({}), log: () => {} });
  assert.equal(calls, 2);
  assert.equal(r.asked, 3);
  assert.ok(claims.every(c => c.status === 'withdrawn'));
});

test('the page hides withdrawn claims: blank fields, drop list items, cut words (next/withdraw.js)', () => {
  const ctx = {}; vm.runInNewContext(fs.readFileSync(new URL('../next/withdraw.js', import.meta.url), 'utf8'), ctx);
  const data = {
    'vendors.json': [{ n: 'A', prod: 'p', crypto: 'c' }],
    'collapse.json': { required: [{ x: 1 }, { x: 2 }, { x: 3 }] },
    'ransom-volume.json': { 2019: 250, 2020: 1300 },
    'model.json': { components: [{ metric: 'm', detail: 'd', name: 'n' }] },
    'text.json': { panes: { k: { html: '<p>Keep this</p><p>Cut this 2030</p>' } }, strings: { s: 'x' } },
  };
  const W = c => ({ status: 'withdrawn', ...c });
  const gone = ctx.applyWithdrawn({ claims: [
    W({ id: 1, file: 'vendors.json', path: '[0].prod', remove: { blank: ['prod'] } }),
    W({ id: 2, file: 'collapse.json', path: 'required[0]', remove: { drop: true } }),
    W({ id: 3, file: 'collapse.json', path: 'required[2]', remove: { drop: true } }),
    W({ id: 4, file: 'ransom-volume.json', path: '2019', remove: { drop: true } }),
    W({ id: 5, file: 'model.json', path: 'components[0].detail', remove: { blank: ['metric', 'detail'] } }),
    W({ id: 6, file: 'text.json', path: 'panes.k[1]', remove: { cut: '<p>Cut this 2030' } }),
    W({ id: 7, file: 'text.json', path: 'strings.s', remove: { blank: true } }),
    { id: 8, status: 'confirmed', file: 'vendors.json', path: '[0].crypto', remove: { blank: ['crypto'] } },
  ] }, data);
  assert.equal(gone.length, 7);
  assert.equal(data['vendors.json'][0].prod, '');
  assert.equal(data['vendors.json'][0].crypto, 'c');
  assert.deepEqual(data['collapse.json'].required.map(p => p.x), [2]);
  assert.deepEqual(Object.keys(data['ransom-volume.json']), ['2020']);
  assert.equal(data['model.json'].components[0].metric + data['model.json'].components[0].detail, '');
  assert.equal(data['text.json'].panes.k.html, '<p>Keep this</p></p>');
  assert.equal(data['text.json'].strings.s, '');
});

test('claimStatus: a found source brings a withdrawn claim back', () => {
  const c = claim({ sourceSearch: { date: '2026-10-01' }, sources: [{ url: 'u', status: 'quote-missing' }] });
  assert.equal(claimStatus(c), 'withdrawn');
  c.sources[0].status = 'confirmed';
  assert.equal(claimStatus(c), 'confirmed');
});

test('an AI\'s "partly" stays partial when the free check runs again next week', async () => {
  const { assess } = await import('./sources-check.mjs');
  const c = claim();
  const s = assess(c, { url: 'u', quote: 'NIST published FIPS 203, FIPS 204 and FIPS 205 on 13 August 2024.', quoteBy: 'm', supports: 'partly' }, PAGE, today);
  assert.equal(s.status, 'partial');
  assert.match(s.note, /only part/);
  const again = assess(c, s, PAGE, '2026-12-14');
  assert.equal(again.status, 'partial', 'still partial a week later');
});

test('a claim the AI gave no answer about is not removed; it waits for the next search', async () => {
  const claims = [claim({ id: 'a' }), claim({ id: 'b' })];
  const search = async () => ({ model: 'm', searches: 1, json: { claims: [{ claim: 'C1', about: 'world', pages: [] }] } });
  const r = await searchAll({ claims, search, ask: null, prompts: {}, today, cfg: { search: { batch: 2, retryDays: 28 } }, read: reader({}), log: () => {} });
  assert.equal(claims[0].status, 'withdrawn', 'answered "nothing found"');
  assert.equal(claims[1].status, 'no-source', 'no answer: left as it was');
  assert.equal(claims[1].sourceSearch, undefined);
  assert.equal(r.waiting, 1);
});

test('a claim with no page found is searched again when the search prompt changes, not otherwise', () => {
  const c = { kind: 'fact', status: 'withdrawn', sourceSearch: { date: '2026-12-01', tried: [], prompt: 'aaa' } };
  assert.equal(needsSearch(c, '2026-12-03', 28, 'aaa'), false);
  assert.equal(needsSearch(c, '2026-12-03', 28, 'bbb'), true);
  const tried = { ...c, sourceSearch: { ...c.sourceSearch, tried: [{ url: 'https://x', result: 'blocked' }] } };
  assert.equal(needsSearch(tried, '2026-12-03', 28, 'bbb'), false);
});
