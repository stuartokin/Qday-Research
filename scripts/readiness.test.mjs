import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSentence, due, readinessPass, STAGES } from './readiness.mjs';

const e = { key: 'vendor:Cloudflare', kind: 'vendor', name: 'Cloudflare', now: 'old text', own: [] };
const page = { ok: true, title: 'PQ', text: 'Today over 50% of human traffic to Cloudflare uses post-quantum key agreement. More text.' };
const good = { text: 'Over 50% of human traffic to Cloudflare uses post-quantum key agreement.', url: 'https://blog.cloudflare.com/pq', title: 'PQ', quote: 'over 50% of human traffic to Cloudflare uses post-quantum key agreement' };

test('a sentence passes only from its own or an official site, with the quote on the page and its figures in the quote', () => {
  assert.equal(checkSentence(e, good, page, []), null);
  assert.match(checkSentence(e, { ...good, url: 'https://news.example.com/x' }, page, []), /neither its own site nor an official one/);
  assert.equal(checkSentence(e, { ...good, url: 'https://www.nist.gov/x' }, page, ['(^|\\.)gov$']), null);
  assert.match(checkSentence(e, { ...good, quote: 'not on the page' }, page, []), /word for word/);
  assert.match(checkSentence(e, { ...good, text: 'Over 60% of human traffic uses it.' }, page, []), /figures not in the quote: 60/);
  assert.match(checkSentence(e, good, { ok: false, kind: 'blocked' }, []), /could not be read \(blocked\)/);
  assert.match(checkSentence(e, { ...good, url: 'http://blog.cloudflare.com/pq' }, page, []), /https/);
});

test('never-done entities first, then the oldest; none redone within the month', () => {
  const ents = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
  const store = { entities: [{ key: 'a', tried: '2026-11-01' }, { key: 'b', tried: '2026-12-01' }] };
  assert.deepEqual(due(ents, store, '2026-12-03', 28).map(x => x.key), ['c', 'a']);
});

const run = async ({ second, was, answer }) => {
  const store = { entities: was ? [was] : [] };
  const asked = [];
  const res = await readinessPass({ ents: [e], store, today: '2026-12-03', cfg: {}, official: [], prompts: {}, log: () => {},
    read: async () => page,
    search: async () => ({ model: 'test-claude', json: answer || { products: [], progress: [good, { ...good, text: 'It uses 90% PQC.' }], stage: 'in use', stageWhy: 'Shipping.' } }),
    ask: async (p, a) => { asked.push(a.job); return { model: 'test-gpt', json: { stage: second, reason: 'r' } }; } });
  return { res, store, asked, entry: store.entities[0] };
};

test('checked sentences are kept, the rest held with the reason; a new stage both AIs agree on is set', async () => {
  const { res, entry, asked } = await run({ second: 'in use' });
  assert.equal(entry.progress.length, 1);
  assert.equal(res.held.length, 1);
  assert.match(res.held[0].reason, /figures not in the quote: 90/);
  assert.equal(entry.stage, 'in use');
  assert.equal(entry.underReview, null);
  assert.deepEqual(asked, ['readiness second opinion']);
  assert.ok(STAGES.includes(entry.stage));
});

test('a new stage the second AI disputes is under review and the earlier one stands', async () => {
  const was = { key: e.key, kind: 'vendor', name: 'Cloudflare', date: '2026-10-01', tried: '2026-10-01', stage: 'being tested', products: [], progress: [good] };
  const { entry } = await run({ second: 'plan published', was });
  assert.equal(entry.stage, 'being tested');
  assert.match(entry.underReview, /test-claude says in use; test-gpt says plan published/);
});

test('when no sentence passes, the earlier entry is kept untouched', async () => {
  const was = { key: e.key, kind: 'vendor', name: 'Cloudflare', date: '2026-10-01', tried: '2026-10-01', stage: 'in use', products: [], progress: [good] };
  const { entry } = await run({ second: 'in use', was, answer: { products: [], progress: [{ ...good, quote: 'nope' }], stage: 'no public plan', stageWhy: '' } });
  assert.equal(entry.date, '2026-10-01');
  assert.equal(entry.stage, 'in use');
  assert.equal(entry.tried, '2026-12-03');
});

test('a sentence held only for an inexact quote gets a second look for the exact words on the page', async () => {
  const store = { entities: [] };
  const res = await readinessPass({ ents: [e], store, today: '2026-12-03', cfg: {}, official: [], prompts: {}, log: () => {},
    read: async () => page,
    search: async () => ({ model: 'test-claude', json: { products: [], progress: [{ ...good, quote: 'paraphrased words' }], stage: 'in use', stageWhy: 'x' } }),
    ask: async () => ({ model: 'test-gpt', json: { stage: 'in use', reason: 'r' } }),
    askQuote: async () => ({ model: 'test-claude', json: { quote: 'over 50% of human traffic to Cloudflare uses post-quantum key agreement' } }) });
  assert.equal(res.held.length, 0);
  assert.equal(store.entities[0].progress[0].quote, 'over 50% of human traffic to Cloudflare uses post-quantum key agreement');
});
