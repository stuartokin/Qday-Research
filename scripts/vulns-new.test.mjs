import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fromNvd, kevPicks, merge, score, products } from './vulns-new.mjs';

const cfg = { ...JSON.parse(fs.readFileSync(new URL('../agents/vulns.json', import.meta.url), 'utf8')), minScore: 7 };   // the tests use 7; the real setting may differ
const cve = (o = {}) => ({
  id: 'CVE-2026-0001', published: '2026-11-30T10:00:00.000',
  descriptions: [{ lang: 'en', value: 'Improper certificate validation in Example TLS allows a man-in-the-middle attacker to impersonate servers.' }],
  metrics: { cvssMetricV31: [{ type: 'Secondary', cvssData: { baseScore: 6.1 } }, { type: 'Primary', cvssData: { baseScore: 7.4 } }] },
  weaknesses: [{ description: [{ lang: 'en', value: 'CWE-295' }] }],
  configurations: [{ nodes: [{ cpeMatch: [{ vulnerable: true, criteria: 'cpe:2.3:a:example:example_tls:*:*:*:*:*:*:*:*' }] }] }], ...o });

test('an NVD record with a cryptographic weakness and a high score becomes a chart entry, in its own words', () => {
  const v = fromNvd(cve(), cfg);
  assert.equal(v.cat, 'pki'); assert.equal(v.cvss, 7.4); assert.equal(v.year, 2026); assert.equal(v.date, '2026-11-30');
  assert.equal(v.affects, 'Example Example Tls');
  assert.match(v.desc, /^Improper certificate validation/);
  assert.equal(v.url, 'https://nvd.nist.gov/vuln/detail/CVE-2026-0001');
});

test('low scores, other weaknesses and unscored records are left out (unless exploited, KEV)', () => {
  assert.equal(fromNvd(cve({ metrics: { cvssMetricV31: [{ type: 'Primary', cvssData: { baseScore: 5 } }] } }), cfg), null);
  assert.equal(fromNvd(cve({ weaknesses: [{ description: [{ value: 'CWE-79' }] }] }), cfg), null);
  assert.equal(fromNvd(cve({ metrics: {} }), cfg), null);
  const k = fromNvd(cve({ metrics: {} }), cfg, { vendorProject: 'Example', product: 'TLS', shortDescription: 'Certificate validation flaw.', dateAdded: '2026-12-01', requiredAction: 'Apply updates.' });
  assert.equal(k.kev, true); assert.equal(k.cvss, null); assert.equal(k.fix, 'Apply updates.');
});

test('score prefers the newest CVSS version and NVD\'s own score', () => {
  assert.equal(score({ metrics: { cvssMetricV40: [{ type: 'Secondary', cvssData: { baseScore: 9.3 } }], cvssMetricV31: [{ type: 'Primary', cvssData: { baseScore: 7 } }] } }), 9.3);
  assert.deepEqual(products({ configurations: [] }), []);
});

test('KEV: only entries added since the date that are about cryptography', () => {
  const kev = { vulnerabilities: [
    { cveID: 'A', dateAdded: '2026-12-01', vulnerabilityName: 'OpenSSL flaw', shortDescription: 'x', cwes: [] },
    { cveID: 'B', dateAdded: '2026-12-01', vulnerabilityName: 'VPN command injection', shortDescription: 'OS command injection.', cwes: ['CWE-78'] },
    { cveID: 'C', dateAdded: '2026-12-02', vulnerabilityName: 'Gateway', shortDescription: 'y', cwes: ['CWE-347'] },
    { cveID: 'D', dateAdded: '2026-10-01', vulnerabilityName: 'OpenSSL old', shortDescription: 'z', cwes: [] }] };
  assert.deepEqual(kevPicks(kev, cfg, '2026-11-25').map(v => v.cveID), ['A', 'C']);
});

