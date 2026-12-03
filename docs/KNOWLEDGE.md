# Q-Day Research — how it works

Read `CLAUDE.md`, then `docs/PLAN-REBUILD.md` (the rebuild in progress), then this.

## What the page shows

Seven tabs: **Clocks** (Q-Day countdown against the NCSC 2035 deadline, the Mosca test and the readiness
questionnaire), **Trends** (qubits needed vs built; expert outlook; what's changed), **Stack** (six capability
components), **Plan** (regulator milestones, global deadlines, NCSC plan, NIST standards, key sizes),
**Threats** (cryptographic vulnerabilities and attacks), **Readiness** (40 vendors and the end-user organisations),
**Learn** (eight interactive steps). A ⋮ menu opens drawer panes: tour, intro video, share, copy link, glossary,
change log, author, reference and sources (methodology, estimate, evidence, HNDL, vendor methodology).

## Two versions side by side (until switchover)

| Path | What | Files |
|---|---|---|
| `/` (live) | v3.5, everything in one file | `index.html` |
| `/next/` (preview) | the rebuild | `next/index.html` (markup, styles, a small loader), `next/app.js` (behaviour), `data/*.json` |

**The loader** (inline at the bottom of `next/index.html`) reads `data/manifest.json`, fetches every file listed
and sets each as a global of the given name (`model`, `vendors`, `orgs`, `assess` …), then loads `app.js`. If the
data can't load it shows a plain message. `<html data-data="../data/">` says where the data is (`data/` after
switchover) and `data-ver` is added to `app.js?v=` so phones fetch a fresh copy.

**`data/` (step 1, 3 Dec 2026)** holds v3.5's data exactly as it was in the page, one file per old constant
(`model.json` has scenarios, targets, NCSC milestones, components, regulations, changelog and sources;
`collapse.json` the trend curves; `vulns.json`, `attacks.json`; `vendors.json`, `orgs.json`; `assess.json`,
`levels.json`, `rec-topics.json`; `glossary-terms.json`; Learn's `mg-fw`, `mg-pr`, `const-data`, `cycle-data` …).
Step 2 reshapes these into the plan's files (§4), each record with source, quote and dates.

**No figures in code (done 3 Dec 2026).** Sentences that carry figures live in `data/text.json`: `panes` (the
reference drawer; `{{name}}` is filled with a live value by `PV` in `app.js`), `html` (an element in the markup
marked `data-t="key"` is filled from here by the loader before `app.js` starts) and `strings` (read with
`TX('key')` in `app.js`). `tests/figures.js` now fails on any figure written into the code; the baseline is empty.

How `data/` was made: a one-off script parsed v3.5's script with the TypeScript parser, took every top-level
`const` whose value was a plain literal (not UI state, icons or settings: `NS`, `sunI`, `moonI`, `linkIcon`,
`INTRO_*`, `VOL_PER_DOT`, `atkOff`, `catOff`, `vendOff`, `personaLbl`, `aAns`, `aW` stayed), wrote it as JSON and
removed it from the code. `recTopics` referred to the link list `G`, so it was stored with the links filled in.

## The clock (step 3, 3 Dec 2026)

`data/clock.json` is the clock's history, never edited: `positions[0]` is the original (v3.5's three dates and
texts, 16 Jul 2026); each weekly run may append one position. The page uses the last position for the three
scenarios and Mosca's test, and `#motion` (clocks tab) shows how far the most likely date has moved from the
original, the trail of changes, both AIs' opinions and the signals behind the move. Mosca remembers your last
answer for each input (`localStorage` `qday_mosca`) and says when Q-Day moving changed it (`#moscaMoved`).

How two opinions become a position: `scripts/clock.mjs` (`combine`). The range covers both AIs; most likely is the
midpoint; a move of more than `rules.maxMonthsWithoutAgreement` (12) months on any date needs both AIs to move that
way by more than that, otherwise it moves 12 and says the rest is waiting; order is kept. One missing or invalid
opinion (format, order, earliest in the past, latest over 60 years, no reasoning) and the clock waits a week.

`data/signals.json`: dated evidence (closer / further / none / disputed) with source, quote, both AIs' views and a
label. `data/evidence/` and `data/deadlines.json`: the Quantum Observatory's Q-Day evidence (38 items, 70 news,
19 deadlines), imported once by `scripts/import-observatory.mjs` (3 Dec 2026), labelled as imported.

## Claims and source checks (step 2, 3 Dec 2026)

**`data/claims.json`** lists every factual claim in `data/` in one shape (501 at first): `id` (file + path into the
data file, e.g. `vendors.json:[0].crypto`), `label`, `kind` (fact, or assessment = the site's own score or
judgement, shown as opinion), `origin`, `text`, `figures`, `sources[]` (url, title, quote, who found the quote,
date checked, status, note) and the claim's `status` (its best source's). Statuses and their wording: top of
`scripts/claims.mjs`. The page's own data files keep their shapes; `scripts/claims.mjs` has one rule per file saying
which field is the claim and which is its source, and rebuilds the register keeping checks for unchanged words
(changed words go back to "unchecked").

