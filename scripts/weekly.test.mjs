// node --test scripts/  — the whole week with stand-in AIs (no network, no cost)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runWeek, loadData, loadPrompts, SCHEMA } from './weekly.mjs';
import { Meter, CapReached, monthCap } from './ai.mjs';

const today = new Date('2026-12-07T05:00:00Z');
const docs = [
  { id: 'd1', url: 'https://example.org/paper', title: 'A paper', date: '2026-12-03', from: 'arXiv', text: 'We show RSA-2048 can be factored with fewer than 1 million noisy qubits in under a week, down from 20 million.' },
  { id: 'd2', url: 'https://example.org/news', title: 'News', date: '2026-12-04', from: 'News', text: 'A vendor says it will build 10,000 logical qubits by 2030.' },
];
const R = 'Reasoning long enough to count as reasoning for this test case, naming the evidence.';
const op = (e, l, t) => ({ earliest: e, likely: l, latest: t, why: { earliest: 'e', likely: 'l', latest: 't' }, reasoning: R, signals: [] });

function fake({ second = 'closer', point = null, pointOk = true, claudeClock = op('2035-06', '2037-06', '2040-06'), openaiClock = op('2035-09', '2037-08', '2040-09') } = {}) {
  const calls = [];
  const ask = async (p, req) => {
    calls.push(`${p}:${req.job}`);
    if (req.job === 'extract') return { model: 'claude-test', json: { items: [
      { doc: 'd1', title: 'RSA-2048 under 1 million qubits', summary: 'Down from 20 million.', direction: 'closer', kind: 'estimate', quote: 'RSA-2048 can be factored with fewer than 1 million noisy qubits', figures: ['1 million'], why: 'w', threat: 'quantum-cryptanalysis', meaning: 'Fewer qubits needed.', about: ['crqc', 'not-a-topic'], ...(point ? { point } : {}) },
      { doc: 'd2', title: 'Vendor plans 50,000 logical qubits', summary: 'A plan.', direction: 'none', kind: 'hardware', quote: 'A vendor says it will build 10,000 logical qubits by 2030.', figures: ['50,000'], why: 'w', about: [] },
      { doc: 'd7', title: 'Invented', summary: 's', direction: 'closer', kind: 'other', quote: 'nothing like this anywhere', figures: [], why: 'w', about: [] },
    ] } };
    if (req.job === 'second') return { model: 'openai-test', json: { in_scope: true, supported: true, direction: second, point_ok: pointOk, reason: 'r' } };
    if (req.job === 'clock') return p === 'claude' ? { model: 'claude-test', json: claudeClock } : { model: 'openai-test', json: openaiClock };
  };
  return { ask, calls };
}

const data = () => { const d = loadData(); d.clock = JSON.parse(JSON.stringify(d.clock)); d.clock.positions = d.clock.positions.slice(0, 1); d.signals = []; return d; };

test('verified items become signals; a wrong figure and an invented source are held', async () => {
  const { ask, calls } = fake();
  const r = await runWeek({ docs, data: data(), ask, prompts: loadPrompts(), today, log: () => {} });
  assert.equal(r.signals.length, 1);
  const s = r.signals[0];
  assert.equal(s.direction, 'closer');
  assert.equal(s.date, '2026-12-03');                     // dated by the source, not today
  assert.deepEqual(s.about, ['crqc']);                    // unknown topics dropped
  assert.match(s.label, /not checked by a person/);
  assert.equal(r.held.length, 2);
  assert.ok(r.held.some(h => /50000/.test(h.reason)));
  assert.ok(r.held.some(h => /did not fetch/.test(h.reason)));
  assert.deepEqual(calls, ['claude:extract', 'openai:second', 'claude:clock', 'openai:clock']);
  assert.equal(r.position.likely, '2037-07');
  assert.equal(r.position.sources.length, 0);
});

test('when the AIs disagree on direction the signal says so', async () => {
  const r = await runWeek({ docs, data: data(), ask: fake({ second: 'none' }).ask, prompts: loadPrompts(), today, log: () => {} });
  assert.equal(r.signals[0].direction, 'disputed');
  assert.match(r.signals[0].disputed, /claude-test says closer; openai-test says none/);
});

