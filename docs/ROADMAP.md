# Roadmap

The rebuild plan, its decisions and its order of work: `docs/PLAN-REBUILD.md`.

## Done
- 2026-12-06: **5.11.3–5.11.4** tour says each sentence once; the first tour after a refresh warms the voice up
  silently first (Edge replayed its first sentence). Confirmed fixed by Stuart in Edge, 6 Dec 2026.
- 2026-12-06: **5.11.2** author pane (LinkedIn feedback and the HorizonQ hub, standard wording); tour voice fixes
  (opening line once, decimals whole, "AI models"). Quantum Observatory card removed from the hub and all its
  workflows disabled; its site stays online.
- 2026-12-05: **5.11.0** persona questions rewritten from a review against specialists' frameworks (Exec 4,
  Technical 8, Auditor 6), with "Don't know", "Why we ask" and three new actions.
- 2026-12-05: **5.10.0** Your exposure redesigned (Stuart chose option A with the deadline ring, quick check folded
  into the timeline, Clocks left alone): one live result with an animated timeline beside the questions.
- 2026-12-05: **5.9.2–5.9.5**: the tour's voice works in Stuart's Edge (Sonia, spoken as the energy app; Voice list on
  the tour bar; failing voice hands over; `voicetest.html`). **5.9.3** Your exposure: question cards fit their box and
  are numbered once, Mosca Y starts at the years to the NCSC deadline (as the Clocks headroom), clearer wording.
- 2026-12-05: **5.9.1** and the **rewording pass**: 175 claims reworded to say no more than their sources (two runs,
  £5.87 + £7.89); 72 left as they were (the second AI did not agree or no passage supported them). Confirmed claims
  140 → 314; partly checked 262 → 88. Clock cards side by side on tablets; header fits 661–860 px. Restore mode
  (publish a failed run's kept data, no AI). Live site reachable from sessions (stuartokin.github.io and
  horizonqltd.com allowed in the Default environment, 5 Dec 2026).
- 2026-12-04: **5.8.0**: after the expert review: quarters and a monthly clock (preprints capped at 3 months), Q-Day
  definition beside the clock, Mosca headroom by data lifetime, two Threats stories, CNSA 2.0 label, ransomware tracker
  note, disclaimer on the share image, Readiness gate with right of reply, "rests on" line per tab, quote finder run.
- 2026-12-04: **5.7.0**: one Plan chart (deadlines vs Q-Day, by country, with hover); full screen for every chart;
  Trends "All"; ransomware volume as two shades (FBI complaints; leak-site victims), sourced through the research.
- 2026-12-04: **5.6.0**: Threats review (key above the chart, tiles first, one sortable list opening the side
  panel, taller phone chart, labels back, Q-Day sentence, product names for new records, ransomware layer only with
  three checked years plus a research task to find them).
- 2026-12-04: **5.5.0** (Stage 4 code): research through the weekly run; new countries join the Plan race,
  promised vs delivered and post-quantum traffic on Trends, once checked data arrives (first run dispatched by hand).
- 2026-12-04: **5.4.0** (Stage 3): serious flaws kept for good with a "new" ring; New this month and year filters;
  reported attacks from the weekly reading; tap a point for the panel; score age and the vendor re-score; weekly
  share image.
- 2026-12-04: **5.2.0** (Clocks tidied, persona check, side panel, Threats layout, page text size) and **5.3.0**
  (guided demo with browser voice; hub card video re-recorded from it).
- 2026-12-04: Version 4.0.2: PDFs dated from their address; points in words; cat/logical points marked. Second deep run
  (£3.15): 12 new items, first Trends point (Alice & Bob, cat qubits), three Plan deadlines, clock moved to Dec 2037.
- 2026-12-04: Version 4.0.1: dates as "8 Jan 2034" everywhere; deep search fixed (page dates, 10 searches, 12
  topics) and run again; Stack bracketed ids accepted.
- 2026-12-04: **Version 5.1.0:** clocks first with rings, gauge and an opening animation on every visit;
  interactive charts with a side panel; new tab Your exposure (quick and fuller checks). Decisions (Stuart, 4 Dec
  2026): layout A, animate every visit, tab named "Your exposure", both checks, Learn into the menu on phones.
- Next: new demo video once Stuart is happy with the look.
- 2026-12-04: **Version 5.0.0 — switchover (plan step 7).** The rebuild is the main page; `/next/` forwards;
  v3.5 archived at `/v3/`. Ticker, header Q-Day chip, Plan per country, Readiness by sector. Hub: Q-Day is the
  lead card, badges removed.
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
- **Partly checked claims (88) and 72 claims the rewording left as they were** (`data/reword.json` → notDone, with
  the reason). Most failed because the second AI judged a sentence unsupported by its quote. Next: better sources for
  these (mode `search`), or a person's read. Re-running `reword` retries only claims not yet reworded.
- **Rewording dropped some true detail** where the cited page did not carry it (e.g. Oracle's JDK 24 ML-KEM/ML-DSA,
  JEP 496/497; the healthcare finding that no hospital group has announced a programme, which is the site's own
  analysis). Ask Stuart whether such findings should come back as labelled assessments.
- **Test rig against the live site:** `tests/smoke.js` has no `--url`; a separate live check was run on 5 Dec 2026.
  Add a `--url` option so every release is checked on horizonqltd.com after it deploys.
