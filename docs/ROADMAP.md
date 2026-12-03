# Roadmap

The rebuild plan, its decisions and its order of work: `docs/PLAN-REBUILD.md`.

## Done
- 2026-12-03: **Step 1** — data out of the page into `data/` (preview at `/next/`), smoke test comparing it with
  the live page, "no figures in code" ratchet, CI. The live page is unchanged.

- 2026-12-03: **Step 2 (part)** — the Quantum Observatory's Q-Day evidence, news and deadlines imported.
- 2026-12-03: **Step 3 (part)** — the clock reads `data/clock.json` (original first), shows motion, Mosca notices.
- 2026-12-03: **Step 4** — the weekly run (`weekly.yml`): collect, extract, verify, second opinion, clock,
  cost cap, kill switch. Tested with stand-in AIs; first real runs started by hand.

- 2026-12-03: **Step 2** — claims register (`data/claims.json`), source checker (no AI), quote finder (AI,
  checked word for word), badges on the page, AIs see confirmed / unconfirmed; every figure out of the code
  (`data/text.json`; the figures baseline is empty).

- 2026-12-03: **Source search and removal** — claims without a checked source are searched for on the web
  (official first) and removed from the page if none is found (`scripts/source-search.mjs`, `next/withdraw.js`).
  Catch-up runs: £3.52 (results lost to a test bug of mine; cost recorded) and £2.29 (60 claims: 29 found a
  checked source, 5 removed, 26 returned to the queue after a fix). The weekly £1 search carries on with the rest.
- 2026-12-03: **Step 5** — threats timeline, vendor and organisation verdicts with history and "Report an error",
  both AIs' Stack gauges (`scripts/opinions.mjs`). Live from the next Monday run; nothing shown until then.
- 2026-12-03: fixed the weekly run's monthly-spend sum (a comment had swallowed it); every AI job now stops at the
  monthly cap; the main reading runs before the catch-up jobs; a run that fails its tests still records its cost.

## Next
- Watch the first scheduled Monday runs (`data/run.json`, the run summary): what is read, held, verdicts, cost.
- Check the removed claims (Sources pane, "Removed claims") once the catch-up has finished; if a whole chart goes,
  decide whether it should stay on the page.
- Fix the known slips: "37 vendors" in the change log (40 records); ML-DSA-65 3,300 vs 3,309 bytes.
- The methodology pane still describes the original clock (Aggressive 2036 / Source-weighted 2038 / Cautious 2041);
  rewrite as "How this works" for the weekly clock.
- **Step 3 rest:** Trends, Stack, Learn and the panes read figures from data; a "What's changed" list on the page
  (from `data/changes.json`); a "How this works" pane; a page notice when a week is skipped.
- `watch.yml` (daily, no AI): fingerprint official pages between runs (the weekly run fingerprints them for now).
- Steps 6 (visitors' own keys) and 7 (switchover) as in the plan.

## Decisions (with dates)
- 2026-12-03 (Stuart): separate code from data and source and validate the data before step 5, so the AIs judge
  from checked evidence. Sites that refuse automated readers stay "blocked" (no archive workarounds).
- 2026-12-03 (Stuart): fully automated, no human judgement; nothing hard-coded; clock shows the original then
  recalculates with motion; Claude and OpenAI; keep the 40 vendors; organisations get the same weekly treatment as
  vendors; "report an error" opens a public GitHub issue; weekly run on Monday; about £10 a month, a little more
  if needed. Keys added to this repo's secrets (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`).

## Waiting on Stuart
- About 170 claims still wait for a source search. December has about £1.80 of the £10 cap left, which the Monday
  runs need, so the search pauses until January and then does about £1 a week (roughly 25 claims a week). To finish
  it in one go costs about £6 more, over the cap: Stuart to say yes or no. Hand-started runs count toward the cap.
