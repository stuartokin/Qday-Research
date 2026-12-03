# Roadmap

The rebuild plan, its decisions and its order of work: `docs/PLAN-REBUILD.md`.

## Done
- 2026-12-03: **Step 1** — data out of the page into `data/` (preview at `/next/`), smoke test comparing it with
  the live page, "no figures in code" ratchet, CI. The live page is unchanged.

## Next
- **Step 2** — evidence in: reshape `data/` into the plan's files with source, quote and dates on every record;
  bring the Quantum Observatory's Q-Day evidence across; fix "37 vendors" (40 records) and ML-DSA-65 3,300 vs 3,309.
- Steps 3–7 as in the plan.

## Decisions (with dates)
- 2026-12-03 (Stuart): fully automated, no human judgement; nothing hard-coded; clock shows the original then
  recalculates with motion; Claude and OpenAI; keep the 40 vendors; organisations get the same weekly treatment as
  vendors; "report an error" opens a public GitHub issue; weekly run on Monday; about £10 a month, a little more
  if needed. Keys added to this repo's secrets (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`).

## Waiting on Stuart
- Nothing at present.
