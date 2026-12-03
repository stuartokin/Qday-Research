# Plan: Q-Day Research rebuilt to update itself (absorbing the Quantum Observatory)

Status: **being built.** Written 3 December 2026 with Stuart; Stuart said go the same day (keys added).
Progress: step 1 done (3 Dec 2026). See `docs/ROADMAP.md`.
The hub shows Q-Day as "🔧 Upgrading" and the Quantum Observatory as "Moving to Q-Day" from version 2026-12-03b.

---

## 1. What Stuart asked for (decisions, 3 Dec 2026)

- **One board.** Q-Day Research stays; the Quantum Observatory is retired once this works. Keep Q-Day Research's
  simplicity and look, with the Observatory's capability (agents, sourced evidence).
- **Fully automated, no human judgement.** Agents gather, interpret and publish on their own. Replaces the
  Observatory's "a person confirms anything upward" and "regulatory content never auto-merges" rules; the safeguards
  in §3 stand in for them.
- **Nothing hard-coded.** No figure or year in the page's code. The clock adapts to real signals and intelligence,
  closer or further, from evidence and the best AI opinion, always stated clearly as AI opinion.
- **The clock shows the original, then recalculates**, showing the motion.
- **Stack:** AI opinions, plus visitors may use their own AI keys (the energy-resilience pattern).
- **Threats:** cryptographic attacks, to show the pressure to act now rather than wait.
- **Vendors:** keep the current list (40). AI judges whether each has moved, with clear opinions, always backed by
  source material and kept current.
- **Keep** the Mosca test, the readiness questionnaire and Learn.
- **Scope:** only what affects Q-Day.
- **AI providers:** Claude and OpenAI. **Spend:** about £10 a month, a little higher if needed.
- **Hub:** tell visitors it is under development (done, 2026-12-03b).

## 2. What stays the same

- One page, same look: dark ground, amber = threat, teal = defence, the countdown cards, the bottom tab dock,
  log-scale charts, the existing tabs (Clocks, Trends, Stack, Plan, Threats, Vendors, Learn).
- Mosca test, the three-persona readiness questionnaire (executive, technical, auditor) with its weights and maturity
  levels, the glossary and explainers, the two videos.
- GitHub Pages hosting at `horizonqltd.com/Qday-Research/`; no React, no bundler. The page stays a static site that
  reads data files.

## 3. The rules (go into CLAUDE.md when building starts)

1. **No figures in code.** Every number, year, date, name of a vendor or deadline lives in a data file under
   `data/`, with its source. A test fails the build if the page's script carries data figures.
2. **Every record carries:** source URL, the source's own words (quote), date published, date last checked, who
   produced it (script, or the AI model by name), and a label.
3. **The AI finds and interprets; scripts check.** Any figure, date or quote an AI puts forward must appear word for
   word in the page or paper it cites, fetched by the script in the same run. If not, it is held back (kept in a
   held file, never shown). This is energy-resilience's rule from 4.208 (`sources-watch.yml`, "found automatically,
   not checked by a person").
4. **A source must have been fetched.** An AI may only cite URLs the run actually fetched; invented links are dropped.
5. **Two AIs.** Claude does the work; OpenAI gives an independent second opinion on anything that moves the clock or
   changes a vendor verdict. Rules for disagreement in §5 and §6.
6. **Labels everywhere:** "AI opinion, not checked by a person" with the model names and the date. Scripts' outputs
   say "from [source], checked automatically".
7. **Never edited after publishing.** Clock positions, opinions and verdicts are added to a history; old entries stay.
   Corrections are new entries that say what they correct.
8. **Fetched pages are data, not instructions.** AI replies must fit a fixed JSON shape; anything outside it is dropped.
9. **Scope:** only what bears on Q-Day (see §9).
10. **Kill switch:** every automatic workflow starts with the `switch` job (this repo's `automation.json` and the
    master in stuartokin.github.io).
11. **Personal capacity:** no employer or job title anywhere.

## 4. How it is laid out

