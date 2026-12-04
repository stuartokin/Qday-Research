import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combine, todo, rescorePass, evidence } from './rescore.mjs';

const MAX = [30, 20, 20, 15, 15];
test('two close scores are averaged; far apart keeps the old score for that part', () => {
  const c = combine([10, 10, 10, 5, 5], [20, 12, 2, 6, 14], [22, 13, 12, 7, 15], MAX);
  assert.deepEqual(c.s, [21, 13, 10, 7, 15]); assert.deepEqual(c.off, [2]);
  assert.equal(combine([1, 1, 1, 1, 1], [1, 2], [1, 2, 3, 4, 5], MAX), null);
  assert.deepEqual(combine([0, 0, 0, 0, 0], [99, -4, 0, 0, 0], [30, 0, 0, 0, 0], MAX).s, [30, 0, 0, 0, 0]);
});
test('only vendors with checked sentences are done, and again only after new evidence', () => {
  const store = { entities: [{ key: 'vendor:A', date: '2026-12-03', products: [{}] }, { key: 'vendor:B', date: '2026-12-03', products: [] }, { key: 'vendor:C', date: '2026-12-01', progress: [{}] }] };
  const V = [{ n: 'A' }, { n: 'B' }, { n: 'C', scored: '2026-12-02' }];
  assert.deepEqual(todo(V, store).map(v => v.n), ['A']);
  assert.deepEqual(todo(V, store, true).map(v => v.n), ['A', 'C']);
});
test('a pass asks both AIs with the same evidence and records the score age', async () => {
  const store = { entities: [{ key: 'vendor:A', date: '2026-12-03', stage: 'in use', products: [{ text: 't', url: 'https://a.com', quote: 'q' }] }] };
  const V = [{ n: 'A', s: [10, 10, 10, 5, 5], prod: 'p', crypto: 'c' }], seen = [];
  const ask = async (p, req) => { seen.push([p, req.user]); return { model: p + '-m', json: { scores: p === 'claude' ? [20, 10, 10, 5, 5] : [22, 10, 10, 5, 5], why: ['a', 'b', 'c', 'd', 'e'] } }; };
  const r = await rescorePass({ vendors: V, store, verdicts: {}, max: MAX, ask, prompt: 'x', today: '2026-12-04' });
  assert.deepEqual(r.done, ['A']); assert.deepEqual(V[0].s, [21, 10, 10, 5, 5]); assert.equal(V[0].scored, '2026-12-04');
  assert.equal(seen.length, 2); assert.equal(seen[0][1], seen[1][1]); assert.match(seen[0][1], /Quote: "q"/);
  assert.match(evidence(V[0], store.entities[0], null), /Stage \(agreed by two AIs\): in use/);
});
