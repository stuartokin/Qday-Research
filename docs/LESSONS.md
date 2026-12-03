# Lessons

1. **GitHub Pages addresses are case-sensitive** (3 Dec 2026). The hub linked to `/qday-research/`; the repo is
   `Qday-Research`, so Open gave a 404. Always link with the exact repo name.
2. **Split data from code with a parser, not by hand** (3 Dec 2026). 30 constants moved to JSON in one pass with
   the TypeScript parser and a "plain literal only" rule; the smoke test then compared every tab and pane of the new
   page with the old, word for word. A `let` (state) and a `const` object used as state (`aAns`, `aW`) look like
   data to a naive rule; exclude them.
3. **"No figures in code" needs a ratchet while the work is in progress** (3 Dec 2026). Figures written into
   sentences can't all move in one step, so the test fails only on new ones and the baseline may only shrink.