```
index.html               the page: markup, styles, script; reads data/*.json; no figures
data/
  signals.json           dated evidence events, each closer / further / no change, with source and quote
  clock.json             the clock's history: every weekly position, the original first, never edited
  estimates.json         resource estimates (qubits needed for RSA-2048, ECC-256), papers and quotes
  capability.json        demonstrated hardware results (qubits, logical qubits, fidelity, error rates), dated
  surveys.json           expert surveys (e.g. Global Risk Institute), dated
  deadlines.json         government and standards timelines (NCSC, NIST, CISA, NSA, EU, ASD …), with wording history
  attacks.json           cryptographic attacks and warnings, with "what it means for Q-Day" lines
  vendors.json           the 40 vendors: products, sources to watch, verdict history, original v3.5 scores
  orgs.json              the organisations list, same treatment as vendors
  stack.json             the six components: AI opinions per week, both models
  learn.json             figures quoted in Learn, and AI-suggested glossary terms
  changes.json           "what's changed" feed, written by the runs
  run.json               last run: date, models, sources fetched, held items, cost this month
  held.json              items that failed checks (not shown on the page; for the log)
agents/
  RULES.md               the standing rules agents follow (adapted from the Observatory's _decisions.md)
  prompts/               one prompt per job (extract, judge vendor, clock opinion, stack opinion, attack note)
  models.json            which Claude and OpenAI models, per job (names live here, never in code)
  sources.json           what to watch: feeds, search queries, pages, vendor pages
scripts/                 fetch, verify (word for word), agree (two AIs), clock, build checks, cost meter
tests/                   smoke and rule tests (Playwright for the page; node for the data and scripts)
.github/workflows/       weekly.yml (agents), watch.yml (plain page checks), ci.yml (tests on every push)
next/                    the preview while building: horizonqltd.com/Qday-Research/next/
docs/                    KNOWLEDGE.md, LESSONS.md, ROADMAP.md, this plan; CHANGELOG.md at the top
automation.json          this repo's kill switch
```

## 5. Page by page

### Clocks
- **Original:** the first entry in `clock.json` is v3.5's own positions (Aggressive 2036, Source-weighted 2038,
  Cautious 2041; July 2026) with v3.5's reasoning, labelled "the original (Q-Day Research v3.5, July 2026)". It is data,
  not code.
- **Signals:** a dated list, newest first, each marked **closer**, **further** or **no change**, with source and quote.
  Examples: a lower resource estimate (closer); a hardware result below expectation or a claim withdrawn (further); a
  new expert survey; a government moving its deadline.
- **AI opinion:** each week Claude and OpenAI separately read the signals and the evidence files and give earliest,
  most likely and latest years, with reasoning in plain words and which signals moved them.
  - Shown side by side: "AI opinion, not a forecast, not checked by a person", both model names, the date.
  - The clock counts down to the range covering both opinions. Where they differ by more than a year, the page says
    so and why.
