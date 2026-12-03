import test from 'node:test';
import assert from 'node:assert/strict';
import { evidenceFor, checkTab, takeawayPass } from './takeaways.mjs';

const claim = (o = {}) => ({ id: 'gantt.json:[0].marks[0]', file: 'gantt.json', path: '[0].marks[0]', kind: 'fact', status: 'confirmed', text: '2035: complete migration',
  sources: [{ url: 'https://www.ncsc.gov.uk/x', title: 'NCSC', status: 'confirmed', quote: 'complete migration by 2035', checked: '2026-12-01' }], ...o });
const claims = [claim(), claim({ id: 'gantt.json:[0].marks[1]', status: 'withdrawn' }), claim({ id: 'vendors.json:[0].prod', file: 'vendors.json', path: '[0].prod' })];
const signals = [{ id: 'sig-1', date: '2026-12-01', kind: 'deadline', title: 'T', summary: 'S', source: { url: 'https://x.gov/a', quote: 'by 2031 agencies must' } }, { id: 'sig-2', kind: 'hardware', title: 'H', source: { quote: 'q' } }];
const slot = { tab: 'plan', topic: 't', claimFiles: ['gantt.json'], paths: ['['], signals: 'deadline' };

test('a tab draws only on checked claims from its files and matching evidence', () => {
  const ev = evidenceFor(slot, { claims, signals });
  assert.deepEqual(ev.map(i => i.id), ['gantt.json:[0].marks[0]', 'sig-1']);
});

test('sentences must cite existing items and every figure must be in a cited quote', () => {
  const ev = evidenceFor(slot, { claims, signals });
  const c = checkTab([
    { text: 'UK organisations should finish by 2035.', cites: ['gantt.json:[0].marks[0]'] },
    { text: 'US agencies by 2031 and the UK by 2035.', cites: ['sig-1'] },
    { text: 'Something else.', cites: ['nope'] },
    { text: 'Uncited.', cites: [] },
  ], ev);
  assert.equal(c.ok.length, 1);
  assert.equal(c.ok[0].cites[0].url, 'https://www.ncsc.gov.uk/x');
  assert.deepEqual(c.held.map(h => h.reason), ['figures not in the cited quotes: 2035', 'cites items that do not exist: nope', 'cites nothing']);
});

test('a tab the second AI finds unfair keeps last week\'s summary; a fair one is written with both models', async () => {
  const store = { tabs: { plan: { date: '2026-11-26', sentences: [{ text: 'old' }] } } };
  const ask = (fair) => async (p, a) => p === 'claude'
    ? { model: 'test-claude', json: { tabs: [{ tab: 'plan', sentences: [{ text: 'Finish by 2035.', cites: ['gantt.json:[0].marks[0]'] }] }] } }
    : { model: 'test-gpt', json: { tabs: [{ tab: 'plan', fair, reason: 'because' }] } };
  let r = await takeawayPass({ slots: [slot], claims, signals, store, ask: ask(false), prompts: {}, today: '2026-12-07' });
  assert.equal(store.tabs.plan.sentences[0].text, 'old'); assert.match(r.held[0].reason, /second AI: because/);
  r = await takeawayPass({ slots: [slot], claims, signals, store, ask: ask(true), prompts: {}, today: '2026-12-07' });
  assert.deepEqual(r.written, ['plan']); assert.equal(store.tabs.plan.by, 'test-claude'); assert.equal(store.tabs.plan.review.model, 'test-gpt');
});
