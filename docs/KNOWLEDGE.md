# Q-Day Research — how it works

Read `CLAUDE.md`, then `docs/PLAN-REBUILD.md` (the rebuild in progress), then this.

## What the page shows

Seven tabs: **Clocks** (Q-Day countdown against the NCSC 2035 deadline, the Mosca test and the readiness
questionnaire), **Trends** (qubits needed vs built; expert outlook; what's changed), **Stack** (six capability
components), **Plan** (regulator milestones, global deadlines, NCSC plan, NIST standards, key sizes),
**Threats** (cryptographic vulnerabilities and attacks), **Readiness** (40 vendors and the end-user organisations),
**Learn** (eight interactive steps). A ⋮ menu opens drawer panes: tour, intro video, share, copy link, glossary,
change log, author, reference and sources (methodology, estimate, evidence, HNDL, vendor methodology).

## The page and the archive (switchover 4 Dec 2026, version 5.0.0)

The rebuild is now the main page (files at the root: `index.html`, `app.js`, `dash.js`, `dash.css`, `dates.js`,
`withdraw.js`). `next/index.html` only forwards to `../`, keeping `?tab=`. The old v3.5 page is at `v3/index.html`
with an Archived banner. The table below is the history of how the two ran side by side; read `next/x` as `x`.

### Before switchover: two versions side by side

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

### The timeline, the animation and Mosca (4 Dec 2026, version 4.0.0)

`#qAnswer` (one sentence: most likely Q-Day and its distance from the NCSC deadline) and `#qTimeline` sit above
the three scenario cards. `drawTimeline(mode)` in `next/app.js` draws an SVG sized to its container (narrow layout
below 600 px: short labels, the Q-Day label lifted above the NCSC one when they would collide): axis from this
year, Today, NCSC, the estimate range, a ghost at the original date, the Q-Day marker, the headroom bar, and,
once the reader has used Mosca (`localStorage` `qday_mosca_set`), their X+Y as a bar from today, green up to Q-Day
and red past it. `playClock(force)` chooses the full animation (first visit, or `clockNow.date` differs from
`localStorage` `qday_seen`), the short one, or none (`prefers-reduced-motion`). It runs when the welcome closes or
the Clocks tab opens; "Replay" forces the full one. All words: `tl*`, `moscaCta`, `tourMosca` in `data/text.json`.

### Version and footer

`appVersion` and `appVersionDate` in `data/text.json` (bump on every release of `/next/`). Every tab ends with
`.verfoot`: the version, the date of the latest run in `data/run.json` (read by the page after it starts) and the
personal-capacity line. The change log pane opens with `applogVersion`.

### New evidence on Trends and Plan

The weekly run's extraction may offer a data point with an item (`point`: qubits-required for rsa-2048 or ecc-256,
or qubits-built): `checkPoint` (scripts/verify.mjs) keeps it only if the number is in the quote and the year is in
the quote or is the document's year; the second AI must agree (`point_ok`). The item stands either way. Trends
draws signals with a point as diamonds (required ones only for the chosen target) and lists estimate, hardware,
survey and attack signals first in "What's changed"; Plan lists deadline signals since `newSince` in `#planNew`.

### Dates

Every date on the page reads "8 Jan 2034" or "Jan 2034". `next/dates.js` (loaded before everything else):
`fmtDay`, `fmtMonth`, `niceDateStr` (rewrites 2034-01-08, 2034-01, January 8, 2034, 8th January 2034, January
2034 and "Sept") and `niceDates(root)`, which `app.js` runs on the page at start and on everything added later (a
MutationObserver). It leaves alone `q`, `blockquote`, `a`, `code` and `[data-verbatim]`: quotes checked word for word
and source titles stay exactly as published. Model names such as gpt-5-2025-08-07 are not dates and are untouched.
The AIs are asked for the same format (RULES.md rule 11).

### Plain English first, then layers (4 Dec 2026, version 4.1.0)
- Pattern Stuart approved: key numbers, one plain sentence, then two buttons, "Explain it" and "Tech details"
  (`layerBox` / `layerToggle` in `next/app.js`). All the old detail stays underneath. New blocks carry class `ai5`
  so the compare-with-live test skips them. Every word is in `data/text.json` (keys `plan*`, `rg*_<code>`, `is*`).
- Plan top (`buildPlanTop`, `buildRace`, `drawRace`, `raceCard`): tiles and sentence from the UK row of
  `data/gantt.json` and the live clock; the race has one row per `gantt.json` row, so a new country there gets a chip,
  a row and a card (give it `rgName_`, `rgPlainName_` and `rgExplain_` strings).
- Clocks ends with "In short" (`buildInShort`): Q-Day from the clock, crossover year from the Trends roadmap,
  UK deadline and plan year, number of flaws on the Threats chart.
- Dates on charts: `NOW_Y` (today as a fractional year), `QWIN` (clock earliest, latest, likely), `yearTicks`,
  `todayLine`. No chart may type a year for "now" or for the Q-Day band; `smoke.js` checks each dated chart reaches
  the current year with a Today line.

