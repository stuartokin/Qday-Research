# Changelog

Newest first. The live page shows its version in the reference pane ("Version 3.5").

## 2026-12-03 — rebuild, step 4: the weekly run (live page unchanged, still 3.5)
- `.github/workflows/weekly.yml` (Mondays 05:17 UTC, kill switch, `automation.json`): reads feeds and official
  pages, Claude extracts evidence with quotes, a script checks quotes and figures word for word, OpenAI gives a
  second opinion, both give a view of the clock; writes only `data/`; cost capped at £10 a month.
- `agents/` (rules, prompts, models and prices, sources); `scripts/` (`weekly`, `ai`, `verify`, `text`) with tests.
- Smoke test: the comparison with the live page uses the original clock; a new pass checks the real data.

## 2026-12-03 — rebuild, steps 2–3 (part)
- The Quantum Observatory's Q-Day evidence (38 items, 70 news, 19 deadlines) in `data/`.
- The clock reads `data/clock.json` (the original first, history never edited) and shows motion; Mosca's test says
  when Q-Day moving changed your answer; `scripts/clock.mjs` combines two AI opinions (tests in `tests/`).

## 2026-12-03 — rebuild, step 1 (live page unchanged, still 3.5)
- Preview at `/next/`: the same page with its data moved into `data/*.json` and its behaviour in `next/app.js`.
- Tests: `tests/smoke.js` (both versions, laptop and phone; the preview reads word for word like the live page)
  and `tests/figures.js` ("no figures in code" ratchet: 176 still to move). CI on every push.
- Docs: `docs/KNOWLEDGE.md`, `docs/LESSONS.md`, `docs/ROADMAP.md`, `docs/PLAN-REBUILD.md`.