test('a bad clock opinion leaves the clock where it is', async () => {
  const r = await runWeek({ docs, data: data(), ask: fake({ openaiClock: op('2039-01', '2037-01', '2040-01') }).ask, prompts: loadPrompts(), today, log: () => {} });
  assert.equal(r.position, null);
  assert.ok(r.notes.some(n => /not in order/.test(n)));
});

test('signals already published are not added twice', async () => {
  const d = data();
  const first = await runWeek({ docs, data: d, ask: fake().ask, prompts: loadPrompts(), today, log: () => {} });
  d.signals.push(...first.signals);
  const again = await runWeek({ docs, data: d, ask: fake().ask, prompts: loadPrompts(), today, log: () => {} });
  assert.equal(again.signals.length, 0);
});

test('the cost meter stops before the cap', () => {
  const cfg = { claude: { usdPerMTok: { in: 4, out: 20 } }, openai: { model: 'm', usdPerMTok: { m: { in: 1, out: 8 } } }, usdToGbp: 0.8, capGBP: 10 };
  const m = new Meter(cfg, 9.9);
  assert.equal(m.wouldPass('claude', 'x', 3500, 16000), true);   // 16k out ≈ £0.26
  assert.equal(new Meter(cfg, 1).wouldPass('claude', 'x', 3500, 16000), false);
  m.add('openai', 'm', 'second', { in: 1e6, out: 0 });
  assert.equal(+m.spentGBP.toFixed(2), 10.7);
  assert.ok(CapReached);
});

test('answer shapes are strict (every object closed, every field required)', () => {
  const walk = s => { if (s.type === 'object') { assert.equal(s.additionalProperties, false); assert.deepEqual(s.required, Object.keys(s.properties)); Object.values(s.properties).forEach(walk); } if (s.type === 'array') walk(s.items); };
  Object.values(SCHEMA).forEach(walk);
});

test('the monthly spend adds up every job this month', async () => {
  const { monthSpent } = await import('./weekly.mjs');
  const runs = [{ date: '2026-12-07', costGBP: 0.4 }, { date: '2026-12-07', job: 'quote finder', costGBP: 0.5 }, { date: '2026-11-30', costGBP: 9 }];
  assert.equal(monthSpent(runs, '2026-12').toFixed(2), '0.90');
});

test('an item that is a cryptographic threat carries its kind and a labelled "what this means" line', async () => {
  const { ask } = fake();
  const r = await runWeek({ docs, data: data(), ask, prompts: loadPrompts(), today, log: () => {} });
  const s = r.signals[0];
  assert.equal(s.threat, 'quantum-cryptanalysis');
  assert.equal(s.meaning, 'Fewer qubits needed.');
  assert.match(s.meaningLabel, /AI opinion.*not checked by a person/);
});

test('a Trends data point is kept when its number is in the quote and the second AI agrees', async () => {
  const point = { series: 'qubits-required', target: 'rsa-2048', year: '2026', qubits: '1 million' };
  let r = await runWeek({ docs, data: data(), ask: fake({ point }).ask, prompts: loadPrompts(), today, log: () => {} });
  assert.deepEqual(r.signals[0].point, { series: 'qubits-required', target: 'rsa-2048', year: 2026, qubits: 1e6, as: '1 million', kind: 'physical' });
  r = await runWeek({ docs, data: data(), ask: fake({ point, pointOk: false }).ask, prompts: loadPrompts(), today, log: () => {} });
  assert.equal(r.signals[0].point, undefined);                                   // second AI disagrees: item kept, point dropped
  r = await runWeek({ docs, data: data(), ask: fake({ point: { ...point, qubits: '2 million' } }).ask, prompts: loadPrompts(), today, log: () => {} });
  assert.equal(r.signals.length, 1); assert.equal(r.signals[0].point, undefined);   // number not in the quote
  assert.ok(r.notes.some(n => /data point: 2 not in the quote/.test(n)));
});