### Version 5.5.0: research (Stage 4) — `scripts/research.mjs`, `agents/research.json`
- Tasks: `kind` plan (region, body), roadmap (company) or metric (company); `hosts` (the only sites read),
  `urls` (lead pages), `search` (used only if the leads give nothing). Each task at most every `everyDays` (28).
- Per page: Claude (`research.md`, schema per kind) → `checkFound` (quote on the page word for word; plan year and
  roadmap year in the quote, or a delivered item's year is the page's year; figures in the quote; a share needs a
  % in the quote) → OpenAI (`research-check.md`, agree per item). Kept items carry `url`, `title`, `date`, `by`.
- A plan task with two or more milestones in different years becomes a gantt row (`ganttRow`: `auto: true`,
  `checked`, marks with `quote`, `url`); `mergeGantt` replaces only auto rows. `claims.mjs` registers the marks with
  their quotes. If a month finds nothing, the earlier items are kept.
- Page: `cleanAutoGantt()` (app.js) strips markup from auto rows; `showGanttInfo` shows the quote and `rgAuto`.
  Region names: `rgName_XX`, `rgPlainName_XX`, `rgWho_XX` in text.json. Trends: `drawPvd`, `drawPqt` in dash.js
  (only when `research.tasks` has data); `rsItem` builds the side-panel items.
- Mode `research` in the workflow runs every task (`--all`) at the budget given; the full run does those due.

### Version 5.9.0: the rewording pass — `scripts/reword.mjs`, mode `reword`
- **Why:** most "partly checked" claims say more than their sources (extra detail, our own judging words, several
  facts or papers in one claim). Searching for more quotes did not help (4 Dec 2026), so the claims are rewritten to
  say no more than their sources.
- **Which:** fact claims that are `partial` or `quote-missing` and whose words can be written back
  (`editable(c, data)`): plain string fields (vendors `prod`/`crypto`, orgs `what`, attacks `method`/`impact`, vulns
  `affects`/`desc`, evidence `claim`, deadlines `what`, model `ncsc[].info`, const/cycle/mg-fw `d`, rec-topics `t`,
  plain `text.json` strings), regulation milestones and gantt marks after their fixed start (`"2030: "`). Page HTML in
  `text.json`, Stack components, sizes and Trends points are not (23 claims). Order: `ORDER` (vendors first).
- **How:** Claude (effort `reword.effort` in `agents/models.json`, four claims a call) gets each claim and passages of
  its own sources (`passages` from claims-backfill) and returns sentences ("parts"), each with a source number and
  an exact quote, plus what it left out. `checkRewrite` (the script): quote on the whole page word for word, every
  figure and every name or version containing a digit in the sentence also in its quote, no markup, not much longer
  than the original, a fixed start's figures in some quote. Then OpenAI (`agents/prompts/reword-check.md`) judges
  each sentence against its quote and whether the whole misleads against the original. Any failure: one more try with
  the reasons; a second failure leaves the claim as it was (listed in `data/reword.json` `notDone`).
- **Writing back:** `apply` writes the new words into the data file (each file keeps its indentation), the register
  is rebuilt, and `attach` gives the claim `parts` (text, url, title, quote, quoteBy, status, checked), `partsHash`
  and `reworded`. `claimStatus` treats a claim whose parts are all confirmed for its present words (`partsHash ===
  textHash`) as confirmed. `sources-check.mjs` re-checks every part's quote weekly (temporary failures keep the last
  good result, as for sources). `data/reword.json` keeps before, after, left out and the parts, newest first.
- **Page:** `chk()` shows each part's quote and link ("each sentence against its own source"), and "Reworded on …";
  `bestSrc` returns the first part for tips.
- **Cost:** about £0.02–0.04 a claim. Run by hand: mode `reword`, budget, optional `only` = data files.

### Version 5.8.0: after the expert review
- **Clock cadence** (`scripts/clock.mjs`, `scripts/weekly.mjs` step 4): `reviewDue(positions, today, rules)` says
  whether `rules.minDaysBetweenReviews` (28) have passed since the last `kind: 'ai'` position; if not, the run notes
  the next review date and keeps the week's signals for it. A review sees every signal since the last AI position
  (`fresh`), each marked "(preprint)" where `isPreprint(url)` (arXiv, IACR ePrint, SSRN, bioRxiv, ResearchGate,
  preprints.org). `strongEvidence(fresh)` is true when any is a `hardware`, `estimate` or `attack` signal not on a
  preprint server; otherwise `combine(…, {strong:false})` caps every axis at `rules.weakEvidenceMonths` (3). Tests in
  `scripts/weekly.test.mjs`.
- **Quarters**: `fmtQ` (app.js, wording `qFmt`) for clock dates only; `fmtYM` stays for months of data (pq traffic,
  score dates). `scripts/share-image.mjs` `ym` writes quarters too. The takeaways prompt asks for quarters.
- **Q-Day definition** `#qDef` (`qDef` in text.json), placed after `#scenWrap` (heroBuild moves it with the controls);
  the cadence line `.mcad` (`clockCadence`) in `#motion`.
