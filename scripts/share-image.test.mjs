import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shareSvg, ym } from './share-image.mjs';

const J = f => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'));
test('the share image says this week\'s Q-Day, range, headroom and byline', () => {
  const clock = J('clock.json'), T = J('text.json').strings;
  const svg = shareSvg({ clock, ncsc: J('ncsc-deadline.json'), T, today: '2026-12-07' });
  const now = clock.positions.at(-1);
  assert.match(svg, new RegExp(`Most likely Q-Day: ${ym(now.likely)}`));
  assert.match(svg, /Headroom against the NCSC's \d{4} deadline: (\+[\d.]+ years|[\d.]+ years late)/);
  assert.match(svg, /written in a personal capacity/);
  assert.match(svg, /^<svg[^>]+width="1200" height="627"/);
});
