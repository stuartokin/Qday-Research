// New vulnerabilities in cryptography, certificates and keys, each week (no AI, no cost).
// Reads NIST's NVD data service (records changed in the last few days with a cryptographic weakness, CWE) and
// CISA's Known Exploited Vulnerabilities catalogue (KEV), and keeps the serious ones in data/vulns-new.json. The page
// adds them to the Threats chart, marked new. Every description is the official record's own words, quoted.
// What it reads: agents/vulns.json.
//
//   node scripts/vulns-new.mjs [--dry]      --dry: print what would be kept, write nothing
import fs from 'node:fs';
import path from 'node:path';
import { fetchText } from './text.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const iso = d => d.toISOString().slice(0, 23);
const clip = (s, n = 420) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + ' …' : s; };
export const nvdPage = id => `https://nvd.nist.gov/vuln/detail/${id}`;

// The CVSS base score: NVD's own first, then the reporting organisation's; newest CVSS version first
export function score(cve) {
  const m = cve.metrics || {};
  for (const k of ['cvssMetricV40', 'cvssMetricV31', 'cvssMetricV30']) {
    const list = m[k] || [];
    const pick = list.find(x => x.type === 'Primary') || list[0];
    if (pick?.cvssData?.baseScore != null) return +pick.cvssData.baseScore;
  }
  return null;
}
const cwesOf = cve => (cve.weaknesses || []).flatMap(w => (w.description || []).map(d => d.value)).filter(v => /^CWE-\d+$/.test(v));
// Products named in the record's configurations (cpe:2.3:a:vendor:product:…), as "Vendor Product"
export function products(cve, max = 3) {
  const names = new Set();
  for (const c of cve.configurations || []) for (const n of c.nodes || []) for (const m of n.cpeMatch || []) {
    if (m.vulnerable === false) continue;
    const p = String(m.criteria || '').split(':');
    if (p.length > 4) names.add(`${p[3]} ${p[4]}`.replace(/_/g, ' ').replace(/\b\w/g, x => x.toUpperCase()));
  }
  return [...names].slice(0, max);
}

// A plain product name from the record's own first sentence, when it names none in its configurations (pure; tested).
// "Vulnerability in the Oracle Java SE, …" → Oracle Java SE; "Certifi is a curated …" → Certifi;
// "… in the redis of Synology MailPlus Server before …" → Synology MailPlus Server; "react-native-pure-jwt before …".
export function productFromDesc(desc) {
  const d = String(desc || '').trim(), ok = x => x && x.length <= 50 && x.split(/\s+/).length <= 7 && !/^(a|an|the|improper|use|in|when|if)\b/i.test(x);
  const tries = [
    /^Vulnerability in the (.+?)(?:,| product\b)/,
    /^(.+?) (?:is|are) (?:a|an|the) /,
    / in (?:the )?(?:\w+ of )?([A-Z][\w.\- ]+?) (?:before|prior to|versions?|through|allows)\b/,
    /^(.+?)(?:,| before\b| prior to\b| versions?\b| through\b| contains\b| allows\b)/,
  ];
  for (const re of tries) { const m = d.match(re), x = m && m[1].trim(); if (ok(x)) return x; }
  return null;
}
// The name shown on the chart and in the list: never a bare CVE number if the record names a product (pure; tested)
export function friendlyName(v, cfg) {
  if (v.name && v.name !== v.cve) return v.name;
  const p = productFromDesc(v.quote || v.desc);
  return p ? `${p} ${(cfg.nameSuffix || {})[v.cat] || ''}`.trim() : v.cve;
}

