import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFound, researchTask, ganttRow, mergeGantt, hostOk, due } from './research.mjs';

const PAGE = { ok: true, title: 'Roadmap', date: '2025-06-24', text: 'Intro. Federal departments must develop their initial plans by April 2026. High-priority systems should complete migration by the end of 2031. All remaining systems must be migrated by the end of 2035. In 2024, IBM delivered Heron with 156 qubits. IBM plans to deliver Starling, with 200 logical qubits, in 2029. About 38% of human HTTPS traffic used post-quantum key agreement in March 2025.' };
const P = { extract: 'x', check: 'y', search: 'z' };

test('the script checks quotes, years and figures before any second opinion', () => {
  assert.equal(checkFound('plan', { y: 2031, l: 'Priority systems', d: 'High-priority systems moved.', quote: 'High-priority systems should complete migration by the end of 2031.' }, PAGE), null);
  assert.match(checkFound('plan', { y: 2030, l: 'x', d: 'y', quote: 'High-priority systems should complete migration by the end of 2031.' }, PAGE), /2030 not in the quote/);
  assert.match(checkFound('plan', { y: 2031, l: 'x', d: 'y', quote: 'High-priority systems must complete migration by the end of 2031.' }, PAGE), /not found word for word/);
  assert.match(checkFound('plan', { y: 2035, l: 'Done', d: 'Everything, 90% sooner.', quote: 'All remaining systems must be migrated by the end of 2035.' }, PAGE), /figure not in the quote: 90/);
  assert.equal(checkFound('roadmap', { type: 'promised', year: 2029, what: 'Starling, 200 logical qubits', quote: 'IBM plans to deliver Starling, with 200 logical qubits, in 2029.' }, PAGE), null);
  assert.match(checkFound('roadmap', { type: 'promised', year: 2029, what: 'Starling, 2,000 logical qubits', quote: 'IBM plans to deliver Starling, with 200 logical qubits, in 2029.' }, PAGE), /2000/);
  assert.equal(checkFound('metric', { month: '2025-03', share: 38, quote: 'About 38% of human HTTPS traffic used post-quantum key agreement in March 2025.' }, PAGE), null);
  assert.match(checkFound('metric', { month: '2025-3', share: 38, quote: 'About 38% of human HTTPS traffic used post-quantum key agreement in March 2025.' }, PAGE), /YYYY-MM/);
  assert.match(checkFound('metric', { month: '2025-03', share: 40, quote: 'About 38% of human HTTPS traffic used post-quantum key agreement in March 2025.' }, PAGE), /share 40/);
});