- **Mosca headroom**: `mosLives()` (app.js) = (Q-Day − NCSC deadline) − each lifetime in `hLives` ("5 10");
  `setBuffer` writes `#bufLives` under the headroom note (`hLivesHead`, `hLife`, `hLifeOk`, `hLifeLate`).
- **Threat stories**: `thF.story` ('both' by default), `thStoryOf(x)` ('hard' when `x.story==='hard'`, else
  'crypto'), `thOk` filters by it; `setThStory(s)` updates the buttons `#thStory`, the sentence `#thWhy`
  (`thWhy_both|crypto|hard`), the chart, lists and year strip, and turns ransomware attacks on for 'hard'/'both'.
  The haze and its key show only when `volShown()` (not off, has data, story not 'crypto'). New records from NVD have
  no story, so count as cryptographic.
- **Readiness gate**: `vendGate()`/`vendOpen()`/`vendAccept()` (app.js); sessionStorage `qdVendGate`; while gated,
  `#view-vendors.gated` hides every child but `.vhead`, `.vdesc`, `.aidisc` and `#vGate` (dash.css), and the vendor
  charts are not drawn until accepted. `replyLink(name)` builds the right-of-reply issue (`vgReplyTitle`,
  `vgReplyBody`); each vendor panel starts with `.vailbl` (`vAiLbl`). The smoke test accepts the gate in every context
  (init script) and checks the gate itself once with it removed.
- **Rests on**: `RESTS` (app.js) maps each tab to its data files (or file:key); `restsOn()` counts their claims by
  status and appends `.restson` to the tab (`rests*` in text.json; amber edge when over half is partly checked or
  our judgement).
- **Temporary failures** (`failedCheck`, `transient` in `scripts/sources-check.mjs`): when a source that was confirmed
  or partly confirmed cannot be read because of a 429, a 5xx, a timeout or a network error, the source keeps its
  status and its `checked` date and gains `failed {date, kind, note}`; after `GRACE_DAYS` (28) from the last good read
  the failure counts. A 404 or a refusal counts at once. The next good read clears `failed`.
- **Gantt**: a row may carry `short`, used as the chart label (US: "CNSA 2.0 (NSS)").

### Version 5.7.0: one Plan chart, full screen, ransomware volume
- **Plan** (`buildRace`, `drawGantt` in app.js): `buildRace` writes the chips into `#raceHead` and moves the old
  `#secGantt .chart` (h3, csub, `#chartGantt`, `#ganttInfo`, legend, takeaway, sources) into `#planRace` (class
  `gmerged`), hiding `#secGantt` and its heading. `drawGantt` draws at the card's real width (`W` from the parent),
  rows `g.rrow[data-r]` (background click → `raceSel`), milestone halo + dot with hover (`showTip`) and tap
  (`showGanttInfo`), labels under marks when `W>=820`. `drawRace` is an alias. Resize redraws it.
- **Full screen** (end of dash.js): `addMaxBtns()` puts a `.maxbtn` in every `.chart` (not `.gmerged`), `.dcard` and
  `#planRace` that holds a drawn svg or a heat grid; it runs after every `showView`. `maxOpen(c)` adds `.maxed`
  (fixed, inset 0, z-index 90; the side panel is 95), `body.hasmax` (which also removes `.appmain`'s leftover
  transform: a transformed ancestor would pin "fixed" to it), marks big svgs `.maxsvg`, pushes a history entry and
  fires `resize` so charts drawn at real width redraw. `maxClose()` undoes it; on close the history entry is only
  replaced, never gone back through (going back raced with tab changes and left the address on another tab).
- **Ransomware volume** (`volSeries()` in app.js): `{fbi, leak}` by year from `research.tasks['ransom-fbi']` and
  `['ransom-leak']` (leak falls back to the checked Unit 42 counts in ransom-volume.json until the research has two
  years); a series needs three years. `drawVulnCluster` draws faint (leak) then solid (FBI) dots, one per
  `VOL_PER_DOT`, and a `.vpill` per year at the foot with both numbers (hover, tap, keyboard). `#volNote` in the key
  names the shades and links the latest source. `volOff` now starts false.
- **Trends** (`drawEvKind`): an All row and a centre hit (`.dkall`) clear `_evKind`.

### Version 5.6.0: the Threats tab after review
- **Order** (`dashThreats`): `#dash-threats` (plain sentence `thWhy` + tiles), then the landscape `.chart`, then
  `#thPair` (`dThMonth` card + `#threatFeed`, two columns from 1000px). `#thKey` is inserted *before* `#chartVuln`
  and holds `#catFilter`, `#thCtl` and the hint; `#dThYear` goes after the svg.
- **List** (`index.html` `<details id="thList">`): wraps the vulnerability and attack lists; rows carry
  `data-t="v|a" data-i` (index into `vulns`/`attacks`) and open the side panel (`thRow` → `focusThreatCard`, the
  dash.js version; its "Show in the list" calls the app.js original, which opens the list at the row). Sort:
  `thSort` (`year|score|name`), `thSorted`, `setThSort`; the count `thListCount` (`thListSum`).