**`scripts/sources-check.mjs`** (no AI, every week and in hand-run mode `sources`): reads every source once (pages,
PDFs through `pdfjs-dist`, NIST vulnerability records through NIST's official data service), checks each stored
quote is still there word for word and which of the claim's figures appear. Sites that refuse automated readers are
marked "blocked", not "broken"; we do not get round a refusal (no archive copies; decided 3 Dec 2026).

**`scripts/claims-backfill.mjs`** (Claude, capped; every week up to £1, by hand mode `quotes` with a budget): for
claims without a quote it picks the likeliest passages from each source (word and figure overlap, no AI), asks
Claude for exact supporting words, and `assess` checks them word for word. Claude saying "partly" is never shown as
confirmed. A source searched once is not asked again unless its text changes. First run (3 Dec): 260 claims, £1.69:
24 confirmed, 190 partly, 88 no supporting words found.

**On the page:** vendor, organisation, attack, vulnerability and stack details show a badge per claim (`chk()` in
`app.js`) with the checked quote; the Sources pane explains the checks with counts (`chkSummary()`).
**For the AIs:** the clock prompt marks each piece of evidence "source confirmed", "partly" or "UNCONFIRMED"
(`sourceMark` in `weekly.mjs`); `agents/RULES.md` rule 9 says not to rest an opinion on unconfirmed evidence alone.

## The weekly run (step 4, 3 Dec 2026)

`.github/workflows/weekly.yml`, Mondays 05:17 UTC, or by hand (Actions → Weekly run → Run workflow; mode `full`,
`dry` = everything but publish, `collect` = only list what would be read, no AI, no cost).

1. **Switch job**: `automation.json` here and the master in stuartokin.github.io (scheduled runs stop if paused).
2. **Collect** (`scripts/weekly.mjs` → `collect`, `scripts/text.mjs`): the feeds in `agents/sources.json` (arXiv,
   IACR ePrint, NCSC, NIST, security and quantum news), items since the last run that match `scope` and were not read
   before (`data/watch.json` `seen`), up to `maxItems`; each page fetched as plain text. Official `pages` are
   fingerprinted; one that changed since last week is read too. Items with no date are skipped.
3. **Extract** (Claude, `agents/prompts/extract.md` + `agents/RULES.md`): up to two items per document, in a fixed
   JSON shape (`SCHEMA.extract`): title, summary, direction, kind, an exact quote, the figures used, topics.
4. **Verify** (`scripts/verify.mjs`, no AI): the document was fetched this run; the quote is in it word for word
   (spaces, quote marks, dashes and case evened out); every number in the figures, title and summary is in it;
   direction and kind from fixed lists. Failures go to `data/held.json` with the reason, never to the page.
5. **Second opinion** (OpenAI, `prompts/second.md`) on each item that passed: out of scope or unsupported → held;
   a different direction → the signal is published as `disputed`, naming both views. If OpenAI fails, the item is
   held and the document is read again next week.
6. **Clock** (both AIs, `prompts/clock.md`) when there is new evidence, or on the first run: each gets the original,
   the present position, the evidence and the last year's signals; `combine` makes the new position.
7. **Write** (append only): `signals.json`, `clock.json`, `held.json`, `changes.json` ("what's changed"),
   `watch.json`, `run.json` (each run: what was read, found, held, models, cost, notes).
8. Workflow checks only `data/` changed, runs the page tests, then commits to `main`; Pages publishes.

**AI calls** (`scripts/ai.mjs`): Claude through Anthropic's SDK (`@anthropic-ai/sdk`, in `scripts/package.json`)
with structured output and the refusal fallback; OpenAI through its Responses API with a strict JSON schema; if
OpenAI's newer model needs organisation verification, its fallback model is used and named. Models and prices in
`agents/models.json`. **Cost meter**: before every call the worst case is added to the month's spend so far
(`run.json`); if that would pass `capGBP` the run stops and says the week was skipped. Warning over `warnAt`.

**Testing it** without cost: `cd scripts && npm test` runs a whole week with stand-in AIs (verify rules, a planted
wrong figure, disputes, bad clock opinions, duplicates, the cost cap, strict answer shapes). The sandbox used to
build it cannot reach the feeds; the first real test is a hand-started run on GitHub.

## Tests

`scripts/*.test.mjs` (the weekly run, above). `tests/` (see its README): `clock.test.mjs` (combining rules),
`smoke.js` (both versions, laptop and phone, every tab and pane; `/next/` reads word for word like `/` when given
the original clock; `/next/?live` on the real data; a made-up moved clock), `figures.js` (no new figures in code). CI: `.github/workflows/ci.yml` on every push.

## Hosting

GitHub Pages from `main`, repo root, at `https://horizonqltd.com/Qday-Research/` (capital letters matter: Pages
addresses are case-sensitive). `.nojekyll` so files are served as they are. Videos `QDayDemo.mp4`,
`QDayIntro.mp4` sit at the root; `/next/` points to them with `../`.
