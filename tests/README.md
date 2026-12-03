# Tests

Run before every push; all must pass.

| Test | What it checks |
|---|---|
| `smoke.js` | Loads `/` and `/next/` on a laptop and a phone: no script errors, never wider than the screen, every tab draws, every menu pane opens, the Mosca test answers. While the rebuild is in progress it also checks every tab and pane of `/next/` reads exactly like the live page. |
| `figures.js` | "No figures in code": years, numbers and dates belong in `data/`. Ratchet: `figures-baseline.json` lists what is still in the code and may only shrink (`--update` refuses additions). Empty at switchover. |

```bash
cd tests && npm install && npx playwright install chromium   # once
npm test
```

In a cloud session with Playwright installed globally: `NODE_PATH=$(npm root -g) node tests/smoke.js`
(and the same for `figures.js`). GitHub runs both on every push (`.github/workflows/ci.yml`).
