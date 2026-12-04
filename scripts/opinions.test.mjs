// node --test scripts/  — step 5: vendor/organisation verdicts and the Stack view (stand-in AIs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { entities, ownHost, candidates, verdictPass, current, checkStack, stackPass, stackDue } from './opinions.mjs';

const today = '2026-12-07';
const vendors = [{ n: 'Cloudflare', prod: 'CDN', crypto: 'Hybrid ML-KEM', ev: [['Blog', 'https://blog.cloudflare.com/pq-2025/'], ['Press', 'https://thequantuminsider.com/x']] }];
const orgs = [{ n: 'JPMorgan Chase', what: 'QKD network', ev: [['JPM', 'https://www.jpmorganchase.com/q']] }];
const DOC = { url: 'https://blog.cloudflare.com/pq-default/', title: 'Post-quantum by default', date: today, text: 'Cloudflare now turns on ML-KEM for every origin connection by default. This covers all plans.' };
const PRESS = { url: 'https://thequantuminsider.com/y', title: 'Cloudflare news', date: today, text: 'Cloudflare now turns on ML-KEM for every origin connection by default.' };
const prompts = { verdict: 'v', verdict2: 'v2', stack: 's' };

test('own sites come from the evidence list; press is not the company\'s own', () => {
  const e = entities(vendors, orgs);
  assert.deepEqual(e[0].own, ['https://blog.cloudflare.com/pq-2025/']);
  assert.deepEqual(e[1].own, ['https://www.jpmorganchase.com/q']);
  assert.ok(ownHost('Amazon Web Services', 'aws.amazon.com'));
  assert.ok(!ownHost('IBM', 'thequantuminsider.com'));
});

test('only the company\'s own pages or official ones are judged', () => {
  const ents = entities(vendors, orgs);
  const c = candidates({ ents, docs: [DOC, PRESS, { ...PRESS, url: 'https://www.ncsc.gov.uk/n', title: 'Pilot', text: 'JPMorgan Chase joined the pilot.' }], claims: [], official: ['(^|\\.)gov\\.uk$'], read: () => null, today });
  assert.deepEqual(c.map(x => [x.e.name, x.docs.map(d => d.url)]), [['Cloudflare', [DOC.url]], ['JPMorgan Chase', ['https://www.ncsc.gov.uk/n']]]);
});

test('an own page that changed this week is judged too (read from the source checker\'s cache)', () => {
  const ents = entities(vendors, []);
  const claims = [{ file: 'vendors.json', path: '[0].crypto', sources: [{ url: 'https://blog.cloudflare.com/pq-2025/', changed: today }] }];
  const c = candidates({ ents, docs: [], claims, official: [], read: () => ({ ok: true, text: 'New text', title: 'T' }), today });
  assert.equal(c[0].docs[0].from, 'own page (changed this week)');
});

const fakeAsk = (claude, openai) => async (p, req) => (p === 'claude' ? { model: 'claude-x', json: claude(req) } : { model: 'gpt-x', json: openai(req) });

test('a move needs both AIs to agree; disagreement leaves it under review and the old verdict stands', async () => {
  const ents = entities(vendors, []);
  const ans = { answers: [{ entity: 'vendor:Cloudflare', verdict: 'moved forward', summary: 'On by default.', quote: 'Cloudflare now turns on ML-KEM for every origin connection by default.', source: 1 }] };
  const history = {};
  let r = await verdictPass({ ents, docs: [DOC], claims: [], history, ask: fakeAsk(() => ans, () => ({ verdict: 'moved forward', reason: 'shipping' })), prompts, today, cfg: {} });
  assert.equal(r.added.length, 1); assert.equal(current(history['vendor:Cloudflare']).verdict, 'moved forward');
  const h2 = { 'vendor:Cloudflare': [{ date: '2026-11-01', verdict: 'announced only', agreed: true }] };
  r = await verdictPass({ ents, docs: [DOC], claims: [], history: h2, ask: fakeAsk(() => ans, () => ({ verdict: 'announced only', reason: 'plan' })), prompts, today, cfg: {} });
  assert.equal(r.added[0].agreed, false);
  assert.match(r.added[0].underReview, /earlier verdict stands/);
  assert.equal(current(h2['vendor:Cloudflare']).verdict, 'announced only');
});

