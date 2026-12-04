// node --test scripts/  — the claims register, the source checker's judgement, the quote finder (stand-in AI)
import test from 'node:test';
import assert from 'node:assert/strict';
import { build, claimStatus, ORDER } from './claims.mjs';
import { assess } from './sources-check.mjs';
import { backfill, passages } from './claims-backfill.mjs';

const today = '2026-12-04';
const claim = (text, sources = [{ url: 'https://a.org', status: 'unchecked' }]) => ({ id: 'x', kind: 'fact', text, figures: text.match(/\d+(?:[.,]\d+)*/g)?.map(n => n.replace(/,(?=\d{3}\b)/g, '')) || [], sources });
const SRC = 'Cloudflare says over 60% of human TLS traffic is now post-quantum. It enabled hybrid ML-KEM by default in 2024.';

test('the register covers every data file with a rule, one shape for all', () => {
  const claims = build();
  assert.ok(claims.length > 300);
  for (const c of claims) {
    assert.ok(c.id && c.file && c.path && c.label && c.text && c.textHash);
    assert.ok(['fact', 'assessment'].includes(c.kind));
    assert.ok(ORDER.includes(c.status));
    for (const s of c.sources) assert.match(s.url, /^https?:\/\//);
  }
  assert.equal(new Set(claims.map(c => c.id)).size, claims.length, 'ids are unique');
  assert.ok(claims.some(c => c.file === 'vendors.json' && c.kind === 'assessment'));
  assert.ok(claims.some(c => c.status === 'no-source'));
});

test('a rebuild keeps checks for unchanged words and resets them when the words change', () => {
  const first = build();
  const c = first.find(x => x.sources.length);
  c.sources[0] = { ...c.sources[0], quote: 'q', status: 'confirmed' };
  const again = build({ claims: first });
  assert.equal(again.find(x => x.id === c.id).sources[0].status, 'confirmed');
  const changed = build({ claims: first.map(x => (x.id === c.id ? { ...x, textHash: 'other' } : x)) });
  assert.equal(changed.find(x => x.id === c.id).sources[0].status, 'unchecked');
});

test('assess: confirmed, partial, quote gone, no quote yet', () => {
  const c = claim('Over 60% of human TLS traffic is post-quantum since 2024.');
  assert.equal(assess(c, { url: 'u', quote: 'over 60% of human TLS traffic is now post-quantum' }, SRC, today).status, 'confirmed');
  const wrong = claim('Over 70% of human TLS traffic is post-quantum since 2024.');
  const p = assess(wrong, { url: 'u', quote: 'over 60% of human TLS traffic is now post-quantum' }, SRC, today);
  assert.equal(p.status, 'partial');
  assert.deepEqual(p.missingFigures, ['70']);
  assert.equal(assess(c, { url: 'u', quote: 'a sentence that is not there at all' }, SRC, today).status, 'quote-not-found');
  assert.equal(assess(c, { url: 'u', quote: null }, SRC, today).status, 'quote-missing');
});

test('claim status: best source wins; assessments and claims without sources say so', () => {
  assert.equal(claimStatus({ kind: 'fact', sources: [{ status: 'link-broken' }, { status: 'confirmed' }] }), 'confirmed');
  assert.equal(claimStatus({ kind: 'fact', sources: [] }), 'no-source');
  assert.equal(claimStatus({ kind: 'assessment', sources: [{ status: 'confirmed' }] }), 'assessment');
});

test('passages pick the sentences that share words and figures with the claim', () => {
  const text = 'Unrelated opening sentence about weather. ' + SRC + ' Another unrelated sentence on football results.';
  const p = passages(text, claim('Over 60% of human TLS traffic is post-quantum.'));
  assert.match(p, /60% of human TLS traffic/);
  assert.doesNotMatch(p, /football/);
});

const page = { ok: true, text: SRC, fingerprint: 'f1' };
const read = () => page;
const fakeAsk = answers => async () => ({ model: 'claude-test', json: { answers } });

test('quote finder: a real quote is checked and confirmed; the AI never decides alone', async () => {
  const c = claim('Over 60% of human TLS traffic is post-quantum.', [{ url: 'https://a.org', status: 'quote-missing', fingerprint: 'f1' }]);
  await backfill({ claims: [c], ask: fakeAsk([{ claim: 'c1', source: 1, quote: 'over 60% of human TLS traffic is now post-quantum.', supports: 'yes' }]), prompt: 'p', today, read, log: () => {} });
  assert.equal(c.status, 'confirmed');
  assert.equal(c.sources[0].quoteBy, 'claude-test');
});

test('quote finder: invented words are not used; "no" leaves the claim unconfirmed with a note', async () => {
  const c1 = claim('Over 60% of human TLS traffic is post-quantum.', [{ url: 'https://a.org', status: 'quote-missing', fingerprint: 'f1' }]);
  await backfill({ claims: [c1], ask: fakeAsk([{ claim: 'c1', source: 1, quote: 'Over 60 percent of all traffic is quantum safe.', supports: 'yes' }]), prompt: 'p', today, read, log: () => {} });
  assert.equal(c1.status, 'quote-missing');
  assert.match(c1.sources[0].note, /not in the source word for word/);
  const c2 = claim('Over 60% of human TLS traffic is post-quantum.', [{ url: 'https://a.org', status: 'quote-missing', fingerprint: 'f1' }]);
  await backfill({ claims: [c2], ask: fakeAsk([{ claim: 'c1', source: 0, quote: '', supports: 'no' }]), prompt: 'p', today, read, log: () => {} });
  assert.equal(c2.status, 'quote-missing');
  assert.match(c2.sources[0].note, /found no words/);
});

test('quote finder: "partly" is never shown as confirmed; searched sources are not asked again', async () => {
  const c = claim('Over 60% of human TLS traffic is post-quantum.', [{ url: 'https://a.org', status: 'quote-missing', fingerprint: 'f1' }]);
  let calls = 0;
  const ask = async () => { calls++; return { model: 'm', json: { answers: [{ claim: 'c1', source: 1, quote: 'over 60% of human TLS traffic is now post-quantum.', supports: 'partly' }] } }; };
  await backfill({ claims: [c], ask, prompt: 'p', today, read, log: () => {} });
  assert.equal(c.status, 'partial');
  await backfill({ claims: [c], ask, prompt: 'p', today, read, log: () => {} });
  assert.equal(calls, 1);
});

// 5.8.0: a temporary failure keeps the last good check for up to 28 days
import { failedCheck, transient } from './sources-check.mjs';
test('a rate limit or server error does not undo a confirmed source; a dead link or an old result does', () => {
  const s = { url: 'https://x', status: 'confirmed', checked: '2026-12-01', quote: 'q' };
  assert.equal(transient('the site answered 429'), true);
  assert.equal(transient('the site answered 504'), true);
  assert.equal(transient('the site answered 404'), false);
  const kept = failedCheck(s, { ok: false, kind: 'blocked', note: 'the site answered 429' }, '2026-12-04');
  assert.equal(kept.status, 'confirmed'); assert.equal(kept.failed.kind, 'blocked'); assert.equal(kept.checked, '2026-12-01');
  assert.equal(failedCheck(s, { ok: false, kind: 'link-broken', note: 'the site answered 404' }, '2026-12-04').status, 'link-broken');
  assert.equal(failedCheck(s, { ok: false, kind: 'blocked', note: 'the site answered 429' }, '2027-02-01').status, 'blocked');
  assert.equal(failedCheck({ ...s, status: 'quote-missing' }, { ok: false, kind: 'blocked', note: 'the site answered 429' }, '2026-12-04').status, 'blocked');
});