test('merge keeps the first date found, a year at most, newest first', () => {
  const old = [{ cve: 'X', date: '2025-01-01', found: '2025-01-02' }, { cve: 'Y', date: '2026-11-01', found: '2026-11-02' }];
  const m = merge(old, [{ cve: 'Y', date: '2026-11-01', cvss: 8 }, { cve: 'Z', date: '2026-12-01' }], '2026-12-03', cfg);
  assert.deepEqual(m.map(v => v.cve), ['Z', 'Y']);
  assert.equal(m[1].found, '2026-11-02'); assert.equal(m[1].cvss, 8); assert.equal(m[0].found, '2026-12-03');
});

test('merge keeps CVSS 9+ and KEV records for good; others drop off after keepDays', () => {
  const c = { ...cfg, keepForever: true, foreverScore: 9, keepDays: 90, maxItems: 60 };
  const old = [{ cve: 'OLD9', date: '2024-01-01', cvss: 9.8 }, { cve: 'OLDKEV', date: '2024-02-01', cvss: 7, kev: true, kevAdded: '2024-02-03' }, { cve: 'OLD7', date: '2024-03-01', cvss: 7.5 }];
  const m = merge(old, [{ cve: 'NEW', date: '2026-12-01', cvss: 9.1 }], '2026-12-03', c);
  assert.deepEqual(m.map(v => v.cve), ['NEW', 'OLDKEV', 'OLD9']);
  assert.ok(m.every(v => v.kept));
  // switched off: the old 90-day rule
  assert.deepEqual(merge(old, [], '2026-12-03', { ...c, keepForever: false }).map(v => v.cve), []);
});

test('records that name no product get a plain name from their own first sentence, never a bare CVE number', async () => {
  const { productFromDesc, friendlyName } = await import('./vulns-new.mjs');
  assert.equal(productFromDesc('Vulnerability in the Oracle Java SE, Oracle GraalVM for JDK product of Oracle Java SE (component: JSSE).'), 'Oracle Java SE');
  assert.equal(productFromDesc('Certifi is a curated collection of Root Certificates for validating SSL certificates.'), 'Certifi');
  assert.equal(productFromDesc('A use of cryptographically weak pseudo-random number generator (PRNG) in the redis of Synology MailPlus Server before 4.0.0-21657 allows attackers'), 'Synology MailPlus Server');
  assert.equal(productFromDesc('Improper certificate validation in websocket connections in Canonical pylxd before 2.4.3 allows a network attacker'), 'Canonical pylxd');
  assert.equal(productFromDesc('Dell Secure Connect Gateway - Virtual Edition, versions prior to 5.36.00.16, contains an Improper Certificate Validation vulnerability.'), 'Dell Secure Connect Gateway - Virtual Edition');
  assert.equal(productFromDesc('A flaw was found somewhere in something.'), null);
  const c = { nameSuffix: { pki: 'certificate flaw' } };
  assert.equal(friendlyName({ cve: 'CVE-1', name: 'CVE-1', cat: 'pki', desc: 'react-native-pure-jwt before 3.1.1 on Android contains a signature verification bypass' }, c), 'react-native-pure-jwt certificate flaw');
  assert.equal(friendlyName({ cve: 'CVE-1', name: 'Cesanta Mongoose', cat: 'pki', desc: 'Mongoose is a server' }, c), 'Cesanta Mongoose');
  assert.equal(friendlyName({ cve: 'CVE-1', name: 'CVE-1', cat: 'pki', desc: 'A flaw was found.' }, c), 'CVE-1');
  // merge renames old entries, so the weekly run fixes what is already published
  const out = merge([{ cve: 'CVE-1', name: 'CVE-1', cat: 'pki', cvss: 9.5, date: '2026-12-01', desc: 'Certifi is a curated collection of roots.' }], [], '2026-12-04', { ...cfg, nameSuffix: c.nameSuffix });
  assert.equal(out[0].name, 'Certifi certificate flaw');
});