// One NVD record to an entry of the Threats chart, or null if it is not kept (pure; tested)
export function fromNvd(cve, cfg, kev = null) {
  const cwes = cwesOf(cve);
  const cat = cwes.map(c => cfg.cwes[c]).find(Boolean) || (kev ? catByText(kev.shortDescription, cfg) : null);
  if (!cat) return null;
  const s = score(cve);
  if (!kev && (s == null || s < cfg.minScore)) return null;
  const desc = (cve.descriptions || []).find(d => d.lang === 'en')?.value;
  if (!desc) return null;
  const prods = products(cve);
  const date = String(cve.published || '').slice(0, 10);
  const v = {
    name: kev ? `${kev.vendorProject} ${kev.product}` : prods[0] ? prods[0] : cve.id,
    cve: cve.id, year: +date.slice(0, 4), date, cvss: s, cat, cwes,
    affects: kev ? `${kev.vendorProject} ${kev.product}` : prods.join('; ') || 'See the record',
    desc: clip(kev?.shortDescription || desc), quote: clip(desc, 200).replace(/ …$/, ''),
    fix: kev?.requiredAction ? clip(kev.requiredAction, 300) : '',
    url: nvdPage(cve.id), src: kev ? 'CISA KEV and NVD' : 'NVD', kev: !!kev, kevAdded: kev?.dateAdded || null,
  };
  return { ...v, name: friendlyName(v, cfg) };
}
export function catByText(text, cfg) {
  for (const [cat, re] of Object.entries(cfg.matchCat || {})) if (new RegExp(re, 'i').test(text)) return cat;
  return 'proto';
}
// KEV entries added since `since` that are about cryptography (pure; tested)
export function kevPicks(kev, cfg, since) {
  const re = new RegExp(cfg.match, 'i');
  return (kev.vulnerabilities || []).filter(v => v.dateAdded >= since &&
    ((v.cwes || []).some(c => cfg.cwes[c]) || re.test(`${v.vulnerabilityName} ${v.shortDescription}`)));
}
// Kept for good: scored at least foreverScore, or in CISA's exploited list (pure; tested)
export const forever = (v, cfg) => !!cfg.keepForever && (!!v.kev || (v.cvss != null && v.cvss >= (cfg.foreverScore ?? 9)));
// Add the new ones, newest first. Those kept for good stay; the rest drop off after keepDays, at most maxItems of
// them (pure; tested)
export function merge(old, found, today, cfg) {
  const by = new Map(old.map(v => [v.cve, v]));
  for (const v of found) by.set(v.cve, { ...by.get(v.cve), ...v, found: by.get(v.cve)?.found || today });
  const keepFrom = new Date(Date.parse(today) - cfg.keepDays * 864e5).toISOString().slice(0, 10);
  const newest = (a, b) => (b.kevAdded || b.date).localeCompare(a.kevAdded || a.date);
  const all = [...by.values()].map(v => ({ ...v, name: friendlyName(v, cfg) })), keep = all.filter(v => forever(v, cfg)).map(v => ({ ...v, kept: true }));
  const rest = all.filter(v => !forever(v, cfg) && (v.kevAdded || v.date) >= keepFrom).sort(newest).slice(0, cfg.maxItems);
  return [...keep, ...rest].sort(newest);
}

async function getJson(url) {
  for (let i = 0; i < 3; i++) {
    try { return JSON.parse((await fetchText(url, { timeoutMs: 60000, maxBytes: 40_000_000 })).body); }
    catch (e) { if (i === 2) throw e; await sleep(15000); }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const dry = process.argv.includes('--dry');
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'agents', 'vulns.json'), 'utf8'));
  const now = new Date(), from = new Date(now - cfg.lookbackDays * 864e5);
  const today = now.toISOString().slice(0, 10), since = from.toISOString().slice(0, 10);
  const found = [], log = [];
  // NVD: one request per weakness; the service asks automated readers without a key for one request every 6 seconds
  for (const cwe of Object.keys(cfg.cwes)) {
    try {
      const j = await getJson(`${cfg.nvd}?cweId=${cwe}&lastModStartDate=${iso(from)}&lastModEndDate=${iso(now)}`);
      const kept = (j.vulnerabilities || []).map(x => fromNvd(x.cve, cfg)).filter(v => v && v.date >= new Date(now - cfg.keepDays * 864e5).toISOString().slice(0, 10));
      found.push(...kept);
      log.push(`NVD ${cwe}: ${j.totalResults ?? 0} changed, ${kept.length} kept`);
    } catch (e) { log.push(`NVD ${cwe}: failed (${e.message})`); }
    await sleep(6500);
  }
  // KEV: exploited in the wild; look each one up in NVD for its score and products
  try {
    const kev = await getJson(cfg.kev);
    const picks = kevPicks(kev, cfg, since);
    log.push(`KEV: ${(kev.vulnerabilities || []).length} in the catalogue, ${picks.length} added since ${since} about cryptography`);
    for (const k of picks) {
      try {
        const j = await getJson(`${cfg.nvd}?cveId=${k.cveID}`);
        const v = j.vulnerabilities?.[0] && fromNvd(j.vulnerabilities[0].cve, cfg, k);
        if (v) found.push(v);
      } catch (e) { log.push(`KEV ${k.cveID}: NVD look-up failed (${e.message})`); }
      await sleep(6500);
    }
  } catch (e) { log.push(`KEV: failed (${e.message})`); }
  log.forEach(l => console.log(l));
  found.forEach(v => console.log(`NEW  ${v.cve} ${v.cvss ?? '-'} ${v.cat} ${v.kev ? 'KEV ' : ''}${v.name}: ${v.desc.slice(0, 100)}`));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### New vulnerabilities ${today}\n\n${log.map(l => '- ' + l).join('\n')}\n\n${found.length} kept.\n`);
  if (dry) process.exit(0);
  const file = path.join(ROOT, 'data', 'vulns-new.json');
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { items: [] };
  // Not a single source could be read: keep last week's list as it is
  if (log.every(l => /failed/.test(l))) { console.log('Nothing could be read; vulns-new.json left as it was.'); process.exit(0); }
  const out = { _readme: 'New vulnerabilities in cryptography, certificates and keys, from NVD and CISA KEV (scripts/vulns-new.mjs, no AI). Kept for good when scored at least foreverScore or in KEV (kept: true); others for keepDays. desc is the official record\'s own words.', updated: today, showDays: cfg.showDays, items: merge(old.items, found, today, cfg) };
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
}
