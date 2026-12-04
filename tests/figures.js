// "No figures in code" (Stuart, 3 Dec 2026): every number, year and date belongs in data/, with its source.
// Scans the words in app.js (string and template text only, not code) and index.html (text and
// labels, not styles or icons) for figures: years, numbers with units, percentages, thousands.
//
// It is a ratchet while the rebuild is in progress: tests/figures-baseline.json lists the figures still in
// the code. Any figure NOT on that list fails the test. Moving one into data/ and re-running with --update
// shrinks the list. At switchover the list must be empty (plan, step 7).
//
//   node tests/figures.js            check
//   node tests/figures.js --update   rewrite the baseline (only ever to remove entries)
const fs = require('fs'), path = require('path');
const ts = require('typescript');
const ROOT = path.resolve(__dirname, '..');
const BASE = path.join(__dirname, 'figures-baseline.json');

const FIG = /\b(?:19|20)\d{2}\b|\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s?%|[~≈]\s?\d|\b\d+(?:\.\d+)?\s?(?:k|K|M|bn|million|billion|qubits?|bytes?|KB|years?|yrs?|days?|months?)\b|\b\d+(?:\.\d+)?×/g;

function snippets(text, where) {
  text = text.replace(/(?:rgba?|hsla?)\([^)]*\)/g, "colour");
  const out = [];
  for (const m of text.matchAll(FIG)) {
    const a = Math.max(0, m.index - 30), b = Math.min(text.length, m.index + m[0].length + 30);
    out.push(`${where}: …${text.slice(a, b).replace(/\s+/g, ' ')}…`);
  }
  return out;
}

function fromJs(file) {
  const src = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const found = [];
  const K = ts.SyntaxKind;
  (function walk(n) {
    if ([K.StringLiteral, K.NoSubstitutionTemplateLiteral, K.TemplateHead, K.TemplateMiddle, K.TemplateTail].includes(n.kind)) {
      // skip SVG geometry, colours, CSS, ids and bare addresses (the SVG namespace is not data)
      const t = n.text;
      if (!/^[\s\dMmLlHhVvCcSsQqTtAaZz.,\-]+$/.test(t) && !/viewBox|stroke-width|<path|<circle|<svg/.test(t) && !/^https?:\/\/\S+$/.test(t)) found.push(...snippets(t, 'app.js'));
    }
    ts.forEachChild(n, walk);
  })(sf);
  return found;
}

function fromHtml(file) {
  let h = fs.readFileSync(file, 'utf8');
  h = h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '');
  const labels = [...h.matchAll(/(?:aria-label|title|alt)="([^"]*)"/g)].map(m => m[1]).join(' \n ');
  const text = h.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ');
  return [...snippets(text, 'index.html'), ...snippets(labels, 'index.html label')];
}

const now = [...fromJs(path.join(ROOT, 'app.js')), ...fromJs(path.join(ROOT, 'dash.js')), ...fromJs(path.join(ROOT, 'exposure.js')), ...fromJs(path.join(ROOT, 'demo.js')), ...fromHtml(path.join(ROOT, 'index.html'))];
if (process.argv.includes('--update')) {
  const old = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')).figures : null;
  const added = old ? now.filter(x => !old.includes(x)) : [];
  if (added.length) { console.log('Refusing to add figures to the baseline:\n' + added.join('\n')); process.exit(1); }
  fs.writeFileSync(BASE, JSON.stringify({ _readme: 'Figures still written into the page code. Only ever shrinks; empty at switchover. See tests/figures.js.', count: now.length, figures: now }, null, 1) + '\n');
  console.log(`Baseline written: ${now.length} figures still in code.`);
  process.exit(0);
}
const base = JSON.parse(fs.readFileSync(BASE, 'utf8')).figures;
const fresh = now.filter(x => !base.includes(x));
if (fresh.length) { console.log(`FAIL  ${fresh.length} new figure(s) written into code (put them in data/):\n` + fresh.join('\n')); process.exit(1); }
console.log(`PASS  no new figures in code (${now.length} still to move; ${base.length - now.length} moved since the baseline)`);
