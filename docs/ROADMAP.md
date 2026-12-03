# Roadmap

The rebuild plan, its decisions and its order of work: `docs/PLAN-REBUILD.md`.

## Done
- 2026-12-03: **Step 1** — data out of the page into `data/` (preview at `/next/`), smoke test comparing it with
  the live page, "no figures in code" ratchet, CI. The live page is unchanged.

- 2026-12-03: **Step 2 (part)** — the Quantum Observatory's Q-Day evidence, news and deadlines imported.
- 2026-12-03: **Step 3 (part)** — the clock reads `data/clock.json` (original first), shows motion, Mosca notices.
- 2026-12-03: **Step 4** — the weekly run (`weekly.yml`): collect, extract, verify, second opinion, clock,
  cost cap, kill switch. Tested with stand-in AIs; first real runs started by hand.

## Next
- Watch the first scheduled Monday runs (`data/run.json`, the run summary): what is read, held, cost.
- **Step 2 rest:** source, quote and dates on every record; "37 vendors" (40 records); ML-DSA-65 3,300 vs 3,309;
  shrink `tests/figures-baseline.json`.
- **Step 3 rest:** Trends, Stack, Learn and the panes read figures from data; a "What's changed" list on the page
  (from `data/changes.json`); a "How this works" pane; a page notice when a week is skipped.
- `watch.yml` (daily, no AI): fingerprint official pages between runs (the weekly run fingerprints them for now).
- Steps 5–7 as in the plan.

## Decisions (with dates)
- 2026-12-03 (Stuart): fully automated, no human judgement; nothing hard-coded; clock shows the original then
  recalculates with motion; Claude and OpenAI; keep the 40 vendors; organisations get the same weekly treatment as
  vendors; "report an error" opens a public GitHub issue; weekly run on Monday; about £10 a month, a little more
  if needed. Keys added to this repo's secrets (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`).

## Waiting on Stuart
- Nothing at present.
