// One-off (run 3 Dec 2026): bring the Quantum Observatory's Q-Day evidence into data/.
// Kept as the record of where that data came from. Re-running overwrites only the files it writes.
//
//   node scripts/import-observatory.mjs <path to quantum-observatory checkout>
//
// Scope (plan §9): frontier items in architectures, error-correction, pqc, migration; the cryptanalysis and
// resource-estimation clusters; anything with a non-zero Q-Day impact; plus the core Q-Day items. Published only.
// News: items about an in-scope frontier item. Milestones: all (they are all migration deadlines).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const yaml = require('js-yaml');

const OBS = process.argv[2];
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'data');
const TODAY = new Date().toISOString().slice(0, 10);
const FROM = { repo: 'stuartokin/quantum-observatory', imported: TODAY };

const front = f => { const t = fs.readFileSync(f, 'utf8'); const m = t.match(/^---\n([\s\S]*?)\n---/); return m ? yaml.load(m[1], { schema: yaml.JSON_SCHEMA }) : null; };
const dir = d => fs.readdirSync(path.join(OBS, 'content', d)).filter(f => f.endsWith('.md') && !f.startsWith('_')).map(f => front(path.join(OBS, 'content', d, f))).filter(Boolean);

const CONST = new Set(['architectures', 'error-correction', 'pqc', 'migration']);
const CLUST = new Set(['cryptanalysis', 'resource-estimation']);
const CORE = new Set(['crqc', 'algo-shor', 'algo-grover', 'harvest-now-decrypt-later']);
const inScope = i => (i.status || 'published') === 'published' &&
  (CONST.has(i.constellation) || CLUST.has(i.cluster) || (i.qdayImpact && i.qdayImpact !== 0) || CORE.has(i.id));

const items = dir('frontier').filter(inScope).map(i => ({
  id: i.id, title: i.title, summary: i.summary, plain: i.plain,
  area: i.constellation, cluster: i.cluster || null, readiness: i.readiness || null,
  metrics: (i.metrics || []).map(m => ({ name: m.name, value: String(m.value), unit: m.unit || null, note: m.note || null })),
  qdayImpact: i.qdayImpact ?? 0, qdayReasoning: i.qdayReasoning || null,
  evidence: i.evidence ? { claim: i.evidence.claim, level: i.evidence.level, verified: i.evidence.verified,
    sources: (i.evidence.sources || []).map(s => ({ url: s.url, title: s.title, publisher: s.publisher || null, date: s.date ? String(s.date) : null,
      identifier: s.identifier || null, doi: s.doi || null, role: s.role || null, note: s.note || null })) } : null,
  links: (i.links || []).map(l => ({ to: l.to, relation: l.relation })),
  review: 'imported from the Quantum Observatory; its agents checked it against its sources; not yet checked here',
  from: FROM,
})).sort((a, b) => a.id.localeCompare(b.id));
const ids = new Set(items.map(i => i.id));

const news = dir('news').filter(n => (n.about || []).some(a => ids.has(a))).map(n => ({
  id: n.id, date: String(n.date), headline: n.headline, plain: n.plain, significance: n.significance || null,
  source: n.source ? { url: n.source.url, title: n.source.title, publisher: n.source.publisher, date: String(n.source.date || n.date), kind: n.source.kind || null } : null,
  about: n.about || [], measurements: n.measurements || [],
  validation: n.validation ? { status: n.validation.status, checks: n.validation.checks || [] } : null,
  from: FROM,
})).sort((a, b) => a.date.localeCompare(b.date));

const deadlines = dir('milestones').map(m => ({
  id: m.id, title: m.title, jurisdiction: m.jurisdiction, authority: m.authority, date: String(m.date), kind: m.kind, status: m.status,
  what: m.what, plain: m.plain || null, about: m.about || [],
  source: m.source ? { url: m.source.url, title: m.source.title, publisher: m.source.publisher, date: m.source.date ? String(m.source.date) : null } : null,
  from: FROM,
})).sort((a, b) => a.date.localeCompare(b.date));

const fc = front(path.join(OBS, 'content', 'forecasts', 'q-day.md'));

fs.mkdirSync(path.join(OUT, 'evidence'), { recursive: true });
const w = (f, v) => fs.writeFileSync(path.join(OUT, f), JSON.stringify(v, null, 1) + '\n');
w('evidence/items.json', { _readme: 'Q-Day evidence imported from the Quantum Observatory (scripts/import-observatory.mjs). Each item: claim, evidence level (E1 strongest to E4), dated sources, metrics, and the Observatory\'s Q-Day impact (-3 further … +3 closer) with its reasoning.', items });
w('evidence/news.json', { _readme: 'Dated headlines about the items above, imported from the Quantum Observatory. measurements[] carry dated figures.', news });
w('deadlines.json', { _readme: 'Government and standards deadlines, each with its source. Imported from the Quantum Observatory; the weekly run keeps them current and records wording changes.', deadlines });
w('evidence/observatory-forecast.json', { _readme: "The Quantum Observatory's own Q-Day range and its change log, kept for reference in the clock's history.", forecast: { question: fc.question, estimates: fc.estimates, state: fc.state, on: fc.on, note: fc.note, log: fc.log }, from: FROM });
console.log(`items ${items.length}, news ${news.length}, deadlines ${deadlines.length}`);
console.log('areas:', Object.entries(items.reduce((a, i) => (a[i.area] = (a[i.area] || 0) + 1, a), {})).map(x => x.join(' ')).join(', '));