- **Chart** (`drawVulnCluster`): on phones (<700px) the viewBox is 540×600 with larger text; labels carry a priority
  (`data-p`) and `dashDeclutter` tries above, below, right, left of the marker before hiding one. Names that are a
  bare CVE number get no label.
- **Ransomware volume**: `ransomVol()` = `ransomVolume` (checked) plus `research.tasks['ransom-volume'].items`;
  `volOk()` needs three years, otherwise the chip is hidden and nothing is drawn.
- **Names** (`scripts/vulns-new.mjs`): `productFromDesc` and `friendlyName` (suffix per category from
  `nameSuffix` in `agents/vulns.json`); `merge` renames old records every week.

### Version 5.4.0: flaws kept, filters, reported attacks, score age, share image
- **Flaws** (`scripts/vulns-new.mjs`): `forever(v,cfg)` = KEV or CVSS ≥ `foreverScore`; `merge` keeps those
  (`kept: true`), others drop after `keepDays`/`maxItems`. On the page (`mergeNewVulns`) every record is `isRec`,
  `isNew` when found within `showDays`; new ones get a dashed `.newring` on the landscape and a "New" label.
- **Filters** (`#thCtl`, built in `dashThreats`): `thF = {newOnly, from}` and `thOk(x)` in app.js; the landscape,
  `drawThYear`, `buildVulns` and `buildAttacks` all use them. The landscape's first year is `svg.dataset.x0`.
- **Reported attacks** (`scripts/weekly.mjs`): the extract schema has `incident` and `impact`; `attackOf(item, doc,
  official)` gives `{impact, label}` when the threat is `classical-break` or `hndl`, it is an incident and the source
  is primary (`primarySource`). The page's `mergeNewAttacks` turns such signals into attacks (`rep: true`, card
  `atkRepCard`).
- **Point → panel:** dash.js overrides `focusThreatCard` to open the side panel; "Show its card below" calls the
  original.
- **Score age and re-score** (`scripts/rescore.mjs`, prompt `agents/prompts/rescore.md`, budget `rescore` in
  `agents/models.json`): evidence = the vendor's checked Readiness sentences, agreed stage and verdict. `combine`
  averages each part where the AIs are within `ceil(max × 0.2)`, else keeps the old part (`scoreSplit`). Writes
  `s`, `scored`, `scoredBy`, `scoreLabel` to `data/vendors.json`, history to `data/scores.json`. Vendors not yet
  re-scored show "from the original July 2026 review" (`scoredOrig`). Page: `vendAge(v)`; grid `.hage`.
- **Share image** (`scripts/share-image.mjs`, no AI, `@resvg/resvg-js`, DejaVu fonts): `data/share.svg` and
  `data/share.png`, words from `text.json` (`share*`). `index.html` has og:image and twitter:image pointing at it,
  and the ⋮ menu links to it.
- Workflow modes: `rescore` (Readiness at 80% of the budget, then `rescore.mjs --all --max=60` at 20%); the full run
  re-scores five vendors and makes the image.

### Guided demo (version 5.3.0) — `demo.js`, `data/demo.json`
- Loaded after `exposure.js`. `startDemo(from)`, `stopDemo()`, `demoState()`. Each step: `tab`, `el` (CSS
  selectors, first visible wins), `t` (sentence; `{qday}`, `{earliest}`, `{latest}`, `{ncsc}`, `{head}`, `{pNcsc}`,
  `{cross}`, `{nPlans}`, `{nFlaws}`, `{nVend}` filled by `vals()` from the live page).
