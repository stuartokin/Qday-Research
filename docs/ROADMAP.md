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

## Next
- Watch the first scheduled Monday runs (`data/run.json`, the run summary): what is read, held, cost.
- **Unconfirmed claims:** 88 with no supporting words in their own sources and 94 with no source at all (Trends
  curves, GRI survey points, ransomware counts, methodology sentences). Next: an AI search for a source for each,
  checked word for word by the script, or the claim is reworded or removed (Stuart to decide which).
- Fix the known slips: "37 vendors" in the change log (40 records); ML-DSA-65 3,300 vs 3,309 bytes.
- The methodology pane still describes the original clock (Aggressive 2036 / Source-weighted 2038 / Cautious 2041);
  rewrite as "How this works" for the weekly clock.
- **Step 3 rest:** Trends, Stack, Learn and the panes read figures from data; a "What's changed" list on the page
  (from `data/changes.json`); a "How this works" pane; a page notice when a week is skipped.
- `watch.yml` (daily, no AI): fingerprint official pages between runs (the weekly run fingerprints them for now).
- Steps 5–7 as in the plan.

## Decisions (with dates)
- 2026-12-03 (Stuart): separate code from data and source and validate the data before step 5, so the AIs judge
  from checked evidence. Sites that refuse automated readers stay "blocked" (no archive workarounds).
- 2026-12-03 (Stuart): fully automated, no human judgement; nothing hard-coded; clock shows the original then
  recalculates with motion; Claude and OpenAI; keep the 40 vendors; organisations get the same weekly treatment as
  vendors; "report an error" opens a public GitHub issue; weekly run on Monday; about £10 a month, a little more
  if needed. Keys added to this repo's secrets (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`).

## Waiting on Stuart
- Nothing at present.
