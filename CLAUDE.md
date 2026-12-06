# CLAUDE.md — read this first

This repo is **Q-Day Observatory**: what breaking RSA and elliptic-curve cryptography with a quantum computer would take, and how close it is.
Owner: Stuart Okin (GitHub `stuartokin`). Live: https://horizonqltd.com/Qday-Research/ (GitHub Pages from `main`, no build step).
It appears as a card on the hub, HorizonQ Observatories (https://horizonqltd.com/); always give readers the horizonqltd.com address.

## Rebuilt (switched over 4 Dec 2026)

The rebuild described in **`docs/PLAN-REBUILD.md`** is now the main page (version 5.0.0): it updates itself weekly
from sourced evidence and labelled AI opinion (Claude and OpenAI), with nothing hard-coded. The old v3.5 page is
archived at `/v3/`; `/next/` forwards to `/`. The Quantum Observatory is retired (6 Dec 2026): no hub card, all its workflows disabled, its site left online.

## How it is built

- **The page (`/`)**: `index.html` + `app.js` + `dash.js`/`dash.css` (dashboard layer: ticker, header chip, key
  numbers, charts), data in `data/*.json` (loaded by name from `data/manifest.json`). How it fits together:
  `docs/KNOWLEDGE.md`. **Archive (`/v3/`)**: the old self-contained v3.5 page; leave it alone.
- **Tests** (run before every push): `cd scripts && npm ci && npm test` (the weekly run, stand-in AIs), then in
  `tests/`: `node --test *.test.mjs`, `figures.js` ("no figures in code"; ratchet) and `smoke.js`.
  Docs: `docs/KNOWLEDGE.md`, `docs/LESSONS.md`, `docs/ROADMAP.md`, `CHANGELOG.md`.
- Keep facts sourced and dated; the hub promises every claim carries its source and date.
- The page shows "Version 5.x.x" (`appVersion` in `data/text.json`) at the foot of every tab. Bump it on every release. `QDayIntro.mp4` is the conference intro (⋮ → Play intro); the demo is the guided demo in the page (`demo.js`, words in `data/demo.json`). `QDayDemo.mp4` is the old video, no longer shown.

## Claims and sources

Every factual claim in `data/` is listed in `data/claims.json` with its sources, checked quote, date and status
(confirmed, partly, no quote, blocked, broken, no source, or assessment = our own judgement). Rebuild it with
`node scripts/claims.mjs` after changing data; `scripts/sources-check.mjs` (no AI) and `scripts/claims-backfill.mjs`
(Claude, checked word for word) run every week. No figures in code: sentences with figures live in `data/text.json`
(`tests/figures.js` fails otherwise). Sites that refuse automated readers stay "blocked"; never route round them.
Claims with no checked source are searched for (`scripts/source-search.mjs`, official sources first) and, failing
that, **withdrawn**: hidden by `withdraw.js`, listed under Sources, searched again after 28 days.

## AI opinions (step 5)

`scripts/opinions.mjs`, inside the weekly run: vendor and organisation verdicts (`data/verdicts.json`; own or
official sources only; a change needs both AIs), Stack gauges (`data/stack.json`), and threats (signals with
`threat` and `meaning`). Everything is labelled AI opinion, not checked by a person, with "Report an error".

## Readiness, threats, takeaways

`scripts/readiness.mjs` (vendors' and organisations' Readiness from their own and official pages; five a week, mode
`readiness` by hand), `scripts/threat-search.mjs` (weekly web search for threats), `scripts/vulns-new.mjs` (NVD and
CISA KEV, no AI; settings `agents/vulns.json`), `scripts/takeaways.mjs` ("This week" per tab; `agents/takeaways.json`), `scripts/rescore.mjs` (vendor scores by both AIs, agreed parts only; mode `rescore` by hand), `scripts/share-image.mjs` (weekly LinkedIn image, no AI), `scripts/research.mjs` (Stage 4: other countries' official milestones, promised vs delivered, post-quantum traffic; tasks in `agents/research.json`, mode `research` by hand).
All AI text is labelled, checked by script (quotes word for word, figures in the quotes) and second-opinioned.
Deep search (mode `deep`, by hand, `agents/deep.json`): one web search per topic since a date, through the same checks.
Rewording (mode `reword`, by hand, `scripts/reword.mjs`, 5.9.0): claims that say more than their sources are rewritten
sentence by sentence, each sentence with its own checked quote (script) and a second AI's agreement; log in `data/reword.json`.

## Automation: the weekly run

`.github/workflows/weekly.yml` runs on Mondays (05:17 UTC): it reads papers, news and official pages, Claude finds
evidence with quotes, `scripts/verify.mjs` checks every quote and figure word for word against the source, OpenAI gives
a second opinion, both give a view of the clock (reviewed once every 28 days; preprints alone move it 3 months at most), and the results are committed to `data/` (only `data/` may change).
Cost is estimated and capped at £10 a month (`agents/models.json` `capGBP`; `capByMonth` raises it for a single month: £60 for December 2026, so January is back to £10 by itself, Stuart 6 Dec 2026). Switch off: `"paused": true` in `automation.json`
here or the master in stuartokin.github.io. Models, prices, sources and prompts live in `agents/`, never in code.
How it works: `docs/KNOWLEDGE.md`, "The weekly run".

<!-- STANDARD:BEGIN v1 — the same block is in every one of Stuart's repos. Master copy:
     stuartokin/stuartokin.github.io docs/STANDARDS.md. Change it there, then everywhere. -->
## Working standard (all of Stuart's repos)

**Stuart** owns this. British English; short, plain replies. He does not read or edit code:
you make every change, test it, push it, and tell him what to check. Plan first for big
things; when he says "go ahead", build without further proofs.

**Personal capacity.** Never name his employer or job title anywhere: pages, docs, commit
messages, articles. Byline: *Stuart Okin*. Where a disclaimer is needed: *"Written in a
personal capacity and do not represent the position of any organisation I am engaged with."*
Citing an organisation as a source is fine.

**Delivering changes.** Commit and push straight to `main` yourself. Don't send zips or ask
him to upload; older instructions in this repo that say so are superseded. Before anything
major (deleting or restructuring, rewriting a core file, changing workflows or agents,
migrating data) push a backup tag first:
`git tag backup/YYYY-MM-DD-<what> origin/main && git push origin backup/YYYY-MM-DD-<what>`.
To undo, reset `main` to that tag; say in your reply that a backup exists. Never commit
secrets: keys live only in GitHub secrets.

**Tests.** Run the repo's tests before every push; all must pass. Fix a bug, add a check so
it stays fixed. If the repo has no tests yet, add at least a smoke test the next time you
change it.

**Automation.** Any workflow that runs on its own (schedule, issues, comments, other
workflows) must start with the kill-switch `switch` job, reading `automation.json` here and
the master in stuartokin.github.io (see its docs/KNOWLEDGE-BASE.md §15). Don't add an AI
agent without saying what it costs, what it can change and how to switch it off.

**"Wrap up".** When Stuart says "wrap up", and before you finish any session that changed
something:
1. Run the tests; fix or report any failure.
2. Update the docs: how the app works (knowledge base or handover), `LESSONS` (what went
   wrong or surprised you), `ROADMAP` (done, next, open questions for Stuart, decisions with
   dates) and `CHANGELOG` (bump the version if the app changed). Create them if missing.
3. If a lesson would help the other repos, add it to `docs/SHARED-LESSONS.md` in
   stuartokin.github.io.
4. Commit and push to `main` (backup tag first if major). Check the deploy or workflow run.
5. Reply with what changed, the version, what was and wasn't tested, a short numbered list of
   things for Stuart to try, and anything waiting on him.

A new session must be able to carry on from the repo alone. If it couldn't, the wrap-up
isn't done.
<!-- STANDARD:END -->