- Voice (5.9.5, copied from the energy app, which works in Stuart's Edge): `speechSynthesis`. Voices are ranked
  en-GB first, Sonia/Libby/Maisie first, "Multilingual" voices last (Edge's Ada Multilingual would not speak for the
  page); the bar's Voice list overrides the ranking. Each step: cancel, then every sentence queued at once with voice,
  lang and rate (no pause, no resume). A voice that errors is skipped for the rest of the visit and the next best takes
  over (`voiceSwap` note); with none left, `voiceFail` and the captions carry on. The next step follows the end of the
  last sentence (with a safety timer), or a timer by word count when muted or with no voice. Mute, speed and voice kept
  in localStorage `qday_demo`. The line under the caption (`#dmNote`) names the voice in use: ask Stuart for it first.
- `voicetest.html` (not linked): tries a chosen voice eight ways (voice only, with language, as the tour does it,
  straight after cancel, punctuation, default voice) and shows which play, with the error. Use it when a voice fails on
  a device the rig cannot test (the rig's browser has no voices; its checks use a pretend speech engine).
- The highlight is `.demoring` (fixed, follows the element every frame); the bar is `#demoBar`.
- The hub card's video: record with Playwright (`recordVideo`, 1600×900, muted, speed 1.25), then in the hub
  `bash tools/make_media.sh qday-research <recording.webm> "3.5:200" 48 8`.

### Version 5.2.0 changes
- **Clocks** (`dashClocks` in `dash.js`): no tiles; `#dSumLine` under the timeline; `dProb` (chance by year from
  `data/gri-curve.json`, `probAt` interpolates straight between survey years) and `dClockHist`. `heroBuild` moves
  `#scenario` into the Q-Day clock (`.inclock`). `setScenario` shows the month (`fmtYM`) with `qDateNote`.
- **Trends** (`dashTrends`): the four tiles, then "Evidence by month" and the donut (moved from Clocks).
- **Threats** (`dashThreats`): moves the landscape `.chart` above `#dash-threats` and puts `#dThYear` (the strip,
  `drawThYear`) inside it under `#chartVuln`, on the same x axis (`chartVuln.dataset.x1`) and honouring `catOff`;
  redrawn by the `drawVulnCluster` wrapper, so the category chips filter both.
- **Side panel** (`dDrawer`, `dPanelApply`, `dPanelWire`): state in localStorage `qday_panel` {x,y,w,h,ph,fs,pin};
  text size via `zoom:var(--dz)` on `.dlist`; pinned = a tap outside does not close it.
- **Page text size** (`pageFs` in `dash.js`, buttons `.mfs` in the ⋮ menu): `zoom` on `.appmain`, localStorage `qday_fs`.
- **Weak sectors**: `secStats()` sets `low` when a sector has one organisation; drawn grey, sorted last.
- **Welcome**: `qday_welcomed` in localStorage; `#wDemoBtn` calls `startDemo` when it exists (stage 2).
- **Your Exposure**: persona questionnaire (`#assessBox`, app.js) is step 1 inside `#expPersona`; `exposure.json`
  holds the four shared questions, levels and actions per persona (`persona`, `p`, `when`, `lvlMax`).

### Your exposure, one live result (version 5.10.0) — `exposure.js`, `data/exposure.json`
- **Layout**: heading and persona buttons (`.seg` moved into `#expSeg`, labels count the questions shown) over
  two columns, `#expFull` (questions) and `.expright > #expRes` (result; sticky from 1100 px). The old `#moscaBox`
  (with `#assessBox` and `#moscaForm`) sits in hidden `#expHold`: `mosca()` still writes there and Clocks still reads
  `#mX`/`#mY`. Moved out: the persona pieces (`#aresetBtn`, `#aPick`, `#aNote`, `#assessQs`) into section 2, the X/Y
  sliders (`.mgrid`) into the result, the Mosca source and NCSC guidance into "Details and method".
- **Sections**: 1 Your data (`#expQs`, four questions), 2 your role's questions (`#assessQs`, built by app.js;
  `buildAssess` is wrapped to hide the persona's `dim: "shelf"` question, since data lifetime is Your data question
  3, to renumber, and to put each weight row behind a `.qwbtn` "⚙ ×1.4"), 3 suppliers (closed at first).
- **X and Y**: the last change wins. Answers set them (X from `life`, Y from `aY`); a slider or a dragged bar end
  sets `own.x`/`own.y` (via the wrapped `mosca(true)`); a changed answer clears that `own`. "Use my answers"
  (`data-act="apply"`) appears when own values differ. Stored in `localStorage.qday_exposure` as `{a, v, own, la, m}`
  (`la` = last answer values, `m` = persona). With nothing answered: X 10, Y = years to the NCSC deadline.
- **Result**: verdict (X + Y − years to Q-Day, one decimal), the timeline (`drawTl`: today, Q-Day range and most
  likely, your plan's deadline, Y bar then X bar, red "readable" part past Q-Day, your deadline diamond, two drag
  handles with arrow keys), source line, three tiles (finish by with a ring of years left out of 15; readiness
  level; exposure level), five actions (two shown, "Show all"), Print, Copy, Clear, Details (`#erDet` rebuilt,
  `#erDetFix` moved elements). `play()` animates: a reveal the first time the tab opens (Y grows, then X, then the
  verdict fades in), a short tween on every change; none with reduced motion.
- **Under 1100 px**: the result is a sticky strip (`.mini`: verdict and a small timeline; "Details" expands it) and
  the questions come one at a time (`.esteps`, `.ecur`, Back/Next, moves on when answered; "Show all questions").

### Persona questions (version 5.11.0) — `data/assess.json`, `data/rec-map.json`
- Executive 4, Technical 8, Auditor 6 shown, plus each persona's hidden `dim: "shelf"` question last (data lifetime
  is asked in Your data). Each question: `q`, `why` (shown as "Why we ask:" by `decorate()` in exposure.js; label
  `ui.whyAsk`), `dim` (`ag` drives Y and the level, `mat` the level only), `dw`/`wr` (default weight and its reason),
  `o` (answers; the first is always "Don't know", value 1). `data/rec-map.json` gives each question, by position,
  its "NCSC & international guidance" topic in `data/rec-topics.json` (checked claims). Keep the two in the same order.
- Sources behind the set: NCSC timelines (discovery 2028, priority 2031, all 2035), CISA/NSA/NIST factsheet
  (supplier roadmaps), Dutch PQC Migration Handbook, MITRE PQC Coalition roadmap, QRAMM board brief, IDC (inventories
  go stale). The "why" lines are not in claims.json; keep them to what those sources say.
