// How two AI opinions become the clock's next position (plan §5, Clocks). Pure: no network, no files.
//
// Each opinion: { model, earliest, likely, latest ('YYYY-MM'), why: { earliest, likely, latest }, reasoning, signals: [ids] }
// Rules:
//  - Both opinions must be valid, or the clock does not move this week (and says why).
//  - The new range covers both: earliest = the earlier of the two, latest = the later, likely = their midpoint.
//  - Steadiness: on any axis, a move larger than rules.maxMonthsWithoutAgreement needs BOTH models to move that
//    way by more than it. Otherwise the move is capped at that size and the rest waits (the page says so).
//  - Evidence strength (5.8): when none of the new signals is a hardware result or an estimate from a peer-reviewed or
//    official source (only preprints, policy or other news), the cap is rules.weakEvidenceMonths instead.
//  - Order is kept: earliest <= likely <= latest.
//  - Signals cited must exist; unknown ids are dropped.

export const AXES = ['earliest', 'likely', 'latest'];
export const toM = s => { const [y, m] = s.split('-').map(Number); return y * 12 + (m - 1); };
export const fromM = n => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
const YM = /^\d{4}-(0[1-9]|1[0-2])$/;

export function validOpinion(o, today = new Date()) {
  const problems = [];
  if (!o || typeof o !== 'object') return ['no opinion'];
  for (const a of AXES) if (!YM.test(String(o[a] || ''))) problems.push(`${a} is not YYYY-MM`);
  if (problems.length) return problems;
  const now = today.getUTCFullYear() * 12 + today.getUTCMonth();
  if (!(toM(o.earliest) <= toM(o.likely) && toM(o.likely) <= toM(o.latest))) problems.push('not in order (earliest <= likely <= latest)');
  if (toM(o.earliest) < now) problems.push('earliest is in the past');
  if (toM(o.latest) > now + 12 * 60) problems.push('latest is more than 60 years away');
  if (!o.reasoning || String(o.reasoning).length < 40) problems.push('no reasoning');
  return problems;
}

// Preprint servers: a paper there has not been peer reviewed (pure; tested)
export const isPreprint = url => /(^|\.|\/\/)(arxiv\.org|eprint\.iacr\.org|ssrn\.com|biorxiv\.org|researchgate\.net|preprints\.org)(\/|$)/i.test(String(url || ''));
// Is any new signal strong evidence about timing? A hardware result or estimate that is not only a preprint (pure; tested)
export const strongEvidence = signals => (signals || []).some(s => ['hardware', 'estimate', 'attack'].includes(s.kind) && !isPreprint(s.source?.url));
// The clock is reconsidered at most once per rules.minDaysBetweenReviews (pure; tested)
export function reviewDue(positions, today, rules) {
  const days = rules?.minDaysBetweenReviews ?? 0, last = [...(positions || [])].reverse().find(p => p.kind === 'ai' || p.kind === 'review');
  if (!days || !last) return { due: true };
  const next = new Date(Date.parse(last.reviewed || last.date) + days * 864e5).toISOString().slice(0, 10);
  return { due: today >= next, next };
}

export function combine(prev, opinions, { rules, signalIds = new Set(), date, today = new Date(), strong = true } = {}) {
  const cap = strong ? (rules?.maxMonthsWithoutAgreement ?? 12) : (rules?.weakEvidenceMonths ?? rules?.maxMonthsWithoutAgreement ?? 12);
  const bad = opinions.map(o => [o?.model || '?', validOpinion(o, today)]).filter(([, p]) => p.length);
  if (opinions.length < 2 || bad.length) {
    return { position: null, note: opinions.length < 2 ? 'Only one AI answered; the clock waits for both.' : 'An AI opinion was not usable (' + bad.map(([m, p]) => `${m}: ${p.join(', ')}`).join('; ') + '); the clock waits a week.' };
  }
  const [A, B] = opinions;
  const target = { earliest: Math.min(toM(A.earliest), toM(B.earliest)), likely: Math.round((toM(A.likely) + toM(B.likely)) / 2), latest: Math.max(toM(A.latest), toM(B.latest)) };
  const out = {}, held = [];
  for (const a of AXES) {
    const p = toM(prev[a]), d = target[a] - p, dA = toM(A[a]) - p, dB = toM(B[a]) - p;
    const agreed = Math.sign(dA) === Math.sign(dB) && Math.abs(dA) > cap && Math.abs(dB) > cap;
    if (Math.abs(d) > cap && !agreed) { out[a] = p + Math.sign(d) * cap; held.push(`${a} towards ${fromM(target[a])}`); }
    else out[a] = target[a];
  }
  out.likely = Math.min(Math.max(out.likely, out.earliest), out.latest);
  const sig = [...new Set([...(A.signals || []), ...(B.signals || [])])].filter(id => signalIds.has(id));
  const why = a => [A, B].map(o => `${o.why?.[a] || ''} (${o.model})`.trim()).join(' ');
  return {
    position: {
      date, kind: 'ai', by: 'weekly run',
      earliest: fromM(out.earliest), likely: fromM(out.likely), latest: fromM(out.latest),
      labels: { fast: 'Earliest', weighted: 'Most likely', cautious: 'Latest' },
      text: { fast: why('earliest'), weighted: why('likely'), cautious: why('latest') },
      opinions: [A, B].map(o => ({ model: o.model, earliest: o.earliest, likely: o.likely, latest: o.latest, reasoning: String(o.reasoning) })),
      signals: sig,
      held: held.length ? (strong ? `A larger move (${held.join('; ')}) is waiting for both AIs to agree; it moved at most ${cap} months this time.` : `A larger move (${held.join('; ')}) rests only on preprints or news, so it moved at most ${cap} months; it waits for a demonstration or a peer-reviewed result.`) : null,
      sources: [],
    },
    note: held.length ? 'capped' : 'ok',
  };
}