test('a quote that is not in the source word for word is held, not published', async () => {
  const ents = entities(vendors, []), history = {};
  const r = await verdictPass({ ents, docs: [DOC], claims: [], history, prompts, today, cfg: {},
    ask: fakeAsk(() => ({ answers: [{ entity: 'vendor:Cloudflare', verdict: 'moved forward', summary: 's', quote: 'Cloudflare turned on ML-KEM everywhere in 2025.', source: 1 }] }), () => assert.fail('no second opinion for a held item')) });
  assert.equal(r.added.length, 0); assert.match(r.held[0].reason, /word for word/);
  assert.deepEqual(history, {});
});

const model = { components: [{ name: 'Logical qubits', pct: 8, metric: 'm', detail: 'd' }, { name: 'Gate fidelity', pct: 60, metric: 'm', detail: 'd' }] };
const sig = [{ id: 'sig-1', date: today, direction: 'closer', title: 't', source: { quote: 'q' } }];

test('Stack: both AIs, gauges checked (range, real evidence, steadiness limit)', async () => {
  const stack = { history: [{ date: '2026-11-01', models: [{ provider: 'claude', model: 'c', components: [{ name: 'Logical qubits', gauge: 8 }, { name: 'Gate fidelity', gauge: 60 }] }] }] };
  const claude = () => ({ components: [{ name: 'Logical qubits', gauge: 30, change: 'up', why: 'w', signals: [] }, { name: 'Gate fidelity', gauge: 62, change: 'up', why: 'w', signals: ['sig-1'] }] });
  const openai = () => ({ components: [{ name: 'Logical qubits', gauge: 9, change: 'same', why: 'w', signals: ['sig-404'] }, { name: 'Gate fidelity', gauge: 101, change: 'up', why: 'w', signals: [] }] });
  const r = await stackPass({ model, stack, signals: sig, items: [], claims: [], ask: fakeAsk(claude, openai), prompts, today, cfg: { stackMaxStep: 10 } });
  const c = r.entry.models.find(m => m.provider === 'claude').components;
  assert.equal(c.find(x => x.name === 'Logical qubits').gauge, 8, 'a 22-point jump is held at the last view');
  assert.equal(c.find(x => x.name === 'Gate fidelity').gauge, 62);
  assert.ok(r.held.some(h => /sig-404/.test(h)) && r.held.some(h => /not 0 to 100/.test(h)));
});

test('Stack runs on new evidence, on the first run, or monthly', () => {
  assert.equal(stackDue({ history: [] }, 0, today), true);
  assert.equal(stackDue({ history: [{ date: '2026-12-01' }] }, 0, today), false);
  assert.equal(stackDue({ history: [{ date: '2026-12-01' }] }, 2, today), true);
  assert.equal(stackDue({ history: [{ date: '2026-11-01' }] }, 0, today, 28), true);
});

test('checkStack keeps the last view for a part an AI left out', () => {
  const r = checkStack({ components: [] }, { names: ['A'], signalIds: new Set(), prev: { components: [{ name: 'A', gauge: 5 }] }, maxStep: 10 });
  assert.equal(r.components[0].gauge, 5); assert.ok(r.components[0].held);
});

test('checkStack accepts an evidence id written in square brackets', () => {
  const r = checkStack({ components: [{ name: 'A', gauge: 40, why: 'w', signals: ['[sig-1]', ' sig-2 '] }] }, { names: ['A'], signalIds: new Set(['sig-1', 'sig-2']), prev: null, maxStep: 10 });
  assert.equal(r.held.length, 0); assert.deepEqual(r.components[0].signals, ['sig-1', 'sig-2']);
});