- Saved answers: `sessionStorage.qday_assess2` (by question position; bump the key if the order changes).

### Clocks hero, interactive charts, Your exposure (version 5.1.0)
- **Clocks hero** (`heroBuild`, `heroOrder`, `heroUpdate` in `dash.js`): moves `.clocks` (and the scenario
  buttons) to the top, wraps each clock's tag/sub/date in `.clhead` with a `.cring` (SVG ring: share of time gone
  from `ringStart` in text.json to that clock's date; years left inside), adds `.hgauge` to `#buffer` (±5 years).
  `drawTimeline` is wrapped: any animated draw animates the rings, digits and gauge too; `playClock` now always
  plays the full animation (every visit). `setScenario` is wrapped to replay the short one.
- **Bar charts** use `dBars(o)` (groups × series, `recs(group, series)` gives the records, `item(rec)` maps one to a
  panel row). State per chart in `_dst` (hidden series, range). Column hit areas carry the tooltip (`dTipOn`:
  mouse hover / click acts; touch first tap tip, second tap acts), keyboard (`dKey`: Enter, arrows) and open
  `dDrawer(title, groups, sub)` — one side panel `#ddrawer` for every chart. `dGrow` animates `.dbar`/`.dbarh`/
  `.dseg` once per card when it scrolls into view. Donut → `evKind(k)` filters Evidence by month and the ticker.
- **Your exposure** (5.1; replaced by the 5.10 layout above) (`exposure.js`, loaded after `dash.js`): moved `#moscaBox` into
  `#expQuick`; renders the questions into `#expQs`, suppliers into `#expVend`, result into `#expRes`; answers in
  `localStorage.qday_exposure`. `goMosca` now opens this tab. Personal deadline = min(plan deadline, Q-Day year − X).
  `showView` is wrapped to redraw the Clocks timeline on return. Learn: `.mlearn` menu item, tab hidden under 700px.

### Ticker, header chip, Plan by country, sectors (version 5.0.0) — `dash.js`
- **Ticker** (`buildTicker`, `#ticker`, first child of `.appmain`): items from `takeaways.tabs[tab].sentences`
  (kind "This week", first cited source) and the newest signals mapped to a tab by kind (`TK_TAB`: attack→threats,
  deadline→plan, the rest→trends; Clocks shows all). Badges `tkKind_*`, NEW within 7 days. CSS marquee (the list
  twice, `translateX(-50%)`, speed from width); `.still` (no animation, swipe/scroll) under 700px or reduced motion.
  `showView` is wrapped to rebuild it. The per-tab `.aitk` is hidden until "Read all" (`.tkshow`).
- **Header chip** (`buildChip`, `#qChip`, `#qPop`): rebuilt whenever `buildAnswer` runs (scenario changes); the
  panel copies `#qAnswer`'s HTML. `#qAnswer` and the lede are hidden on Clocks but kept (tests read them); from
  1200px `.htag` holds the title and `.hero-head` is hidden.
- **Plan** (`planPlain` in `app.js`): everything follows `_raceSel` (a region or `all`); `raceSel` redraws both.
- **Sectors** (`drawSectors`, replaces `drawOrgs`; `showOrgExample` replaces `showOrgInfo`): sector bar = median of
  `orgs.json` scores in the sector, line = range; examples list under the chart. The compare test skips this card
  and the Readiness heading, which were redesigned on purpose.

### The dashboard layer (4 Dec 2026, version 4.2.0) — `next/dash.js`, `next/dash.css`
- Loaded by the loader in `next/index.html` after `app.js` (same `?v=` version). It adds, never removes: each tab gets
  `#dash-<tab>` (class `ai5`) with key numbers (`dTiles`) and chart cards (`dCard` + a `draw…` function). It wraps
  `drawVulnCluster` (label declutter), `drawThreatFeed` (compact rows), `buildMotion` (reasoning button),
  `buildChangelog` (compact rows) and `toggleTheme` (redraws its charts).
- Layout tiers in `dash.css`: below 1200px one column and the bottom tab bar; from 1200px a left rail
  (`--rail`) and wider `--appw`; Threats and Readiness become two-column grids with `grid-auto-flow: dense`, so
  the DOM order (and the compare-with-live test) is unchanged. `.chart svg` is capped in size on big screens.
- Style rule (from the energy board): a headline or key numbers first, a chart, then detail behind a tap. Keep it.
- Words: keys starting `d…`, `kind_…`, `week…` in `data/text.json`. Tests: `smoke.js` "dash" checks.

### The deep search (mode `deep`, by hand)

`node scripts/weekly.mjs --deep --budget=5 [--since=YYYY-MM-DD]`, or the workflow's mode `deep` with its budget
and since inputs. Instead of the feeds and the weekly threat search, `deepSearch` (scripts/threat-search.mjs) runs
one Claude web search per topic in `agents/deep.json` (prompt `agents/prompts/deep-search.md`; up to `deep.maxUses`
searches each, `agents/models.json`), reads up to `maxPages` pages per topic and dates each by what the page itself
states (`pageDate`/`textDate` in scripts/text.mjs, then `urlDate` from the web address, which may give only a month:
`dateApprox: 'month'`, shown as "Aug 2026"; Claude's date only when none of these gives one), keeping those since
the date given, and the weekly pipeline does the rest (extraction with
data points, word-for-word checks, second opinion, the clock, verdicts, Stack always, takeaways). Signals keep the
pages' own dates. The run is logged with `job: 'deep'`, so the Monday run's "since" is unaffected. Spend: at most
the budget, and never past the month's cap (the meter's cap is the lower of the two).

