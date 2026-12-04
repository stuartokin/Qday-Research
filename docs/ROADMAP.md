# Roadmap

The rebuild plan, its decisions and its order of work: `docs/PLAN-REBUILD.md`.

## Done
- 2026-12-04: Version 4.0.2: PDFs dated from their address; points in words; cat/logical points marked. Second deep run
  (£3.15): 12 new items, first Trends point (Alice & Bob, cat qubits), three Plan deadlines, clock moved to Dec 2037.
- 2026-12-04: Version 4.0.1: dates as "8 Jan 2034" everywhere; deep search fixed (page dates, 10 searches, 12
  topics) and run again; Stack bracketed ids accepted.
- 2026-12-04: Version 4.0.0 of `/next/`: Clocks timeline with animation and Mosca on it; version footer; "How this
  works" in the menu; Trends new points and "What's changed" from the weekly run; Plan "Deadline changes since July";
  deep search mode; tablet and Fold in the page tests.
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
- 2026-12-03: **Sources on every tab** — checked-source badges and links on Plan, sizes, Trends, Threats and Learn,
  a row of checked sources under each chart. Second source search with a looser prompt (£1.32): 18 more claims
  found a checked source; 71 removed now (the weekly search carries on).
- 2026-12-03: **Readiness pass** (`scripts/readiness.mjs`): trial on 5 vendors (£0.75): Cloudflare, AWS, IBM and
  Microsoft written, all "in use" agreed by both AIs; Google had nothing that passed the checks. Five a week from
  Monday, each every 90 days.
- 2026-12-03: **Weekly threat search** (one Claude web search a week) and **new vulnerabilities** from NVD and CISA
  KEV (no AI; tested on GitHub: works).
- 2026-12-03: **Weekly takeaways** at the top of each tab, and "How this works". First written on Monday.
- 2026-12-03: fixed the weekly run's monthly-spend sum (a comment had swallowed it); every AI job now stops at the
  monthly cap; the main reading runs before the catch-up jobs; a run that fails its tests still records its cost.

## Next
- **UI, plain English first (approved 4 Dec 2026):** Plan done in 4.1.0 and "In short" on Clocks. Same pattern
  still to do on Trends, Stack, Threats, Readiness and Learn: a key-number strip, one plain sentence, then
  "Explain it" and "Tech details" (no AI assistant: Stuart, 4 Dec 2026). Tool labels keep their names.
- New countries in the race: the weekly run's deadline signals are listed under Global Deadlines; adding a row
  to `data/gantt.json` adds a chip and a race row.
- Watch Monday 7 Dec: the first takeaways, threat search and Readiness week; read `data/held.json` for what the
  checks stopped.
- Google and others with nothing passing in Readiness: look at why (held reasons in `data/readiness.json`).
- Watch the first scheduled Monday runs (`data/run.json`, the run summary): what is read, held, verdicts, cost.
- Check the removed claims (Sources pane, "Removed claims") once the catch-up has finished; if a whole chart goes,
  decide whether it should stay on the page.
- Fix the known slips: "37 vendors" in the change log (40 records); ML-DSA-65 3,300 vs 3,309 bytes.
- The methodology pane's original sections still describe the original clock (Aggressive 2036 / Source-weighted
  2038 / Cautious 2041); "How this works" now sits above them. Rewrite those sections when the Clocks are redesigned.
- **Step 3 rest:** Stack, Learn and the panes read figures from data; a page notice when a week is skipped.
- Plan: the Australia (ASD) card shows only its title when all its milestones were removed; hide an empty card.
- `watch.yml` (daily, no AI): fingerprint official pages between runs (the weekly run fingerprints them for now).
- Steps 6 (visitors' own keys) and 7 (switchover) as in the plan.

## Decisions (with dates)
- 2026-12-04 (Stuart): dates always "8 Jan 2034" or "Jan 2034". Fix the deep search and run it again (about
  £3–4). UI ideas (plainer text, details behind ⓘ, charts that move with the current year) as proposals first.
- 2026-12-04 (Stuart): build all five (Clocks, version 4.0 and footer, How this works in the menu, Trends points and
  What's changed, Plan deadline list), a deep search started by hand, the clock animation and more weight on Mosca;
  optimised for laptop, phone, tablet and the Fold.
- 2026-12-03 (Stuart): raise the monthly cap to £35 and finish Readiness now; back to £10 at switchover.
  Clocks proofs approved.
- 2026-12-03 (Stuart): spend about £6 to finish the source search now; happy to go over budget while building.
  Monthly cap raised to £20 (`agents/models.json`); set it back to £10 at switchover.
- 2026-12-03 (Stuart): separate code from data and source and validate the data before step 5, so the AIs judge
  from checked evidence. Sites that refuse automated readers stay "blocked" (no archive workarounds).
- 2026-12-03 (Stuart): fully automated, no human judgement; nothing hard-coded; clock shows the original then
  recalculates with motion; Claude and OpenAI; keep the 40 vendors; organisations get the same weekly treatment as
  vendors; "report an error" opens a public GitHub issue; weekly run on Monday; about £10 a month, a little more
  if needed. Keys added to this repo's secrets (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`).

## Waiting on Stuart
- **Cap for the rest of December (4 Dec 2026):** £32.41 of £35 spent (two deep runs, Readiness catch-up, two full
  runs, one of which failed its page test and published nothing). About £2.59 is left, so Monday 7 Dec's run will
  stop early when the cap is reached. Raise the cap, or let it run short until 1 Jan.
- **LinkedIn link (4 Dec 2026):** link the preview (`/next/`) or switch over first (plan step 7)?
- UI proofs sent 4 Dec 2026 (Plan tab mock-up on five screens): plain sentence → Explain it → Tech details → Ask AI;
  tab names unchanged (Stuart). Earlier proposals: a plain sentence per section with details behind ⓘ, different layouts per
  device, and every chart's years following today's date (the Threats chart stops at an earlier year).
- Nothing at present.
