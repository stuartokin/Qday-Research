// The rewording pass (5.9.0), with stand-in AIs: no network, no cost
import test from 'node:test';
import assert from 'node:assert/strict';
import { editable, checkRewrite, reword, apply, attach } from './reword.mjs';
import { claimStatus, hash } from './claims.mjs';
import { numbersIn } from './verify.mjs';

const PAGE = 'Chrome 131 is on track for release in early November 2024. With it, Chrome switches from Kyber to ML-KEM for its hybrid post-quantum key exchange. Other news follows here.';
const mk = (text, extra = {}) => ({ id: 'vendors.json:[0].crypto', file: 'vendors.json', path: '[0].crypto', label: 'Google: post-quantum progress', kind: 'fact', text, textHash: hash(text), figures: [...new Set(numbersIn(text))],
  sources: [{ url: 'https://example.org/chrome', title: 'Chrome switches to ML-KEM', status: 'partial' }], status: 'partial', ...extra });
const ORIG = 'Chrome 131 (Nov 2024) made hybrid ML-KEM the default for billions of users; BoringSSL carries the implementation.';
const data = () => ({ 'vendors.json': [{ n: 'Google', crypto: ORIG }] });
const pages = new Map([['https://example.org/chrome', PAGE]]);
const GOOD = { possible: true, left_out: 'Billions of users and BoringSSL are not in the source.', parts: [
  { text: 'Chrome 131, due in early November 2024, switches from Kyber to ML-KEM for its hybrid post-quantum key exchange.', source: 1, quote: 'Chrome 131 is on track for release in early November 2024. With it, Chrome switches from Kyber to ML-KEM for its hybrid post-quantum key exchange.' }] };

test('only plain fields, and milestone texts after their fixed start, can be rewritten', () => {
  const c = mk(ORIG);
  assert.equal(editable(c, data()['vendors.json']).value, ORIG);
  assert.equal(editable({ ...c, text: 'other words' }, data()['vendors.json']), null);
  const g = [{ marks: [{ y: 2030, d: 'High-risk systems migrated.' }] }];
  const e = editable({ file: 'gantt.json', path: '[0].marks[0]', text: '2030: High-risk systems migrated.' }, g);
  assert.equal(e.prefix, '2030: '); e.write(g, 'New words.'); assert.equal(g[0].marks[0].d, 'New words.');
  assert.equal(editable({ file: 'text.json', path: 'html.p-1[0]', text: 'x' }, {}), null);
});

test('the script refuses quotes not on the page, figures or versions not in the quote, and a fixed start with no support', () => {
  const c = mk(ORIG), ed = editable(c, data()['vendors.json']);
  assert.deepEqual(checkRewrite(c, ed, GOOD, pages), []);
  assert.match(checkRewrite(c, ed, { parts: [{ ...GOOD.parts[0], quote: 'Chrome 131 is on track for release in late November 2024.' }] }, pages).join(), /not on the page/);
  assert.match(checkRewrite(c, ed, { parts: [{ ...GOOD.parts[0], text: 'Chrome 131 switched in November 2025 to ML-KEM.' }] }, pages).join(), /figures not in its quote: 2025/);
  assert.match(checkRewrite(c, ed, { parts: [{ ...GOOD.parts[0], text: 'Chrome uses ML-KEM-768 in November 2024.' }] }, pages).join(), /ML-KEM-768/);
  assert.match(checkRewrite(c, ed, { parts: [{ ...GOOD.parts[0], text: '<b>Chrome</b> in November 2024.' }] }, pages).join(), /markup/);
  assert.match(checkRewrite(c, { ...ed, prefix: '2031: ' }, GOOD, pages).join(), /fixed start/);
  assert.match(checkRewrite(c, ed, { parts: [{ ...GOOD.parts[0], source: 3 }] }, pages).join(), /no such source/);
});

const stand = ({ rw = [GOOD], ck = [{ ok: true }] } = {}) => { let i = 0, j = 0; const calls = [];
  return { calls, ask: async (p, req) => { calls.push(`${p}:${req.job}`);
    if (req.job === 'reword') { const a = rw[Math.min(i++, rw.length - 1)]; return { model: 'claude-test', json: { answers: [{ claim: 'c1', ...a }] } }; }
    const v = ck[Math.min(j++, ck.length - 1)]; return { model: 'openai-test', json: { answers: [{ claim: 'c1', sentences: [{ n: 1, supported: v.ok }], misleading: !!v.mis, reason: v.mis ? 'drops "due"' : 'fine' }] } }; } }; };
const run = s => { const d = data(), c = mk(ORIG); return reword({ claims: [c], data: d, ask: s.ask, prompts: { reword: '', check: '' }, today: '2026-12-04', read: u => (pages.has(u) ? { ok: true, text: pages.get(u) } : null), log: () => {} }).then(r => ({ r, d, c })); };

test('a rewrite that passes the script and the second AI is written to the data and confirmed sentence by sentence', async () => {
  const s = stand(); const { r, d, c } = await run(s);
  assert.equal(r.done.length, 1); assert.deepEqual(s.calls, ['claude:reword', 'openai:reword-check']);
  const log = apply({ done: r.done, data: d, today: '2026-12-04' });
  assert.equal(d['vendors.json'][0].crypto, GOOD.parts[0].text);
  assert.equal(log[0].before, ORIG); assert.match(log[0].left_out, /BoringSSL/);
  const nc = mk(d['vendors.json'][0].crypto); attach([nc], log, '2026-12-04');
  assert.equal(nc.status, 'confirmed'); assert.equal(nc.parts[0].quote, GOOD.parts[0].quote); assert.match(nc.parts[0].quoteBy, /claude-test, agreed by openai-test/);
  assert.equal(claimStatus({ ...nc, textHash: 'changed' }), 'partial', 'parts only count for the words they were checked against');
  assert.equal(claimStatus({ ...nc, parts: [{ ...nc.parts[0], status: 'quote-not-found' }] }), 'partial');
});

test('a rejection gets one more try with the reason; a second rejection leaves the claim as it was', async () => {
  const s1 = stand({ ck: [{ ok: false }, { ok: true }] }); const a = await run(s1);
  assert.equal(a.r.done.length, 1); assert.equal(s1.calls.length, 4);
  const s2 = stand({ ck: [{ ok: true, mis: true }] }); const b = await run(s2);
  assert.equal(b.r.done.length, 0); assert.match(b.r.failed[0].why, /misleading/);
  assert.equal(b.d['vendors.json'][0].crypto, ORIG);
  const s3 = stand({ rw: [{ possible: false, parts: [], left_out: 'nothing supports it' }] }); const c = await run(s3);
  assert.equal(c.r.done.length, 0); assert.equal(s3.calls.length, 1);
});