**Restore mode** (`restore`, by hand, input `run_id`): publishes the data a failed run kept (Artifacts →
data-not-published, 14 days) after the page tests, with no AI. It keeps main's `run.json` (which already records that
run's cost) and main's copy of any data file a person changed since that run. Results of the first two runs: 175
reworded, 72 left as they were (`data/reword.json` → notDone, with reasons).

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

**Source search and removal (3 Dec 2026, Stuart: "if we cannot gain a real verified source, preferably from official
material, rather than press, then we need to remove it").** `scripts/source-search.mjs`: for factual claims with
no checked source (no source, no supporting words, unreadable or broken sources), Claude (`search` in
`agents/models.json`: Sonnet, web search, a few claims per call, three calls at a time) proposes up to three pages
each, official first (government, regulator, standards body, NVD), then the original paper, then the company's own
page, press last; never this site. The script reads each page itself; a quote is accepted only if it is in the page
word for word (`assess`); pages without exact words go to the quote finder. Found pages are kept in
`claims.json` (`foundBy`, `sourceKind`), not in the data files. A claim searched for and still without a confirmed
or partly confirmed source is **withdrawn**: `next/withdraw.js` hides it before the page starts (blank the fields,
drop the list item, or cut the words, as `remove` in the register says); the data files are unchanged and the
Sources pane lists what was removed. Withdrawn claims are searched again after `retryDays` (28) and come back by
themselves when a source is found. Page text that only describes the site (a heading, a help line, a disclaimer) can
be marked "describes this site" by the search (only `text.json`, never data). Pieces under 40 characters (labels,
buttons, dates) are not claims. Charts cope with removed points (Trends shows "Not shown: …" if its roadmap
points go). The weekly run leaves withdrawn evidence out of what the AIs see.

## AI opinions (step 5, 3 Dec 2026) — `scripts/opinions.mjs`, run inside the weekly run after the reading

- **Threats:** the extract step tags an item as a cryptographic threat (`threat`: quantum-cryptanalysis, pqc-attack,
  classical-break, hndl, warning) with a one-line `meaning` ("what this means for Q-Day", labelled AI opinion).
  Such signals appear in the Threats tab's "Latest cryptographic threats" timeline (`drawThreatFeed`).
- **Vendor and organisation verdicts** (`data/verdicts.json`, history per `vendor:<name>` / `org:<name>`): scale
  moved forward / announced only / no change / went backwards / can't tell. Judged only from the entity's own site
  (a host containing its name, from its evidence list) or an official site (`officialHosts` in
  `agents/sources.json`): feed documents from those sites that name it, and its own pages whose text changed this
  week (the source checker notices; read from its cache). At most `opinions.maxVerdictsPerWeek` (12), longest-ago
  first. The quote must be in the source word for word. A move (forward, announced, backwards) different from the
  last verdict needs OpenAI to agree; if not, the entry is "under review" and the last agreed verdict stands. Shown
  in the vendor and organisation panels with history and "Report an error" (a prefilled public GitHub issue; the
  address is `reportIssueUrl` in `data/text.json`). The v3.5 scores stay as the dated original.
- **Stack** (`data/stack.json`): both AIs give each component a gauge 0–100 with reasons citing signal ids (checked
  to exist), when there is new evidence or every 28 days. A gauge that moves more than `stackMaxStep` (10) in one go
  is held (the last view is kept and noted). Shown in each Stack card under "AI view".
- Vendor blogs added to the feeds (Cloudflare, AWS Security, Microsoft Security), each scoped to post-quantum words.

## Sources on every tab, Readiness, threat search, new vulnerabilities, takeaways (3 Dec 2026)

- **Source badges everywhere.** `next/withdraw.js` `tagClaims` runs before anything is removed and marks each
  claim's place in the data with a hidden `_c` (on the object that holds the field, `_c[field]`, and on a list item
  that is a claim as a whole, `_c['']`). `next/app.js` `chkOf` (full badge), `chkMini` (inline ✓/≈ + link), `chkTip`
  (one line in chart tooltips) and `srcRow` (a row of checked sources under a chart) read it, so a badge stays on its
  own item when removed items shift a list. Used on Plan (NCSC deadlines, regulation milestones, Gantt), sizes,
  Trends charts, the Threats chart (ransomware volume), Learn (frameworks, cycle, constellation, recommendations).
- **Source search, second pass.** `agents/prompts/source-search.md` now asks for pages stating part of a long claim
  (marked partly). A claim for which no page at all was found is searched again at once whenever that prompt
  changes (`sourceSearch.prompt` = a hash of the prompt; `needsSearch`).