- **Right of reply (5.8.0):** replies arrive as GitHub issues titled "Vendor right of reply: …". Nothing answers them
  automatically: read each, check the source, then run mode `readiness` or `rescore` for that vendor.
- **Clock:** next monthly review on or after 1 Jan 2027 (the weekly run notes it until then).
- **Ransomware volume (5.7.0, 4 Dec 2026):** tasks `ransom-fbi` (IC3 annual reports 2019–2025, PDFs) and
  `ransom-leak` (Emsisoft's yearly reports, RansomLook.io counts) dispatched by hand on 4 Dec; each shade appears
  once three years are checked. First run (£0.26): leak-site 2023–2025 (5,422 / 6,034 / 8,835) and FBI 2019, 2021–2023;
  FBI 2020, 2024 and 2025 sit in table rows without the year, so `yearInUrl` lets a report's own year count (rerun the
  same day). If the IC3 PDFs cannot be read, the FBI's press releases are the fallback.
- **Stage 4 results (first research run, 4 Dec 2026, £0.88 after a £0.80 run that failed one page test):** France
  (2027, 2030) and Singapore (2027, 2031, 2035) joined the Plan race. Canada found only its 2035 milestone and
  Germany only 2030 milestones (two different years are needed), Japan found nothing (no lead page) and India's PDF
  could not be read. Better lead pages for these in `agents/research.json` would fill them. IBM 11, Google 3,
  Quantinuum 5 items; Cloudflare traffic 2% (Apr 2024) to over 50% (Oct 2025). Tasks repeat monthly.
- **Readiness:** 23 of 40 vendors still have no checked sentences; the Readiness pass will not retry them for 90
  days (`everyDays`). The re-score did the 17 that have them (£0.72; two with a disputed part kept).
- **UI, pictures first:** done in 4.2.0 for Clocks, Trends, Stack, Plan, Threats and Readiness (Stuart, 4 Dec 2026:
  "go for it all in one go"). Still to do: Learn; a "what if" slider on Trends; Explain it / Tech details layers on
  the other tabs' key numbers; the Clocks counters could become a compact strip.
- New countries in the race: the weekly run's deadline signals are listed under Global Deadlines; adding a row
  to `data/gantt.json` adds a chip and a race row.
- Watch Monday 7 Dec: the first reported attacks (diamonds) and five weekly re-scores; the first takeaways, threat search and Readiness week; read `data/held.json` for what the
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
- 2026-12-06 (Stuart): cost cap back to £10 from January; December keeps £60 (`capByMonth` in agents/models.json, ends by itself).
- 2026-12-06 (Stuart): Quantum Observatory: no card, no workflows; keep its site online (he may come back to it).
- 2026-12-05 (Stuart): take all the question-review recommendations and both extras ("Don't know", "Why we ask").
- 2026-12-05: Your exposure: option A (live result beside the questions) with the deadline ring; the quick Mosca
  test lives in the timeline (drag the bars); the Clocks tab does not show the personal deadline (Stuart).
- 2026-12-04 (Stuart): from the review, do 1 (calmer clock), 2 (two Threats stories), 4 (Mosca headroom), 7 (more
  confirmed claims, say which tabs rest on judgement) and 8 (small fixes); not 3, 5 or 6. Not concerned about
  cryptocurrency. Vendor scores hidden until the reader accepts they are AI-managed, with a right of reply.
- 2026-12-04 (Stuart): go ahead with Stage 3; Stage 4 through the weekly run. One-off re-score of all vendors capped
  at £5.
- 2026-12-04 (Stuart): do all of stages 1–4 and suggestions 1–10; keep the conference intro video; browser voice is
  fine for the demo. Welcome on first visit only; new flaws kept when CVSS ≥ 9 or in CISA KEV.
- 2026-12-04 (Stuart): dates always "8 Jan 2034" or "Jan 2034". Fix the deep search and run it again (about
  £3–4). UI ideas (plainer text, details behind ⓘ, charts that move with the current year) as proposals first.
- 2026-12-04 (Stuart): build all five (Clocks, version 4.0 and footer, How this works in the menu, Trends points and
  What's changed, Plan deadline list), a deep search started by hand, the clock animation and more weight on Mosca;
  optimised for laptop, phone, tablet and the Fold.
- 2026-12-03 (Stuart): raise the monthly cap to £35 and finish Readiness now; back to £10 at switchover.
- 2026-12-04 (Stuart): raise the monthly cap to £45.
- 2026-12-04 (Stuart): raise the cap to £60 for December (the reword run used up £45).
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
- **Article (Dec 2026):** pack sent 4 Dec, updated 5 Dec (Stuart's NCSC quote in, new `3b-exposure.png`, video shot
  29–37 s re-cut to the new Your exposure). Still needs DJ's cover image (or keep the text card). Posting: Tue 8 Dec
  08:00 UK; video Wed 9 Dec noon.
- **Healthcare and similar findings lost in the rewording:** bring back as labelled assessments? (asked 5 Dec 2026)
- **LinkedIn link:** done by switching over; link https://stuartokin.github.io/Qday-Research/.


- **Sector trends:** need the weekly run to re-score sectors over time (no history yet).
- UI proofs sent 4 Dec 2026 (Plan tab mock-up on five screens): plain sentence → Explain it → Tech details → Ask AI;
  tab names unchanged (Stuart). Earlier proposals: a plain sentence per section with details behind ⓘ, different layouts per
  device, and every chart's years following today's date (the Threats chart stops at an earlier year).
- Nothing at present.