- **Motion:** a trail from the original to now (a small timeline of positions), an arrow ("6 months earlier than the
  original"), and on each move the signals that caused it ("moved because of [paper], 12 Nov").
- **Steadiness:** a move of more than a year in one week needs both models to agree on the direction; otherwise it
  waits a week and the page says "a larger move is waiting for agreement".
- **Deadlines:** the NCSC 2028 / 2031 / 2035 countdowns and others come from `deadlines.json`.

### Mosca test
- X (how long data must stay secret) and Y (how long migration takes) from the reader, as now; the questionnaire can
  suggest them, as now.
- **Z comes from the live clock** (each scenario). When the clock moves, a reader's result can change: "your answer
  changed because Q-Day moved on [date]".

### Readiness questionnaire
- Kept as it is (questions, options, weights as dials, maturity levels). Questions and weights move from the script
  into `data/` (they are content). Labelled "self-assessment: a guide, not a measurement".
- Recommendations link to current official guidance; the weekly run checks the links still work and still say what
  we quote.

### Trends
- Two series from data: **what is needed** (resource estimates falling: 1 billion → 20 million in 2019 → under
  1 million in 2025 → about 100,000 under qLDPC in 2026) and **what is demonstrated** (capability rising).
- A short AI commentary on what moved this week, labelled.
- Vendor roadmaps may be drawn but are labelled "a company's plan, not a result" and never feed the clock.

### Stack
- The six components (logical qubits, physical scale, error correction, gate fidelity, depth and speed,
  algorithms and software).
- **Measured figures** from `capability.json` and `estimates.json` (for example "8.9× more logical qubits needed").
- **AI opinion per component:** weekly, both models: how far along (the gauge), what changed, why, citing the
  measurements. Labelled; both shown where they differ; a small history of each gauge.
- **Ask with your own key** (§7).

### Plan (governments and standards)
- Timelines per body from `deadlines.json`.
- A plain script checks the official pages weekly (NCSC, NIST, CISA, NSA, EU Commission, ASD, and others added over
  time). Only when a page has changed does the AI read it and propose the new milestones; checked word for word;
  published with the old and new wording side by side and the date.

### Threats (cryptographic attacks)
- **Scope:** attacks on cryptography and warnings about them: quantum and AI cryptanalysis results; evidence of
  harvest-now-decrypt-later; real-world crypto breaks that show how slow migration is (e.g. Zerologon, PKfail,
  Terrapin); government warnings to speed up.
- Each item: what happened, source, date, and an AI line "what this means for Q-Day", labelled.
- A timeline, so the pressure to act now is visible. The current list moves into `attacks.json` with sources; the
  ransomware volume series stays only if sourced.
- **Example this would have caught (1–3 Dec 2026):** Anthropic's four papers on a theoretical quantum attack on the
  lattice maths behind ML-KEM and ML-DSA (a 21-researcher review judged it far from practical; Anthropic lowered its
  long-term confidence), and the NSA telling operators of its most sensitive networks to speed up their migration.
  The message for readers: even the replacement cryptography is not fixed, so start now and build to be able to change
  algorithms again.

### Vendors (the current 40) and organisations
- **Verdict per vendor**, on a fixed scale: **moved forward**, **announced only**, **no change**, **went backwards**,
  **can't tell**, with the quoted evidence (checked word for word), the date and both models.
- **Weekly light pass** (news and feeds that mention the vendor); **monthly full pass** (each vendor's own release
  notes, product documentation, security advisories, standards submissions).
- A change of verdict needs both models to agree; otherwise the old verdict stays with "under review by the AIs".
- **History per vendor**, so the page shows who is moving and who has stalled. v3.5's scores stay as the dated
  original ("Q-Day Research v3.5, July 2026"); new opinions are added after them.
- **Safeguards (named companies):** "AI opinion, not checked by a person" on every verdict; only the vendor's own or
  official sources; never inferred weaknesses, never security detail; a visible "report an error" link (opens a
  GitHub issue or an email).
- **Organisations** (banking, telecoms, defence, health, energy): the same mechanism.

### Learn
- Explainers and glossary stay. Any sentence that quotes a figure reads it from `learn.json` / the evidence files, so
  Learn never goes stale.
- The AI may suggest new glossary terms as news brings them up (for example "structured lattice"), labelled.

### What's changed (new, small)
- A feed of every change the runs made, newest first, each with source and label. Replaces the hand-written
  changelog in the page.

### How this works (new, small)
- Method in plain words, the models used, the last run, what was held back and why (counts), the monthly cost
  against the cap, and the kill switch status.

## 6. The weekly run (`weekly.yml`, Monday early morning UTC)

1. **Switch job** (kill switches).
2. **Collect** (plain scripts): RSS and news feeds (the energy-resilience list as a start, plus security and
   quantum outlets), arXiv and IACR ePrint queries for Shor, resource estimates, lattice cryptanalysis, error
   correction; official pages; vendor pages (monthly). Saved with a fingerprint so unchanged pages are skipped.
3. **Extract** (Claude): new signals, estimates, capability results, attacks, deadline changes, vendor movements; each
   with its quote and URL, in a fixed JSON shape.
4. **Verify** (script): quotes, figures and dates appear word for word in the fetched text; URL was fetched; JSON is
   valid; scope check. Failures go to `held.json`.
5. **Second opinion** (OpenAI): on every item that would move the clock or change a vendor verdict; the agreement
   rules in §5.
6. **Opinions:** clock (both models), stack (both models), "what this means" lines (Claude).
7. **Compute:** clock range, motion, Mosca's Z, multiples for Stack.
8. **Tests:** data and rule tests, then the page's smoke test. Nothing publishes if any fail.
9. **Publish:** commit to `main` (only `data/` files may change; checked), and write the run log.
10. **Cost meter:** tokens and estimated cost by provider; stop early when the monthly cap would be passed.

`watch.yml` (daily, no AI): fingerprints official pages and feeds, so the weekly run knows what changed.
`ci.yml` (every push): tests.

## 7. Visitors' own AI keys (the energy-resilience pattern)

- A card in a small settings panel: provider (Claude or OpenAI), key, model, Test. The key stays in the visitor's
  browser ("this session only" or "remember on this device") and goes only to that provider. Who pays is said plainly.
- **Tasks:** fresh opinion on a Stack component; explain a signal or attack; ask a question about Q-Day.
- **The same rules:** the app supplies every figure; sentences with numbers the AI wasn't given are removed;
  labelled "AI, unverified", naming the model; nothing is saved or sent to us.
- **Later, optional:** a small Cloudflare Worker holding Stuart's keys, with daily caps per person (as
  energy-resilience's sponsored AI, `worker/sponsoredAi.js`). Not needed at the start.

## 8. Cost and switching off

- **What can spend money:** the weekly run (Claude and OpenAI). Ordinary readers cost nothing (opinions are written
  once a week and published as files). Visitors using their own keys pay their own providers.
- **Cap:** £10 a month, warning at 75%, may rise to about £15 if needed (Stuart, 3 Dec 2026). The run stops itself
  before passing the cap and the page says the week was skipped. Real cost reported after the first month.
- **What it can change:** only files in `data/` (checked before every commit).
- **Switch off:** `automation.json` → `"paused": true` here, or the master in stuartokin.github.io. Manual runs still go.

## 9. What comes from the Quantum Observatory, and what doesn't

**Comes across (Q-Day scope):**
- Cryptanalysis and resource-estimate items with their DOIs and quotes; architecture and error-correction items'
  measured figures; the dated `measurements[]` on news.
- The 19 regulatory milestones (NCSC, NIST IR 8547, CNSA 2.0, EU, …).
- Standing questions that bear on Q-Day (architecture pace, outside accelerants, roadmaps).
- The forecast log (`content/forecasts/q-day.md`) as part of the clock's history.
- Lessons and rules worth keeping: a vendor roadmap never moves the clock; date a figure by the paper it comes from,
  not the date an agent checked it; annealers are excluded; three threat tiers (broken outright / weakened not
  broken / not meaningfully threatened); "what this does not hold" boxes.
- Agent machinery ideas (`scripts/agent-io.mjs`, limits computed not typed, JSON repair), rewritten simply.

**Doesn't:** sensing, communications, applications; the galaxy and timeline interface; React and the build chain.

## 10. Order of work (each step tested, previewed at /next/, pushed)

1. **Data out of the page** (no visible change): every hard-coded array becomes a `data/` file; the page reads them;
   smoke tests and the "no figures in code" test; docs (KNOWLEDGE, LESSONS, ROADMAP, CHANGELOG). *About a session.*
2. **Evidence in:** bring the Observatory's Q-Day evidence across; attach sources and quotes to everything; fix known
   slips (the "37 vendors" text against 40 records; ML-DSA-65 3,300 vs 3,309 bytes). *About a session.*
3. **Clock from signals:** the original, signals, the clock calculation, history and motion; Mosca's Z from the clock.
   Opinions seeded by one hand-started run. *About a session.*
4. **The weekly run:** collect, extract, verify, second opinion, publish, cost meter, kill switch. Runs started by hand
   first, then on the schedule. *One to two sessions.*
5. **Threats, then Vendors, then Stack opinions,** each on the weekly run. *One to two sessions.*
6. **Visitors' own keys.** *Part of a session.*
7. **Switchover:** `/next/` replaces the page; hub: remove the badges, Q-Day becomes the lead card, the Observatory card
   goes; the Observatory's address shows a page pointing to Q-Day; its automation stays off; the repo is archived
   (read-only), not deleted. Backup tag or branch first in both repos.

The clock shows real motion only after a few weekly runs; the hub's "Upgrading" badge stays until switchover.

## 11. Tests

- Page: loads on laptop, Fold and phone sizes; no script errors; never wider than the screen; every tab opens; the
  Mosca result uses the clock; labels present on every AI item.
- Data: every record has source, quote, dates and label; no figure in the page's code; held items never appear;
  history entries never change between runs (compared with the last commit).
- Scripts: the word-for-word check over fixed examples (including a planted wrong figure); agreement rules; clock
  steadiness cap; cost stop.

## 12. Waiting on Stuart

Done 3 Dec 2026: keys added, go given.

1. ~~Add two secrets to **this repo** (Settings → Secrets and variables → Actions): `ANTHROPIC_API_KEY` and
   `OPENAI_API_KEY`. Nothing is needed before step 4.~~
2. ~~Say go.~~

## 13. Settled later (3 Dec 2026)

- Organisations get the same weekly treatment as vendors.
- "Report an error" opens a public GitHub issue on this repo.
- The weekly run is on Monday, early morning UTC.