- **Readiness** (`scripts/readiness.mjs`, `data/readiness.json`): Claude (the search model) with web search writes
  each vendor's and organisation's products and post-quantum progress as single sentences, each with a page and
  words copied from it. Kept only if the page is the entity's own (`ownHost`) or official (`officialHosts`), the
  quote is on the page word for word (the script reads it) and every figure in the sentence is in the quote
  (`checkSentence`); the rest go to `held` with the reason. A stage on a fixed scale (in use / being tested / plan
  published / no public plan / can't tell): a new one needs OpenAI to agree (`readiness2.md`), otherwise
  `underReview` and the old stage stands. If nothing passes, the earlier entry stays. A sentence that fails only because
  its quote was not copied exactly gets a second, cheap call (`readiness-quote.md`) to find the exact words on the
  page. Five a week in the full run (`readiness.perWeek`, up to £1), never done first then oldest, each at most every
  90 days (about £0.19 an entity, so about £3.50 a month); mode `readiness` runs more by hand. Each sentence is a claim (`readiness.json:entities[i].products[j]`), checked weekly like the rest. The page
  shows it in the vendor and organisation panels, with the v3.5 text under "Original text".
- **Threat search** (`scripts/threat-search.mjs`, inside `weekly.mjs` after collecting): one Claude web search for
  the past week's threats to public-key cryptography (`prompts/threat-search.md`, official and papers first, up to
  eight pages, dated inside the week, not seen before). The pages join the week's documents and go through the
  same extraction, checks and second opinion; threat items appear in the Threats timeline.
- **New vulnerabilities** (`scripts/vulns-new.mjs`, no AI, before the source check): NVD's data service, records
  changed in the last 8 days with a weakness listed in `agents/vulns.json` (each mapped to a Threats category),
  CVSS 9 or more (the first real week had about 50 at 7 or more); plus CISA KEV entries added in the same days about cryptography (looked up in NVD for the score).
  `data/vulns-new.json`, kept 90 days; the page adds scored ones found in the last 30 days to the Threats chart and list, marked "New", in the
  record's own words (escaped). Each description is a claim with the NVD record as source. Mode `collect` prints
  what it would keep without writing.
- **Takeaways** (`scripts/takeaways.mjs`, inside `weekly.mjs` after the opinions, `data/takeaways.json`): one
  summary at the top of each tab, from the items that tab may use (`agents/takeaways.json`: checked claims from
  given files and paths, the evidence, the clock, the Stack views, agreed verdicts). Each sentence cites item ids;
  the script checks the ids exist and every figure is in a cited item's checked quote (`checkTab`); OpenAI reviews
  each tab for fairness (`takeaways2.md`). A tab that fails keeps last week's. Shown as "This week" with ↗ links to
  the cited sources, the label, both models and "Report an error".
- **How this works**: `strings.howItWorks` in `data/text.json`, put at the top of the methodology pane and linked
  from the menu by `app.js`.

## The weekly run (step 4, 3 Dec 2026)

`.github/workflows/weekly.yml`, Mondays 05:17 UTC, or by hand (Actions → Weekly run → Run workflow; mode `full`,
`dry` = everything but publish, `collect` = only list what would be read, no AI, no cost; `sources`, `quotes`,
`search`, `readiness` run one catch-up job with the budget given).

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
`smoke.js` (both versions on laptop, phone, tablet, Fold folded and Fold open, every tab and pane; the clock timeline on every device and scenario, labels inside the picture, with and without reduced motion; made-up new evidence on Trends and Plan; `/next/` reads word for word like `/` when given
the original clock; `/next/?live` on the real data; a made-up moved clock), `figures.js` (no new figures in code). CI: `.github/workflows/ci.yml` on every push.

## Hosting

GitHub Pages from `main`, repo root, at `https://horizonqltd.com/Qday-Research/` (capital letters matter: Pages
addresses are case-sensitive). `.nojekyll` so files are served as they are. Videos `QDayDemo.mp4`,
`QDayIntro.mp4` sit at the root; `/v3/` points to them with `../`.

### Tour voice details (5.11.2)
- `sentences()` in demo.js splits at a full stop (or ! ?) followed by a space only; `spoken()` applies `sayFix` from
  `data/demo.json` (pairs of pattern and replacement, e.g. "AIs" → "AI models") to the voice, never the caption.
- A voice that fails before a sentence starts hands over with `run(voice, k)`; an error after the sentence started
  carries on with `run(v, k + 1)`, same voice; a second onstart for a sentence is skipped; `go()` ignores the same
  step twice within 1.5 s. `?tourdebug` shows start/end/error per sentence on the tour bar (5.11.3). The first time a page
  speaks, `warm()` waits for the voices (2 s at most) and says a silent "." with the chosen voice before the first
  sentence, because Edge replayed its first utterance while the online voice started up (5.11.4).
- Author pane (`panes.author` in `data/text.json`): LinkedIn feedback card and the HorizonQ card (`.wcard.wthumb`,
  picture `img/horizonq-hub.jpg`, retake it if the hub changes a lot).
