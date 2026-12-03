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

**Not yet in data:** the drawer panes (`panes` in `app.js`: HTML templates with figures written in) and
sentences in the markup. `tests/figures-baseline.json` lists every figure still in code; it may only shrink.

How `data/` was made: a one-off script parsed v3.5's script with the TypeScript parser, took every top-level
`const` whose value was a plain literal (not UI state, icons or settings: `NS`, `sunI`, `moonI`, `linkIcon`,
`INTRO_*`, `VOL_PER_DOT`, `atkOff`, `catOff`, `vendOff`, `personaLbl`, `aAns`, `aW` stayed), wrote it as JSON and
removed it from the code. `recTopics` referred to the link list `G`, so it was stored with the links filled in.

## Tests

`tests/` (see its README): `smoke.js` (both versions, laptop and phone, every tab and pane, and that `/next/`
reads word for word like `/`), `figures.js` (no new figures in code). CI: `.github/workflows/ci.yml` on every push.

## Hosting

GitHub Pages from `main`, repo root, at `https://horizonqltd.com/Qday-Research/` (capital letters matter: Pages
addresses are case-sensitive). `.nojekyll` so files are served as they are. Videos `QDayDemo.mp4`,
`QDayIntro.mp4` sit at the root; `/next/` points to them with `../`.
