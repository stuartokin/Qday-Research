// node --test tests/  — the clock's combining rules (scripts/clock.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { combine, validOpinion } from '../scripts/clock.mjs';

const today = new Date('2026-12-07T06:00:00Z');
const prev = { earliest: '2036-01', likely: '2038-01', latest: '2041-01' };
const rules = { maxMonthsWithoutAgreement: 12 };
const R = 'Reasoning long enough to count as reasoning for this test case.';
const op = (model, earliest, likely, latest, signals = []) => ({ model, earliest, likely, latest, reasoning: R, why: { earliest: 'e', likely: 'l', latest: 't' }, signals });

test('range covers both opinions; likely is the midpoint', () => {
  const { position } = combine(prev, [op('a', '2035-06', '2037-06', '2040-06'), op('b', '2035-09', '2037-08', '2040-09')], { rules, today, date: '2026-12-07' });
  assert.equal(position.earliest, '2035-06');
  assert.equal(position.latest, '2040-09');
  assert.equal(position.likely, '2037-07');
  assert.equal(position.held, null);
});

test('a big move needs both AIs to agree; otherwise capped at 12 months', () => {
  const { position, note } = combine(prev, [op('a', '2032-06', '2033-01', '2041-01'), op('b', '2036-01', '2038-01', '2041-01')], { rules, today, date: 'd' });
  // midpoint 2035-07 is 30 months earlier; only one model moved > 12 → capped to 2037-01
  assert.equal(note, 'capped');
  assert.equal(position.likely, '2037-01');
  assert.match(position.held, /waiting for both AIs/);
});

test('a big move both AIs agree on goes through', () => {
  const { position } = combine(prev, [op('a', '2034-01', '2035-01', '2038-01'), op('b', '2034-06', '2035-06', '2039-01')], { rules, today, date: 'd' });
  assert.equal(position.likely, '2035-04');
  assert.equal(position.earliest, '2034-01');
  assert.equal(position.held, null);
});

test('one missing or bad opinion: the clock waits', () => {
  assert.equal(combine(prev, [op('a', '2035-01', '2037-01', '2040-01')], { rules, today }).position, null);
  const bad = combine(prev, [op('a', '2035-01', '2037-01', '2040-01'), op('b', '2039-01', '2037-01', '2040-01')], { rules, today });
  assert.equal(bad.position, null);
  assert.match(bad.note, /not in order/);
});

test('opinion checks: format, past, far future, reasoning', () => {
  assert.ok(validOpinion(op('a', '2036-1', '2038-01', '2041-01'), today).length);
  assert.ok(validOpinion(op('a', '2025-01', '2038-01', '2041-01'), today).some(p => /past/.test(p)));
  assert.ok(validOpinion(op('a', '2036-01', '2038-01', '2099-01'), today).some(p => /60 years/.test(p)));
  assert.ok(validOpinion({ ...op('a', '2036-01', '2038-01', '2041-01'), reasoning: 'short' }, today).some(p => /reasoning/.test(p)));
  assert.deepEqual(validOpinion(op('a', '2036-01', '2038-01', '2041-01'), today), []);
});

test('only known signals are kept', () => {
  const { position } = combine(prev, [op('a', '2036-01', '2038-01', '2041-01', ['s1', 'made-up']), op('b', '2036-01', '2038-01', '2041-01', ['s1', 's2'])], { rules, today, signalIds: new Set(['s1', 's2']), date: 'd' });
  assert.deepEqual(position.signals, ['s1', 's2']);
});