test('a real attack from a primary source becomes a diamond with an AI-rated impact; research or press does not', async () => {
  const { attackOf, primarySource } = await import('./weekly.mjs');
  const it = { threat: 'classical-break', incident: true, impact: 8.4 };
  assert.deepEqual(attackOf(it, { url: 'https://www.cisa.gov/x', from: 'threat search (official)' }).impact, 8);
  assert.equal(attackOf(it, { url: 'https://news.example.com/x', from: 'The Quantum Insider' }), null);
  assert.equal(attackOf({ ...it, incident: false }, { url: 'https://www.cisa.gov/x', from: 'threat search (official)' }), null);
  assert.equal(attackOf({ ...it, threat: 'pqc-attack' }, { url: 'https://arxiv.org/abs/1', from: 'arXiv' }), null);
  assert.ok(primarySource({ url: 'https://www.ncsc.gov.uk/news/x', from: 'NCSC news' }, ['ncsc\\.gov\\.uk']));
  assert.equal(attackOf({ ...it, impact: 99 }, { url: 'https://eprint.iacr.org/2026/1', from: 'IACR ePrint' }).impact, 10);
});

// 5.8.0: a calmer clock
import { reviewDue, strongEvidence, isPreprint, combine as clockCombine } from './clock.mjs';
test('the clock is reviewed at most once every 28 days', () => {
  const rules = { minDaysBetweenReviews: 28 };
  const pos = [{ kind: 'original', date: '2026-07-16' }, { kind: 'ai', date: '2026-12-04' }];
  assert.deepEqual(reviewDue(pos, '2026-12-20', rules), { due: false, next: '2027-01-01' });
  assert.equal(reviewDue(pos, '2027-01-01', rules).due, true);
  assert.equal(reviewDue(pos.slice(0, 1), '2026-12-05', rules).due, true);
  assert.equal(reviewDue(pos, '2026-12-05', {}).due, true);
});
test('preprints alone are weak evidence and move the clock by only a few months', () => {
  assert.equal(isPreprint('https://arxiv.org/abs/2505.15917'), true);
  assert.equal(isPreprint('https://eprint.iacr.org/2025/1'), true);
  assert.equal(isPreprint('https://www.nature.com/articles/x'), false);
  const pre = { kind: 'estimate', source: { url: 'https://arxiv.org/abs/1' } };
  const pub = { kind: 'hardware', source: { url: 'https://www.nature.com/articles/x' } };
  const pol = { kind: 'deadline', source: { url: 'https://www.ncsc.gov.uk/x' } };
  assert.equal(strongEvidence([pre, pol]), false);
  assert.equal(strongEvidence([pre, pub]), true);
  const prev = { earliest: '2035-01', likely: '2037-12', latest: '2041-01' };
  const op = (m) => ({ earliest: '2034-01', likely: '2036-12', latest: '2040-01', reasoning: 'A long enough piece of reasoning for the test, over forty characters.', signals: ['s1'], model: m });
  const rules = { maxMonthsWithoutAgreement: 12, weakEvidenceMonths: 3 };
  const one = [op('a'), { ...op('b'), likely: '2037-12', earliest: '2035-01', latest: '2041-01' }];
  const weak = clockCombine(prev, one, { rules, signalIds: new Set(['s1']), date: '2027-01-04', strong: false });
  const strong = clockCombine(prev, one, { rules, signalIds: new Set(['s1']), date: '2027-01-04', strong: true });
  const months = (a, b) => { const [y1, m1] = a.split('-'), [y2, m2] = b.split('-'); return (y1 - y2) * 12 + (m1 - m2); };
  assert.ok(weak.position && strong.position);
  assert.ok(Math.abs(months(weak.position.likely, prev.likely)) <= 3, 'weak evidence moved more than 3 months');
  assert.ok(Math.abs(months(strong.position.likely, prev.likely)) >= Math.abs(months(weak.position.likely, prev.likely)));
});

test('a raised cap for one month ends with the month (capByMonth), then the standing cap applies', () => {
  const cfg = { capGBP: 10, capByMonth: { '2026-12': 60 } };
  assert.equal(monthCap(cfg, '2026-12'), 60);
  assert.equal(monthCap(cfg, '2027-01'), 10);
  assert.equal(monthCap({ capGBP: 10 }, '2026-12'), 10);
  const real = JSON.parse(require_('../agents/models.json'));
  assert.equal(monthCap(real, '2027-01'), 10, 'Stuart: back to £10 from January 2027');
});
function require_(p) { return readFileSync(new URL(p, import.meta.url), 'utf8'); }
