# Changelog

Newest first. The live page shows its version in the reference pane ("Version 3.5").

## 2026-12-03 — rebuild, step 1 (live page unchanged, still 3.5)
- Preview at `/next/`: the same page with its data moved into `data/*.json` and its behaviour in `next/app.js`.
- Tests: `tests/smoke.js` (both versions, laptop and phone; the preview reads word for word like the live page)
  and `tests/figures.js` ("no figures in code" ratchet: 176 still to move). CI on every push.
- Docs: `docs/KNOWLEDGE.md`, `docs/LESSONS.md`, `docs/ROADMAP.md`, `docs/PLAN-REBUILD.md`.