test('only items both the script and the second AI accept are kept; other sites are refused', async () => {
  const task = { id: 'plan-CA', kind: 'plan', region: 'CA', body: 'Cyber Centre', hosts: ['cyber.gc.ca'], urls: ['https://www.cyber.gc.ca/a', 'https://evil.example/b'] };
  const ask = async (p, req) => p === 'claude'
    ? { model: 'c', json: { marks: [
      { y: 2026, l: 'Plans', d: 'Initial plans.', quote: 'Federal departments must develop their initial plans by April 2026.' },
      { y: 2031, l: 'Priority', d: 'High-priority systems.', quote: 'High-priority systems should complete migration by the end of 2031.' },
      { y: 2035, l: 'Complete', d: 'All systems.', quote: 'All remaining systems must be migrated by the end of 2035.' },
      { y: 2040, l: 'Made up', d: 'x', quote: 'Nothing like this is on the page at all.' }] } }
    : { model: 'o', json: { agree: [true, true, false], why: ['', '', 'reported, not set'] } };
  const reads = [];
  const r = await researchTask({ task, ask, read: async u => { reads.push(u); return PAGE; }, prompts: P });
  assert.deepEqual(reads, ['https://www.cyber.gc.ca/a']);
  assert.deepEqual(r.items.map(x => x.y), [2026, 2031]);
  assert.ok(r.held.some(h => /not on the task's own sites/.test(h.reason)) && r.held.some(h => /word for word/.test(h.reason)) && r.held.some(h => /disagreed/.test(h.reason)));
  assert.deepEqual(r.items[0].by, ['c', 'o']);
  const row = ganttRow(task, r.items, '2026-12-04');
  assert.equal(row.start, 2026); assert.equal(row.end, 2031); assert.equal(row.auto, true); assert.match(row.marks[0].quote, /April 2026/);
  assert.equal(ganttRow(task, r.items.slice(0, 1), 'x'), null);
});

test('no lead page: a web search on the task\'s own sites', async () => {
  const task = { id: 'pq', kind: 'metric', company: 'Cloudflare', hosts: ['cloudflare.com'], urls: [], search: 'share' };
  const search = async () => ({ json: { urls: ['https://blog.cloudflare.com/pq', 'https://news.example/pq'] } });
  const ask = async p => p === 'claude' ? { model: 'c', json: { points: [{ month: '2025-03', share: 38, quote: 'About 38% of human HTTPS traffic used post-quantum key agreement in March 2025.' }] } } : { model: 'o', json: { agree: [true], why: [''] } };
  const r = await researchTask({ task, ask, search, read: async () => PAGE, prompts: P });
  assert.deepEqual(r.tried, ['https://blog.cloudflare.com/pq']); assert.equal(r.items[0].share, 38);
});

test('auto rows replace auto rows; hand-made rows are never changed; tasks run monthly', () => {
  const G = [{ region: 'UK', body: 'NCSC' }, { region: 'CA', auto: true, end: 2030 }];
  assert.equal(mergeGantt(G, { region: 'UK', auto: true }), G);
  assert.equal(mergeGantt(G, { region: 'CA', auto: true, end: 2035 })[1].end, 2035);
  assert.equal(mergeGantt(G, { region: 'FR', auto: true }).length, 3);
  assert.ok(hostOk('https://www.cyber.gc.ca/x', ['cyber.gc.ca']) && !hostOk('https://cyber.gc.ca.evil.com/x', ['cyber.gc.ca']));
  const T = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(due(T, { tasks: { a: { date: '2026-12-01' }, b: { date: '2026-10-01' } } }, '2026-12-04').map(t => t.id), ['b', 'c']);
});

test('volume: a whole-year count must be in its quote, with the year in the quote or the page date', () => {
  const V = { ok: true, date: '2025-02-10', text: 'Leak sites listed 3,998 victims in 2023. Last year, we observed 5,243 posts on leak sites. In January, 412 posts.' };
  assert.equal(checkFound('volume', { year: 2023, count: 3998, quote: 'Leak sites listed 3,998 victims in 2023.' }, V), null);
  assert.equal(checkFound('volume', { year: 2024, count: 5243, quote: 'Last year, we observed 5,243 posts on leak sites.' }, V), null);
  assert.match(checkFound('volume', { year: 2023, count: 4000, quote: 'Leak sites listed 3,998 victims in 2023.' }, V), /count 4000 not in the quote/);
  assert.match(checkFound('volume', { year: 2021, count: 5243, quote: 'Last year, we observed 5,243 posts on leak sites.' }, V), /year 2021/);
  assert.match(checkFound('volume', { year: 2023, count: 0, quote: 'Leak sites listed 3,998 victims in 2023.' }, V), /positive whole number/);
  // a yearly report whose address names its year: a table row counts for that year only
  const T = { ok: true, date: '', text: 'Crime type Complaints Ransomware 3,156 Phishing 193,407. In 2023 there were 2,825.' };
  const u = 'https://ic3.gov/AnnualReport/Reports/2024_IC3Report.pdf';
  assert.equal(checkFound('volume', { year: 2024, count: 3156, quote: 'Crime type Complaints Ransomware 3,156' }, T, { url: u, yearInUrl: true }), null);
  assert.match(checkFound('volume', { year: 2024, count: 3156, quote: 'Crime type Complaints Ransomware 3,156' }, T, { url: u }), /year 2024/);
  assert.match(checkFound('volume', { year: 2022, count: 3156, quote: 'Crime type Complaints Ransomware 3,156' }, T, { url: u, yearInUrl: true }), /year 2022/);
});

