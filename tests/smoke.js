// Smoke test: loads the page (and compares / with the archived v3.5 page at /v3/)
// on a laptop and a phone. Checks: no script errors, never wider than the screen, every tab draws,
// the Mosca test answers, and (compare mode) every tab shows the same words as the original.
//
//   node tests/smoke.js                  test /v3/ and /, and compare them
//   node tests/smoke.js --only=/        test one path
//
// Needs Playwright (in CI: npm i playwright; in a cloud session: NODE_PATH=$(npm root -g)).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const ONLY = arg('only');
// '/' is compared with the live page using the ORIGINAL clock (so the comparison still proves that moving the
// data out changed nothing); '/?live' is the same page on the real data the weekly run writes.
const PATHS = ONLY ? [ONLY] : ['/v3/', '/', '/?live'];
const COMPARE = PATHS.includes('/v3/') && PATHS.includes('/');
const REWORDED = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'reword.json'), 'utf8')).changes.map(c => String(c.before || '').toLowerCase().replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g, '$1').replace(/[^a-z0-9]+/g, '')).filter(b => b.length > 12); } catch { return []; } })();
const DEVICES = [
  { name: 'laptop', viewport: { width: 1440, height: 900 } },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'tablet', viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'fold-shut', viewport: { width: 344, height: 882 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: 'fold-open', viewport: { width: 884, height: 1104 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];
const TABS = ['clocks', 'trends', 'stack', 'plan', 'threats', 'vendors', 'exposure', 'learn'];
// What must have been drawn on each tab (element id → at least this many children)
const DRAWN = {
  clocks: { scenario: 2, motion: 2 }, trends: { chartCollapse: 5, chartOutlook: 5, changelog: 3 }, stack: { stack: 4 },
  plan: { chartGantt: 5, regs: 3, nodes: 2, chartSizes: 3 }, threats: { chartVuln: 5, vulnList: 5, attackList: 5 },
  vendors: { chartVendors: 5, chartOrgs: 5 }, exposure: { expQs: 4 }, learn: {},
};

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.mp4': 'video/mp4', '.css': 'text/css' };
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, r) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('not found'); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(srv));
  });
}

let pass = 0, fail = 0;
const T = (dev, p, name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev.padEnd(6)} ${p.padEnd(7)} ${name}${ok ? '' : '  — ' + detail}`); };
// Words on a tab, with the ticking counters and today-relative numbers taken out.
const tabText = page => page.evaluate(() => {
  const v = document.querySelector('.view.active');
  const c = v.cloneNode(true);
  c.querySelectorAll('.chart:has(#chartOrgs), #view-vendors .vhead .lab, .counter, .days, #bufVal, #bufNote, #srCountdown, .zchip, #zChip, #motion, #moscaMoved, .chk, .chksum, .ai5:not(#planTop), .chkm, .srcrow, .minifoot:not([style]), #chartVuln text, #chartGantt text, #chartCollapse text, #chartOutlook text').forEach(x => x.remove());
  // the words as pieces (text nodes), so a block that moved to another tab is still found
  const out = [], w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const t = niceDateStr(n.nodeValue).replace(/\d[\d,]* days? (left|to go)/g, 'N days').replace(/\s+/g, ' ').trim(); if (t) out.push(t); }
  return out;
});

(async () => {
  const srv = await serve();
  const base = `http://localhost:${srv.address().port}`;
  const browser = await chromium.launch();
  // 5.8.0: the Readiness gate is accepted for the visit in every test context (one check below shows it unaccepted)
  { const nc = browser.newContext.bind(browser); browser.newContext = async o => { const c = await nc(o); await c.addInitScript(() => { try { sessionStorage.setItem('qdVendGate', '1'); } catch (e) {} }); return c; }; }
  const texts = {};
  for (const dev of DEVICES) {
    for (const p of PATHS) {
      const ctx = await browser.newContext({ viewport: dev.viewport, isMobile: dev.isMobile, hasTouch: dev.hasTouch, deviceScaleFactor: dev.deviceScaleFactor || 1 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error' && !/favicon|\.mp4/.test(m.text())) errors.push(m.text()); });
      if (COMPARE && p === '/') {
        const clk = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'clock.json'), 'utf8')); clk.positions = clk.positions.slice(0, 1);
        await page.route('**/data/clock.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(clk) }));
        await page.route('**/data/signals.json', r => r.fulfill({ contentType: 'application/json', body: '{"signals":[]}' }));
        // nothing removed, so the words can be compared with the live page
        const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'claims.json'), 'utf8'));
        reg.claims.forEach(c => { if (c.status === 'withdrawn') c.status = 'no-source'; });
        await page.route('**/data/claims.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(reg) }));
      }
      await page.goto(base + p); await page.waitForFunction(() => typeof window.showView === 'function', null, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(600);
      await page.evaluate(() => { if (window.closeWelcome) closeWelcome(); });
      if ((await page.evaluate(() => typeof window.niceDateStr)) !== 'function') await page.addScriptTag({ path: path.join(ROOT, 'dates.js') });
      T(dev.name, p, 'page starts', await page.evaluate(() => typeof window.showView === 'function'));
      for (const t of TABS) {
        if (p === '/v3/' && t === 'exposure') continue;
        await page.evaluate(t => showView(t), t); await page.waitForTimeout(500);
        const counts = await page.evaluate(ids => Object.fromEntries(Object.keys(ids).map(id => [id, (document.getElementById(id) || { childElementCount: -1 }).childElementCount])), DRAWN[t]);
        const short = Object.entries(DRAWN[t]).filter(([id, n]) => counts[id] < n && !(p === '/v3/' && counts[id] === -1));   // new parts exist only in the new page
        T(dev.name, p, `${t} draws`, short.length === 0, JSON.stringify(counts));
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        T(dev.name, p, `${t} not wider than the screen`, wide <= 1, `${wide}px`);
        (texts[`${dev.name} ${t}`] ||= {})[p] = await tabText(page);
        if (p !== '/v3/') {   // every date reads "8 Jan 2034" or "Jan 2034" (quotes, source titles and model names stay exact)
          const odd = await page.evaluate(() => { const out = [], w = document.createTreeWalker(document.querySelector('.view.active'), NodeFilter.SHOW_TEXT);
            const r = /\b\d{4}-\d{2}(-\d{2})?\b|\bSept\b|\b(January|February|March|April|June|July|August|September|October|November|December)\s+(\d{1,2},\s*)?\d{4}/;
            for (let n; (n = w.nextNode());) { const e = n.parentElement; if (e.closest('q,blockquote,a,code,script,style')) continue;
              const m = n.nodeValue.replace(/gpt-[\w.-]+|claude-[\w.-]+/g, '').match(r); if (m) out.push(m[0]); } return out; });
          T(dev.name, p, `${t} dates read like 8 Jan 2034`, odd.length === 0, odd.slice(0, 4).join(' | '));
        }
      }
      // the drawer panes (menu → glossary, sources, methodology …) read the data too
      for (const k of await page.evaluate(() => Object.keys(panes))) {
        const txt = await page.evaluate(k => { open_(k); const b = document.getElementById('paneBody').cloneNode(true); b.querySelectorAll('.chk, .chksum, .ai5, .chkm, .srcrow').forEach(x => x.remove()); document.body.appendChild(b); const t = niceDateStr(b.innerText).replace(/\s+/g, ' ').trim(); b.remove(); close_(); return t; }, k);
        T(dev.name, p, `pane ${k} opens`, txt.length > 20, txt.slice(0, 60));
        (texts[`${dev.name} pane:${k}`] ||= {})[p] = txt;
      }
      await page.evaluate(() => showView('clocks'));
      const verdict = await page.evaluate(() => { const x = document.getElementById('mX'); x.value = 20; x.dispatchEvent(new Event('input')); return document.getElementById('mVerdict').textContent.trim(); });
      T(dev.name, p, 'Mosca test answers', verdict.length > 3, verdict);
      // 5.9.1: the clock cards are never squeezed to a word a line (tablets and small laptops, 4 Dec 2026)
      if (p === '/') { const cw = await page.evaluate(() => { const h = document.querySelector('.clocks.hero'), c = h && h.querySelector('.cl'); return h && c ? c.getBoundingClientRect().width / h.getBoundingClientRect().width : 1; });
        T(dev.name, p, 'clock cards are not squeezed', cw >= 0.3, `${Math.round(cw * 100)}% of the row`); }
      T(dev.name, p, 'no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
  }
  // The clock after it has moved (made-up data): motion, labels, signals, Mosca notice, escaping.
  if (PATHS.includes('/')) {
    const ctx = await browser.newContext({ viewport: DEVICES[0].viewport });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('dialog opened: ' + d.message()); d.dismiss(); });
    await page.route('**/data/clock.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'clock-moved.json') }));
    await page.route('**/data/signals.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'signals-moved.json') }));
    await page.route('**/data/verdicts.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'verdicts-moved.json') }));
    await page.route('**/data/stack.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'stack-moved.json') }));
    await page.route('**/data/readiness.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'readiness-moved.json') }));
    await page.route('**/data/vulns-new.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'vulns-new-moved.json') }));
    await page.route('**/data/gantt.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'gantt-moved.json') }));
    await page.route('**/data/research.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'research-moved.json') }));
    await page.route('**/data/takeaways.json', r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'takeaways-moved.json') }));
    // a reader who last saw the original, with answers that flip when Q-Day moves earlier
    await page.addInitScript(() => localStorage.setItem('qday_mosca', JSON.stringify({ '7,5,weighted': { pos: '2026-07-16', exposed: false } })));
    await page.goto(base + '/'); await page.waitForFunction(() => typeof window.showView === 'function');
    await page.evaluate(() => closeWelcome());
    const m = await page.evaluate(() => { const b = document.getElementById('motion'); const rb = b.querySelector('.mopsbtn'); if (rb) rb.click();   // the reasoning sits behind a button
      return { text: b.innerText, html: b.innerHTML, label: document.getElementById('qScenarioLabel').textContent, links: [...b.querySelectorAll('a')].map(a => a.getAttribute('href')) }; });
    T('moved', '/', 'motion says how far and which way', /6 months earlier than the original/.test(m.text), m.text.slice(0, 160));
    T('moved', '/', 'AI opinions shown with the label and both models', m.text.includes('AI opinion, not a forecast') && m.text.includes('test-model-a') && m.text.includes('test-model-b'));
    T('moved', '/', 'clock counts to the latest position', m.label === 'Most likely', m.label);
    T('moved', '/', 'why it moved lists the signal', m.text.includes('TEST signal'));
    T('moved', '/', 'AI text cannot add markup or script links', !/<script|<img/i.test(m.html) && !m.links.some(h => /^javascript:/i.test(h)), JSON.stringify(m.links));
    const mv = await page.evaluate(() => { const x = document.getElementById('mX'), y = document.getElementById('mY'); x.value = 7; y.value = 5; x.dispatchEvent(new Event('input')); const n = document.getElementById('moscaMoved'); return { hidden: n.hidden, text: n.textContent }; });
    T('moved', '/', 'Mosca says the answer changed because Q-Day moved', !mv.hidden && mv.text.includes('Q-Day moved'), JSON.stringify(mv));
    // Source badges: a confirmed claim shows its checked quote (escaped); the Sources pane explains the checks
    const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'claims.json'), 'utf8'));
    const c0 = reg.claims.find(c => c.id === 'vendors.json:[0].crypto');
    delete c0.parts; delete c0.partsHash; delete c0.reworded;   // 5.9.0: a reworded claim shows its parts instead
    c0.status = 'confirmed'; c0.sources = [{ ...c0.sources[0], status: 'confirmed', quote: 'TEST quote <img src=x onerror=alert(1)>', checked: '2026-12-04' }];
    await page.route('**/data/claims.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(reg) }));
    await page.goto(base + '/'); await page.waitForTimeout(800);
    await page.evaluate(() => { if (window.closeWelcome) closeWelcome(); showView('vendors'); showVendInfo(vendors[0].n); });
    const b = await page.evaluate(() => { const x = [...document.querySelectorAll('#vendInfo .chk-ok')].find(e => /TEST quote/.test(e.textContent)); return x ? { text: x.textContent, imgs: x.querySelectorAll('img').length } : null; });
    T('moved', '/', 'a confirmed claim shows its checked quote', !!b && /TEST quote/.test(b.text), JSON.stringify(b));
    T('moved', '/', 'quotes are escaped', !!b && b.imgs === 0);
    const sp = await page.evaluate(() => { open_('sources'); const t = document.getElementById('paneBody').textContent; close_(); return t; });
    T('moved', '/', 'Sources pane explains the checks', /How the sources are checked/.test(sp) && /claims:/.test(sp), sp.slice(0, 120));
    // Step 5: threats timeline, vendor verdict with history and "under review", Stack views; all escaped and labelled
    const th = await page.evaluate(() => { showView('threats'); const b = document.getElementById('threatFeed'); b.querySelectorAll('.tfi').forEach(r => r.click());   // one line each: a tap opens the detail
      return { text: b.innerText, imgs: b.querySelectorAll('img').length, rpt: [...b.querySelectorAll('a.rpt')].map(a => a.href) }; });
    T('moved', '/', 'Threats timeline lists the threat with its AI line, labelled', /Attack on post-quantum algorithms/.test(th.text) && /TEST meaning/.test(th.text) && /AI opinion/.test(th.text), th.text.slice(0, 200));
    T('moved', '/', 'Threats: AI text escaped; "Report an error" opens a GitHub issue', th.imgs === 0 && th.rpt.length === 2 && th.rpt.every(u => /github\.com\/stuartokin\/Qday-Research\/issues\/new\?title=/.test(u)) && /github\.com\/stuartokin\/Qday-Research\/issues\/new\?title=/.test(th.rpt[0]), JSON.stringify(th.rpt));
    const tk = await page.evaluate(() => { showView('trends'); const b = document.querySelector('#view-trends .aitk'); return b ? { text: b.textContent, imgs: b.querySelectorAll('img').length, links: b.querySelectorAll('sup a').length, others: document.querySelectorAll('.aitk').length } : null; });
    T('moved', '/', 'this week\'s takeaway at the top of the tab, cited, labelled with both models, escaped', !!tk && /TEST takeaway sentence/.test(tk.text) && /AI-written TEST label/.test(tk.text) && /test-model-b/.test(tk.text) && tk.links === 1 && tk.imgs === 0 && tk.others === 1, JSON.stringify(tk).slice(0, 200));
    const how = await page.evaluate(() => { open_('menu'); const m = document.getElementById('paneBody').textContent; open_('methodology'); const t = document.getElementById('paneBody').textContent; close_(); return { menu: /How this works/.test(m), pane: /How this works/.test(t) && /Every week/.test(t) && /Methodology/.test(t) }; });
    T('moved', '/', '"How this works" in the menu and at the top of the methodology pane', how.menu && how.pane, JSON.stringify(how));
    const nv = await page.evaluate(() => { const c = document.querySelector('#vulnList .vuln[data-k="CVE-2026-99999"]'); return { card: c ? c.textContent : null, html: c ? c.innerHTML : '', unscored: !!document.querySelector('#vulnList .vuln[data-k="CVE-2026-99998"]') }; });
    T('moved', '/', 'new vulnerabilities from NVD/KEV listed, marked new, escaped; unscored ones left off', !!nv.card && /exploited \(CISA KEV\)/.test(nv.card) && !/<img|<script/i.test(nv.html) && !nv.unscored, JSON.stringify(nv).slice(0, 200));
    // 5.4: serious records stay for good (not marked new once old); reported attacks become diamonds with a checked quote, escaped
    const s3 = await page.evaluate(() => { showView('threats'); const old = document.querySelector('#vulnList .vuln[data-k="CVE-2024-99997"]'); const nw = document.querySelector('#vulnList .vuln[data-k="CVE-2026-99999"]');
      const a = [...document.querySelectorAll('#attackList .atk')].find(c => /TEST attack/.test(c.textContent));
      const dots = document.querySelectorAll('#chartVuln .newring').length;
      return { old: old ? old.textContent : null, oldNew: old ? !!old.querySelector('.vnew:not(.old)') : null, nwNew: nw ? !!nw.querySelector('.vnew:not(.old)') : null,
        atk: a ? a.textContent : null, atkImgs: a ? a.querySelectorAll('img').length + [...a.querySelectorAll('b')].filter(b => b.textContent === 'x').length : -1, rings: dots }; });
    T('moved', '/', 'CVSS 9+ records stay for good, marked new only in their first month', !!s3.old && s3.oldNew === false && s3.nwNew === true && s3.rings > 0, JSON.stringify(s3).slice(0, 200));
    T('moved', '/', 'a reported attack shows its quote, source and AI-opinion impact, escaped', !!s3.atk && /TEST attack quote <b>x<\/b>/.test(s3.atk) && /TEST agency/.test(s3.atk) && /AI opinion/.test(s3.atk) && s3.atkImgs === 0, JSON.stringify(s3.atk).slice(0, 200));
    // 5.5: research rows join the Plan race (AI text stripped of markup); promised vs delivered and post-quantum traffic on Trends
    const s4 = await page.evaluate(() => { const r = {}; showView('plan'); const row = gantt.find(g => g.region === 'CA');
      r.chip = [...document.querySelectorAll('#view-plan .cchips button')].some(b => /Canada/.test(b.textContent));
      r.clean = !!row && !/[<>]/.test(row.body + row.marks.map(m => m.l + m.d).join('')); r.badUrl = row ? row.marks.map(m => m.url).join(' ') : '';
      showGanttInfo(row, row.marks[0], { clientX: 10, clientY: 10 }); const gi = document.getElementById('ganttInfo'); r.info = gi.textContent; r.infoImgs = gi.querySelectorAll('img,script').length;
      showView('trends'); r.pvd = document.querySelectorAll('#dPvd circle.pvd').length; r.pqt = document.querySelectorAll('#dPqt circle.pqt').length;
      document.querySelector('#dPvd circle.pvd').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); const D = document.getElementById('ddrawer');
      r.drawer = D && !D.hidden ? D.textContent : ''; r.drawerImgs = D ? D.querySelectorAll('.dlist img, .dlist b b').length : -1; r.js = D ? [...D.querySelectorAll('a')].some(a => /^javascript/i.test(a.getAttribute('href') || '')) : true; dDrawerClose();
      document.querySelector('#dPqt circle.pqt').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); r.js2 = [...D.querySelectorAll('a')].some(a => /^javascript/i.test(a.getAttribute('href') || '')); r.pqDrawer = D.textContent; dDrawerClose(); showView('clocks'); return r; });
    T('moved', '/', 'a country added by the research joins the Plan race; its text is stripped of markup; quote and label shown', s4.chip && s4.clean && !/javascript/i.test(s4.badUrl) && /TEST quote 2026 <img src=x>/.test(s4.info) && /quotes checked word for word/.test(s4.info) && s4.infoImgs === 0, JSON.stringify(s4).slice(0, 300));
    T('moved', '/', 'promised vs delivered and post-quantum traffic drawn; a tap lists the checked quotes, escaped, no unsafe links', s4.pvd === 2 && s4.pqt === 2 && /TEST delivered quote <b>x<\/b>/.test(s4.drawer) && /TEST promised quote/.test(s4.drawer) && s4.drawerImgs === 0 && !s4.js && !s4.js2 && /TEST 38% quote/.test(s4.pqDrawer), JSON.stringify(s4).slice(0, 300));
    // 5.7: the ransomware layer, two series from the research (fixture): both shades drawn, a year gives both numbers, escaped
    const vol = await page.evaluate(() => { showView('threats'); const r = {}; r.solid = document.querySelectorAll('#chartVuln .vdot.vs').length; r.faint = document.querySelectorAll('#chartVuln .vdot.vf').length;
      r.pills = document.querySelectorAll('#chartVuln .vpill').length; const vn = document.getElementById('volNote'); r.note = vn && !vn.hidden ? vn.textContent : ''; r.noteTags = vn ? vn.querySelectorAll('i:not(.vs),b').length : -1;
      const p = [...document.querySelectorAll('#chartVuln .vpill')].find(x => /^2024/.test(x.getAttribute('aria-label') || '')); p && p.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      r.tip = document.getElementById('tip').textContent; hideTip(); toggleCat('vol'); r.offDots = document.querySelectorAll('#chartVuln .vdot').length; r.offNote = document.getElementById('volNote').hidden; toggleCat('vol'); showView('clocks'); return r; });
    T('moved', '/', 'ransomware layer: FBI complaints solid, leak-site victims faint, both numbers per year, sources named, switch off works', vol.solid > 0 && vol.faint > 0 && vol.pills === 5 && /FBI/.test(vol.note) && /leak sites/.test(vol.note) && vol.noteTags === 0 && /3,100 ransomware complaints/.test(vol.tip) && /6,000 victims/.test(vol.tip) && vol.offDots === 0 && vol.offNote, JSON.stringify(vol).slice(0, 300));
    const vv = await page.evaluate(() => { showView('vendors'); showVendInfo('Cloudflare'); const b = document.querySelector('#vendInfo .vblock'); return b ? { text: b.textContent, imgs: b.querySelectorAll('img').length, now: (b.querySelector('.vnow') || {}).textContent } : null; });
    T('moved', '/', 'vendor verdict: latest agreed shown, disputed one under review, history', !!vv && /moved forward/.test(vv.now) && /TEST under review/.test(vv.text) && /History \(3\)/.test(vv.text) && /Report an error/.test(vv.text), JSON.stringify(vv));
    T('moved', '/', 'vendor verdict escaped', !!vv && vv.imgs === 0);
    const rd = await page.evaluate(() => { const b = document.querySelector('#vendInfo .rblock'); return b ? { text: b.textContent, imgs: b.querySelectorAll('img').length, orig: !!b.querySelector('details.rorig'), links: b.querySelectorAll('.rlist a').length } : null; });
    T('moved', '/', 'Readiness: checked sentences with their pages, stage, review note, label; original kept underneath', !!rd && /TEST product sentence/.test(rd.text) && /in use/.test(rd.text) && /TEST stage under review/.test(rd.text) && /AI-written TEST label/.test(rd.text) && rd.orig, JSON.stringify(rd).slice(0, 300));
    T('moved', '/', 'Readiness text escaped', !!rd && rd.imgs === 0);
    const ov = await page.evaluate(() => { showOrgInfo(orgs[0].n); return (document.querySelector('#orgInfo .vblock') || {}).textContent || ''; });
    T('moved', '/', 'organisation without a verdict says so', /Not judged by the weekly run yet/.test(ov), ov.slice(0, 80));
    const sv = await page.evaluate(() => { showView('stack'); return document.getElementById('stack').textContent; });
    T('moved', '/', 'Stack shows both AIs\' views, labelled', /test-model-a/.test(sv) && /TEST stack why/.test(sv) && /AI opinion/.test(sv), sv.slice(0, 120));
    // Sources shown where the claims are: under the charts, on Plan milestones, in Learn
    const sr = await page.evaluate(() => { showView('trends'); const t = document.getElementById('chartCollapseSrc'); showView('plan'); const g = document.getElementById('chartGanttSrc');
      return { trends: t ? t.querySelectorAll('a').length : -1, gantt: g ? g.querySelectorAll('a').length : -1, regs: document.querySelectorAll('#regs .milestone .chkm').length, nodes: document.querySelectorAll('#nodes .chkm').length }; });
    T('moved', '/', 'checked sources linked under the Trends and Plan charts, and on milestones', sr.trends > 0 && sr.gantt > 0 && sr.regs > 0 && sr.nodes > 0, JSON.stringify(sr));
    T('moved', '/', 'no script errors or pop-ups', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // Step 5 parts on a phone, with long model names: never wider than the screen
  if (PATHS.includes('/')) {
    const ctx = await browser.newContext({ viewport: DEVICES[1].viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    for (const [f, fx] of [['signals', 'signals-moved'], ['verdicts', 'verdicts-moved'], ['stack', 'stack-moved'], ['clock', 'clock-moved'], ['readiness', 'readiness-moved'], ['takeaways', 'takeaways-moved']]) await page.route(`**/data/${f}.json`, r => r.fulfill({ path: path.join(__dirname, 'fixtures', fx + '.json') }));
    await page.goto(base + '/'); await page.waitForFunction(() => typeof window.showView === 'function'); await page.evaluate(() => closeWelcome());
    for (const [t, act] of [['trends', ''], ['threats', ''], ['vendors', "showVendInfo('Cloudflare')"], ['stack', "document.querySelectorAll('#stack .comp').forEach(c => toggleCard(c))"]]) {
      await page.evaluate(([t, act]) => { showView(t); if (act) eval(act); }, [t, act]); await page.waitForTimeout(300);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      T('phone', 'step5', `${t} AI parts not wider than the screen`, wide <= 1, `${wide}px`);
    }
    T('phone', 'step5', 'no script errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // The clock timeline: drawn, every label inside the picture, the Mosca bar, no motion when the reader asks for none
  if (PATHS.includes('/')) for (const dev of DEVICES) for (const motion of ['no-preference', 'reduce']) {
    const ctx = await browser.newContext({ viewport: dev.viewport, isMobile: dev.isMobile, hasTouch: dev.hasTouch, deviceScaleFactor: dev.deviceScaleFactor || 1, reducedMotion: motion });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '/'); await page.waitForFunction(() => typeof window.showView === 'function', null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(600); await page.evaluate(() => { if (window.closeWelcome) closeWelcome(); });
    const tag = motion === 'reduce' ? 'clock, reduced motion' : 'clock';
    if (motion === 'reduce') {
      await page.waitForTimeout(300);
      const anims = await page.evaluate(() => document.getElementById('qtlSvg').getAnimations({ subtree: true }).length);
      T(dev.name, tag, 'the timeline does not move', anims === 0, `${anims} animations`);
    } else await page.waitForTimeout(3800);
    const out = () => page.evaluate(() => { const svg = document.getElementById('qtlSvg'), W = svg.getBoundingClientRect().width, bad = [];
      svg.querySelectorAll('text').forEach(t => { const b = t.getBBox(); if (b.width && (b.x < -1 || b.x + b.width > W + 1)) bad.push(`${t.textContent} (${Math.round(b.x)}–${Math.round(b.x + b.width)} of ${Math.round(W)})`); });
      return { n: svg.childElementCount, q: !!svg.querySelector('.qmark'), answer: document.getElementById('qAnswer').textContent.trim(), bad }; });
    for (const sc of ['fast', 'weighted', 'cautious']) {
      await page.evaluate(sc => setScenario(sc), sc); await page.waitForTimeout(100);
      const r = await out();
      T(dev.name, tag, `${sc}: timeline drawn with the Q-Day marker and an answer`, r.n > 5 && r.q && r.answer.length > 20, r.answer.slice(0, 60));
      T(dev.name, tag, `${sc}: every label inside the timeline`, r.bad.length === 0, r.bad.slice(0, 3).join(' | '));
    }
    await page.evaluate(() => goMosca()); await page.waitForTimeout(200);
    for (const [x, want] of [[20, /Exposed/], [0, /On track/]]) {
      await page.evaluate(x => { const e = document.getElementById('mX'); e.value = x; e.dispatchEvent(new Event('input')); document.getElementById('mY').value = 1; document.getElementById('mY').dispatchEvent(new Event('input')); }, x);
      await page.waitForTimeout(150);
      const t = await page.evaluate(() => document.getElementById('qtlSvg').textContent);
      T(dev.name, tag, `Mosca bar on the timeline (X=${x})`, want.test(t), t.slice(-80));
      const r = await out();
      T(dev.name, tag, `Mosca labels inside the timeline (X=${x})`, r.bad.length === 0, r.bad.slice(0, 3).join(' | '));
    }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    T(dev.name, tag, 'not wider than the screen', wide <= 1, `${wide}px`);
    T(dev.name, tag, 'no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // New evidence from the weekly run (made-up): Trends points and log, the Plan's deadline list, escaping
  if (PATHS.includes('/')) for (const dev of [DEVICES[0], DEVICES[3]]) {
    const ctx = await browser.newContext({ viewport: dev.viewport, isMobile: dev.isMobile, hasTouch: dev.hasTouch, deviceScaleFactor: dev.deviceScaleFactor || 1 });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const src = (u) => ({ url: 'https://example.org/' + u, title: 'T', publisher: 'example.org', date: '2026-09-01', quote: 'q' });
    const sig = [
      { id: 's1', date: '2026-09-01', direction: 'closer', kind: 'estimate', title: 'Fewer qubits <img src=x onerror=alert(1)>', summary: 's', source: src(1), point: { series: 'qubits-required', target: 'rsa-2048', year: 2026, qubits: 8e5, as: '800,000', kind: 'cat' } },
      { id: 's2', date: '2026-10-01', direction: 'closer', kind: 'hardware', title: 'A record machine', summary: 's', source: src(2), point: { series: 'qubits-built', target: 'other', year: 2026, qubits: 3000, as: '3,000' } },
      { id: 's3', date: '2026-11-01', dateApprox: 'month', direction: 'none', kind: 'deadline', title: 'A new deadline', summary: 's', source: src(3) },
    ];
    await page.route('**/data/signals.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ signals: sig }) }));
    await page.goto(base + '/'); await page.waitForFunction(() => typeof window.showView === 'function', null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(600); await page.evaluate(() => { if (window.closeWelcome) closeWelcome(); showView('trends'); });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ pts: document.querySelectorAll('#chartCollapse rect.ai5').length, log: document.querySelectorAll('#changelog .logitem.new').length,
      first: document.querySelector('#changelog .logitem.new span')?.textContent || '', img: !!document.querySelector('#changelog img'),
      plan: document.querySelectorAll('#planNew .logitem').length }));
    T(dev.name, 'new evidence', 'Trends chart shows the new points (RSA target)', r.pts === 2, `${r.pts}`);
    T(dev.name, 'new evidence', "Trends 'What's changed' lists them first, newest first", r.log === 2 && /record machine/.test(r.first), r.first.slice(0, 40));
    T(dev.name, 'new evidence', 'titles are shown as text, never as markup', !r.img);
    T(dev.name, 'new evidence', 'Plan lists the new deadline', r.plan === 1, `${r.plan}`);
    const extra = await page.evaluate(() => ({ dashed: document.querySelectorAll('#chartCollapse rect.ai5[stroke-dasharray]').length, when: document.querySelector('#planNew time')?.textContent }));
    T(dev.name, 'new evidence', 'a cat-qubit point is drawn dashed', extra.dashed === 1, `${extra.dashed}`);
    T(dev.name, 'new evidence', 'evidence dated only by its month shows the month', extra.when === 'Nov 2026', extra.when);
    await page.evaluate(() => { setTarget('ecc'); drawCollapse(); });
    T(dev.name, 'new evidence', 'ECC target: only the built point', await page.evaluate(() => document.querySelectorAll('#chartCollapse rect.ai5').length) === 1);
    // Plan, top: plain sentence, layers that open, one race row per country, chips that switch the card
    const pt = await page.evaluate(() => { showView('plan'); const r = { head: document.querySelector('#planPlain .phead')?.textContent || '', rows: document.querySelectorAll('#chartGantt g.rrow').length, tiles: document.querySelectorAll('#planTiles .ptile').length };
      const lb = document.querySelector('#planPlain .lb'); lb.click(); r.open = !document.getElementById('planLEx').hidden; lb.click(); r.closed = document.getElementById('planLEx').hidden;
      raceSel('EU'); r.card = document.getElementById('planWho')?.textContent || ''; r.euHead = document.querySelector('#planPlain .phead')?.textContent || ''; r.euTile = document.querySelector('#planTiles .ptile .k')?.textContent || '';
      raceSel('all'); r.allHead = document.querySelector('#planPlain .phead')?.textContent || ''; r.allTiles = document.querySelectorAll('#planTiles .ptile').length; raceSel('UK'); return r; });
    T(dev.name, 'plan', 'plain sentence, key numbers and one race row per country', /quantum-safe/.test(pt.head) && pt.tiles === 3 && pt.rows >= 5, JSON.stringify(pt).slice(0, 120));
    T(dev.name, 'plan', 'Explain it opens and closes; a country chip switches the card', pt.open && pt.closed && /European Union/.test(pt.card), pt.card);
    T(dev.name, 'plan', 'the sentence and numbers follow the country; All compares them', /^EU member states/.test(pt.euHead) && /roadmap/.test(pt.euTile) && /Most plans/.test(pt.allHead) && pt.allTiles === 3, pt.euHead.slice(0, 40) + ' | ' + pt.allHead.slice(0, 40));
    // Dashboard layer (dash.js): key numbers and drawn charts on each tab, "This week" as one sentence, compact feed, rail on wide screens
    const dsh = await page.evaluate(() => { const r = {}; ['clocks','trends','stack','threats','vendors'].forEach(t => { showView(t); const d = document.getElementById('dash-' + t);
        r[t] = d ? { tiles: d.querySelectorAll('.dtile').length, svgs: [...d.querySelectorAll('svg'), ...(t === 'threats' ? document.querySelectorAll('#thPair svg') : [])].filter(s => s.childElementCount > 3).length, heat: d.querySelectorAll('.hc').length } : null; });
      showView('trends'); const wk = document.querySelector('#view-trends .aitk'); const shut = wk && getComputedStyle(wk).display === 'none';
      const tkr = document.getElementById('ticker'); const rd = tkr && tkr.querySelector('.tkread'); rd && rd.click(); const open = wk && getComputedStyle(wk).display !== 'none' && getComputedStyle(wk.querySelector('p')).display !== 'none';
      const btn = wk && wk.querySelector('.tkmore'); btn && btn.click(); const shutAgain = wk && getComputedStyle(wk).display === 'none';
      const tki = tkr ? tkr.querySelectorAll('.tktrack > .tki').length : 0, tkLab = tkr ? tkr.textContent : '', tkWeek = tkr ? tkr.querySelectorAll('.tktrack > .tki-week').length : 0;
      tkr && tkr.querySelector('.tkall').click(); const tkAll = tkr ? tkr.querySelectorAll('.tktrack > .tki').length : 0; tkr && tkr.querySelector('.tkall').click();
      showView('plan'); const tkPlan = [...document.querySelectorAll('#ticker .tktrack > .tki:not(.tki-week) .tkb')].map(b => b.textContent);
      const chip = document.getElementById('qChip'), pop = document.getElementById('qPop'); chip && chip.click(); const popTxt = pop && !pop.hidden ? pop.textContent : ''; chip && chip.click();
      const chipTxt = chip ? chip.innerText : '', chipVis = chip ? chip.getBoundingClientRect().width > 0 : false;
      showView('threats'); const row = document.querySelector('#threatFeed .tfi'); const det = row && row.querySelector('.tdet'); const hid = det ? getComputedStyle(det).display === 'none' : null; row && row.click(); const shown = det && getComputedStyle(det).display !== 'none'; row && row.click();
      const tb = document.querySelector('.tabbar').getBoundingClientRect();
      showView('clocks'); return { r, shut, open, shutAgain, tki, tkLab, tkWeek, tkAll, tkPlan, popTxt, chipTxt, chipVis, still: document.getElementById('ticker').classList.contains('still'), hid, shown, rail: tb.height > tb.width, w: innerWidth }; });
    T(dev.name, 'dash', 'every tab opens with key numbers and drawn charts', ['trends','threats','vendors'].every(t => dsh.r[t] && dsh.r[t].tiles === 4) && dsh.r.clocks.tiles === 0 && dsh.r.clocks.svgs === 2 && dsh.r.trends.svgs >= 2 && dsh.r.threats.svgs === 1 && dsh.r.stack.svgs === 1 && dsh.r.vendors.heat > 0, JSON.stringify(dsh.r));
    T(dev.name, 'ticker', '"This week" is a ticker; Read all opens the full text, Show less hides it', dsh.shut && dsh.open && dsh.shutAgain, JSON.stringify([dsh.shut, dsh.open, dsh.shutAgain]));
    T(dev.name, 'ticker', 'labelled AI summary, with the week\'s sentences and checked evidence; All shows more', /AI summary of checked sources/.test(dsh.tkLab) && dsh.tkWeek > 0 && dsh.tki > dsh.tkWeek && dsh.tkAll > dsh.tki, JSON.stringify([dsh.tki, dsh.tkWeek, dsh.tkAll]));
    T(dev.name, 'ticker', 'follows the tab: Plan shows deadlines only', dsh.tkPlan.every(b => b === 'Deadline'), dsh.tkPlan.join(','));
    T(dev.name, 'ticker', 'moves on laptop and tablet, a still swipe strip on phones', dsh.still === (dsh.w < 700), JSON.stringify([dsh.still, dsh.w]));
    T(dev.name, 'header', 'Q-Day chip shows the date (and headroom from tablet up); its panel has the answer', dsh.chipVis && /Q-Day (Q[1-4]|\w{3}) \d{4}/.test(dsh.chipTxt) && (dsh.w < 700 || /headroom/.test(dsh.chipTxt)) && /NCSC deadline/.test(dsh.popTxt) && /Estimates, not predictions/.test(dsh.popTxt), dsh.chipTxt + ' | ' + dsh.popTxt.slice(0, 80));
    T(dev.name, 'dash', 'threat feed: one line each, a tap opens the detail', dsh.hid === null || (dsh.hid && dsh.shown), JSON.stringify([dsh.hid, dsh.shown]));
    T(dev.name, 'dash', 'tabs are a rail on the left from laptop width, a bar below on smaller screens', dsh.rail === (dsh.w >= 1200), JSON.stringify([dsh.rail, dsh.w]));
    // 5.1: the clocks come first with rings and a headroom gauge; charts open their items; Your exposure works
    const v51 = await page.evaluate(async () => { const r = {}; showView('clocks'); const v = document.getElementById('view-clocks');
      const cl = v.querySelector('.clocks'), tl = document.getElementById('qTimeline');
      r.order = !!(cl.compareDocumentPosition(tl) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(tl.compareDocumentPosition(document.getElementById('dash-clocks')) & Node.DOCUMENT_POSITION_FOLLOWING);
      r.rings = [...v.querySelectorAll('.cring .rf')].filter(c => +c.getAttribute('stroke-dashoffset') < +c.getAttribute('stroke-dasharray')).length;
      r.ringTxt = [...v.querySelectorAll('.cring .crt b')].map(b => b.textContent);
      r.gauge = parseFloat(v.querySelector('.hgauge .hp').style.width) || 0;
      showView('threats'); const hit = [...document.querySelectorAll('#dThYear .dhit')].find(h => /: [1-9]/.test(h.getAttribute('aria-label')));
      hit && hit.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); const D = () => document.getElementById('ddrawer');
      r.drawer = D() && !D().hidden ? D().querySelectorAll('.ditem').length : 0; r.drawerLinks = D() ? D().querySelectorAll('.ditem b').length : 0; dDrawerClose();
      // the flaws strip follows the landscape's category chips; the landscape is at the top
      const before = document.querySelectorAll('#dThYear .dbar').length; const cc = document.querySelector('#catFilter .catchip[data-c="proto"]') || document.querySelector('#catFilter .catchip'); cc && cc.click();
      r.toggled = document.querySelectorAll('#dThYear .dbar').length < before; cc && cc.click();
      const land = document.getElementById('chartVuln').closest('.chart'); r.landTop = !!(document.getElementById('dash-threats').compareDocumentPosition(land) & Node.DOCUMENT_POSITION_FOLLOWING) && land.contains(document.getElementById('dThYear'));
      r.repTitle = document.querySelector('#thPair .dcard .dt')?.textContent || '';
      // the side panel: text size, keep open, move (remembered)
      hit && hit.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); D().querySelector('.dfs[data-f="1"]').click(); D().querySelector('.dpin').click();
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); const ps = JSON.parse(localStorage.getItem('qday_panel') || '{}');
      r.panel = !D().hidden && ps.pin === true && ps.fs > 1 && D().style.getPropertyValue('--dz') == ps.fs; D().querySelector('.dpin').click(); D().querySelector('.dfs[data-f="-1"]').click(); dDrawerClose(); localStorage.removeItem('qday_panel');
      document.querySelector('#dThMonth .dctl button[data-r="12"]')?.click(); r.range12 = document.querySelectorAll('#dThMonth .dhit').length; document.querySelector('#dThMonth .dctl button[data-r="6"]')?.click();
      showView('vendors'); document.querySelectorAll('#dHeat .hs')[0]?.click(); const first = document.querySelector('#dHeat .hc span')?.textContent; const col = [...document.querySelectorAll('#dHeat .hgrid')][0];
      r.sorted = !!first; document.querySelector('#dHeat .hs[data-c="-1"]')?.click();
      document.querySelector('#chartOrgs .secbar')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); r.sector = D() && !D().hidden ? D().querySelectorAll('.ditem').length : 0; dDrawerClose();
      showView('clocks'); goMosca(); r.mosca = curView() === 'exposure' && !!document.querySelector('#expRes #erSvg') && !!document.querySelector('#expRes #mX') && !document.querySelector('#expHold #moscaForm')?.offsetParent;
      const pick = (q, i) => document.querySelectorAll(`#expQs .eq[data-q="${q}"] .eopt`)[i].click();
      setAssess('tech'); [...document.querySelectorAll('#assessQs button[onclick^="pickAns"]')].filter(b => /pickAns\(\d+,0,/.test(b.getAttribute('onclick'))).forEach(b => b.click());
      r.persona = document.querySelectorAll('#expPersona #assessQs .q, #expPersona #assessQs fieldset, #expPersona #assessQs > div').length; r.aY = aY;
      pick('sector', 0); pick('country', 0); pick('life', 1); pick('hndl', 1);
      const more = document.getElementById('erMore'); if (document.getElementById('expRes').classList.contains('mini')) more.click();
      r.res = document.getElementById('expRes').innerText; r.stored = !!localStorage.getItem('qday_exposure');
      document.querySelector('#expRes button[data-act="apply"]').click(); r.x = +document.getElementById('mX').value; r.y = +document.getElementById('mY').value;
      document.querySelector('#expRes button[data-act="clear"]').click(); r.cleared = /Choose who you are/.test(document.getElementById('expRes').innerText);
      r.learnTab = getComputedStyle(document.querySelector('.tab[data-v="learn"]')).display !== 'none'; r.learnMenu = getComputedStyle(document.querySelector('#hmenu .mlearn')).display !== 'none';
      showView('clocks'); await new Promise(f => setTimeout(f, 120)); r.tlW = document.getElementById('qtlSvg').getBoundingClientRect().width; r.boxW = tl.getBoundingClientRect().width; return r; });
    T(dev.name, 'clocks', 'the clocks come first, then the timeline, then the key numbers', v51.order, JSON.stringify(v51.order));
    T(dev.name, 'clocks', 'each clock has a ring and years left; the headroom gauge is filled', v51.rings === 2 && v51.ringTxt.every(t => /^\d+\.\d$/.test(t)) && v51.gauge > 0, JSON.stringify([v51.rings, v51.ringTxt, v51.gauge]));
    T(dev.name, 'charts', 'a bar opens its items (with sources) in the side panel', v51.drawer > 0 && v51.drawerLinks > 0, JSON.stringify([v51.drawer, v51.drawerLinks]));
    T(dev.name, 'charts', 'a category chip filters the flaws strip too; range shows twelve months', v51.toggled && v51.range12 === 12, JSON.stringify([v51.toggled, v51.range12]));
    T(dev.name, 'threats', 'the tiles come first, then the landscape with the flaws strip; reports chart renamed', v51.landTop && /papers, news, warnings/.test(v51.repTitle), JSON.stringify([v51.landTop, v51.repTitle]));
    T(dev.name, 'charts', 'side panel: larger text and Keep open are remembered; a tap outside leaves it open', v51.panel, JSON.stringify(v51.panel));
    T(dev.name, 'charts', 'vendor grid sorts by a column; a sector opens its examples', v51.sorted && v51.sector > 0, JSON.stringify([v51.sorted, v51.sector]));
    T(dev.name, 'exposure', 'the Mosca test lives on Your exposure; the button goes there', v51.mosca);
    T(dev.name, 'exposure', 'fuller check: result, deadline, actions; stored; applies X and Y; clears', /Exposure: /.test(v51.res) && /deadline/i.test(v51.res) && /Five things/i.test(v51.res) && v51.stored && v51.x === 4 && v51.y === v51.aY && v51.aY > 0 && v51.cleared && /Readiness level/i.test(v51.res) && /Exposed by|On track/.test(v51.res), v51.res.slice(0, 120) + JSON.stringify([v51.x, v51.y, v51.cleared]));
    T(dev.name, 'exposure', 'Learn is a tab from tablet up and in the menu on phones', v51.learnTab === (dev.viewport.width >= 700) && v51.learnMenu === (dev.viewport.width < 700), JSON.stringify([v51.learnTab, v51.learnMenu]));
    T(dev.name, 'clocks', 'the timeline is drawn at full width after coming back to Clocks', Math.abs(v51.tlW - v51.boxW) < 60, JSON.stringify([v51.tlW, v51.boxW]));
    // 5.2: Clocks decluttered; scenario buttons in the clock; month precision; probability curve; page text size; tab name; weak sectors
    const v52 = await page.evaluate(() => { const r = {}; showView('clocks'); const v = document.getElementById('view-clocks');
      r.scenIn = !!v.querySelector('.cl.threat #scenario .sbtn'); r.qDate = document.getElementById('qDate').textContent;
      r.prob = document.querySelectorAll('#dProb circle').length; r.read = document.querySelector('#dProb .dread')?.textContent || ''; r.sum = document.getElementById('dSumLine')?.textContent || '';
      r.tab = document.querySelector('.tab[data-v="exposure"]').textContent.trim();
      pageFs(1); r.zoom = document.querySelector('.appmain').style.zoom; r.fsStored = localStorage.getItem('qday_fs'); pageFs(0); r.zoomOff = document.querySelector('.appmain').style.zoom;
      r.lowSec = secStats().filter(s => s.low).length; r.lowLast = (() => { const S = secStats(); const i = S.findIndex(s => s.low); return i < 0 || S.slice(i).every(s => s.low); })();
      r.welcomed = !!localStorage.getItem('qday_welcomed'); return r; });
    T(dev.name, 'clocks', 'scenario buttons sit inside the Q-Day clock; the date is a quarter (5.8.0)', v52.scenIn && /^Q[1-4] \d{4}shown to the quarter/.test(v52.qDate), v52.qDate);
    T(dev.name, 'clocks', 'chance-by-year chart with survey points and a readout; one summary line under the timeline', v52.prob >= 4 && /about \d+%/.test(v52.read) && /checked items this month/.test(v52.sum), v52.read + ' | ' + v52.sum);
    T(dev.name, 'page', 'A+ enlarges the whole page and is remembered; A resets', v52.zoom === '1.1' && v52.fsStored === '1.1' && v52.zoomOff === '', JSON.stringify([v52.zoom, v52.fsStored, v52.zoomOff]));
    T(dev.name, 'page', 'the tab is called "Your Exposure"; the welcome is remembered after closing', v52.tab === 'Your Exposure' && v52.welcomed, JSON.stringify([v52.tab, v52.welcomed]));
    T(dev.name, 'vendors', 'sectors resting on one view are marked and ranked last', v52.lowLast, JSON.stringify([v52.lowSec, v52.lowLast]));
    // 5.3: the guided demo (voice muted in the rig) walks the tabs with live numbers; back, next, pause, close
    const dm = await page.evaluate(async () => { const w = ms => new Promise(f => setTimeout(f, ms)); const r = {};
      localStorage.setItem('qday_demo', JSON.stringify({ mute: true, rate: 1 })); startDemo(); await w(300);
      r.cap0 = demoState().cap; r.tab0 = curView(); r.ring = getComputedStyle(document.querySelector('.demoring')).opacity;
      document.querySelector('#demoBar [data-a="next"]').click(); await w(50); r.i1 = demoState().i;
      document.querySelector('#demoBar [data-a="play"]').click(); r.paused = demoState().paused;
      startDemo(5); await w(250); r.tab5 = curView(); r.cap5 = demoState().cap;
      document.querySelector('#demoBar [data-a="back"]').click(); r.i4 = demoState().i;
      document.querySelector('#demoBar [data-a="close"]').click(); r.closed = document.getElementById('demoBar').hidden && !demoState().on;
      localStorage.removeItem('qday_demo'); showView('clocks'); return r; });
    T(dev.name, 'demo', 'guided demo: live date in the caption, tabs follow, next/back/pause/close work', /[A-Z][a-z]{2} \d{4}/.test(dm.cap0) && dm.tab0 === 'clocks' && dm.i1 === 1 && dm.paused && dm.tab5 === 'trends' && /meet around \d{4}/.test(dm.cap5) && dm.i4 === 4 && dm.closed, JSON.stringify(dm).slice(0, 200));
    // 5.4: New this month and year range filter the landscape, flaws and cards; a point opens the side panel; score age; this week's image
    const v54 = await page.evaluate(async () => { const r = {}; showView('threats'); const n = () => [document.querySelectorAll('#chartVuln .vhit, #chartVuln circle, #chartVuln path').length, document.querySelectorAll('#vulnList .vuln').length];
      const all = n(); r.x0all = +document.getElementById('chartVuln').dataset.x0;
      document.querySelector('#thCtl button[data-y="5"]')?.click(); r.x05 = +document.getElementById('chartVuln').dataset.x0; r.five = n();
      document.querySelector('#thCtl button[data-y="0"]')?.click(); document.querySelector('#thCtl button[data-th="new"]')?.click(); r.newOnly = n(); r.pressed = document.querySelector('#thCtl button[data-th="new"]')?.getAttribute('aria-pressed');
      document.querySelector('#thCtl button[data-th="new"]')?.click(); r.back = n(); r.all = all;
      focusThreatCard('v', vulns[0].cve); const D = document.getElementById('ddrawer'); r.panel = D && !D.hidden; r.cardBtn = !!(D && D.querySelector('.dcardbtn')); dDrawerClose();
      showView('vendors'); showVendInfo(vendors[0].n); r.age = (document.querySelector('#vendInfo .vscored') || {}).textContent || ''; r.hage = document.querySelectorAll('#dHeat .hage').length;
      const m = document.querySelector('#hmenu a.mshareimg'); r.img = m ? m.getAttribute('href') : ''; r.og = (document.querySelector('meta[property="og:image"]') || {}).content || '';
      showView('plan'); const gs = document.getElementById('chartGantt'), gl = gs.getBoundingClientRect().left; r.ganttIn = Math.min(...[...gs.querySelectorAll('text')].map(t => t.getBoundingClientRect().left - gl)); showView('clocks'); return r; });
    T(dev.name, 'threats', 'year buttons narrow the landscape; New this month narrows chart and list; both undo', v54.x05 > v54.x0all && v54.five[1] < v54.all[1] && v54.newOnly[1] < v54.all[1] && v54.pressed === 'true' && v54.back[1] === v54.all[1], JSON.stringify(v54).slice(0, 220));
    T(dev.name, 'threats', 'tapping a point opens the side panel, with a button to its card', v54.panel && v54.cardBtn, JSON.stringify([v54.panel, v54.cardBtn]));
    T(dev.name, 'vendors', 'each vendor shows when it was scored, in the panel and the grid', /Scored/i.test(v54.age) && v54.hage > 0, JSON.stringify([v54.age, v54.hage]));
    T(dev.name, 'plan', 'the Plan timeline\'s row labels sit inside the chart', v54.ganttIn >= -1, String(v54.ganttIn));
    T(dev.name, 'page', "this week's image is in the menu and is the link preview", /data\/share\.png$/.test(v54.img) && /data\/share\.png$/.test(v54.og), JSON.stringify([v54.img, v54.og]));
    // 5.6: the Threats review — key above the chart, tiles first, feed paired (no empty column), one collapsible
    // sortable list whose rows open the side panel, held-back records say so, a taller phone chart, no CVE-number labels
    const v56 = await page.evaluate(() => { const r = {}; showView('threats'); const $ = id => document.getElementById(id), svg = $('chartVuln');
      const key = $('thKey'); r.keyAbove = !!key && key.getBoundingClientRect().bottom <= svg.getBoundingClientRect().top + 2 && key.contains($('catFilter'));
      const pair = $('thPair'); r.paired = !!pair && pair.contains($('threatFeed')) && pair.children.length === 2;
      if (pair && innerWidth >= 1000) { const [a, b] = [...pair.children].map(x => x.getBoundingClientRect()); r.side = Math.abs(a.top - b.top) < 4 && b.left > a.right - 2; } else r.side = true;
      r.why = /Q-Day/.test(($('dash-threats').querySelector('.dplain') || {}).textContent || '');
      const L = $('thList'); r.closed = L && !L.open; r.count = ($('thListLbl') || {}).textContent || '';
      r.n = L.querySelectorAll('[data-t]').length; L.open = true;
      const names = () => [...L.querySelectorAll('#vulnList [data-t="v"]')].map(e => vulns[+e.dataset.i].name);
      document.querySelector('#thSort button[data-s="name"]')?.click(); const nm = names().map(x => String(x).replace(/<[^>]+>/g, '').toLowerCase());
      r.byName = nm.length > 3 && nm.every((x, i) => i === 0 || nm[i - 1].localeCompare(x) <= 0);
      document.querySelector('#thSort button[data-s="year"]')?.click();
      const row = L.querySelector('#vulnList [data-t="v"]'); row && row.click(); const D = $('ddrawer'); r.rowPanel = !!D && !D.hidden && /CVSS|CVE/.test(D.textContent); dDrawerClose();
      const held = vulns.findIndex(v => !v.desc && !v.affects); if (held >= 0) { focusThreatCard('v', vulns[held].cve); r.held = D.textContent.includes(TX('thHeld')); dDrawerClose(); } else r.held = true;
      L.open = false;
      r.cveLabels = [...svg.querySelectorAll('text')].filter(t => /^CVE-\d/.test(t.textContent.trim())).length;
      r.h = svg.getBoundingClientRect().height; r.vol = Object.keys(ransomVol()).length; r.volChip = !(document.querySelector('.catchip[data-c="vol"]') || {}).hidden;
      showView('clocks'); return r; });
    T(dev.name, 'threats', 'the key and filters sit right above the landscape', v56.keyAbove, JSON.stringify(v56).slice(0, 200));
    T(dev.name, 'threats', 'tiles and a plain Q-Day sentence come first; the feed is paired with no empty column', v56.why && v56.paired && v56.side, JSON.stringify([v56.why, v56.paired, v56.side]));
    T(dev.name, 'threats', 'every flaw and attack is one list, closed at first, with its count, sortable by name', v56.closed && new RegExp('\\(' + v56.n + '\\)').test(v56.count) && v56.byName, JSON.stringify([v56.closed, v56.count, v56.n, v56.byName]));
    T(dev.name, 'threats', 'a row of the list opens the side panel; held-back records say so', v56.rowPanel && v56.held, JSON.stringify([v56.rowPanel, v56.held]));
    T(dev.name, 'threats', 'no point is labelled by a bare CVE number; the chart is tall enough to read', v56.cveLabels === 0 && v56.h > (dev.viewport.width < 700 ? 300 : 200), JSON.stringify([v56.cveLabels, v56.h]));
    T(dev.name, 'threats', 'the ransomware layer is offered only with three or more checked years', v56.volChip === (v56.vol >= 3), JSON.stringify([v56.vol, v56.volChip]));
    // 5.7: Trends "All"; one Plan chart (rows, chips, hover); every chart can be maximised and still works
    const v57 = await page.evaluate(() => { const r = {}; showView('trends'); const k = Object.keys(signals.signals.reduce((a, g) => (a[g.kind || 'other'] = 1, a), {}))[0];
      evKind(k); r.picked = _evKind === k; document.querySelector('#dEvKind .dkall')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); r.cleared = _evKind === null;
      r.allRow = document.querySelectorAll('#dEvKind .dkall').length;
      showView('plan'); const g = document.getElementById('chartGantt'); r.inCard = !!g && !!g.closest('#planRace'); r.oldGone = !document.getElementById('raceSvg') && document.getElementById('secGantt').hidden;
      r.rows = g.querySelectorAll('g.rrow').length; r.gn = gantt.length; raceSel('EU'); r.sel = !!g.querySelector('g.rrow[data-r="EU"] rect[stroke="rgba(70,212,196,.5)"]'); raceSel('UK');
      const m = g.querySelector('circle[role=button]'); m.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse', clientX: 50, clientY: 50 })); const tip = document.getElementById('tip'); r.hover = tip.classList.contains('show') && /UK|US|EU/.test(tip.textContent); hideTip();
      r.btns = {}; ['trends', 'plan', 'threats', 'vendors', 'stack'].forEach(v => { showView(v); addMaxBtns(); r.btns[v] = document.querySelectorAll('#view-' + v + ' .maxbtn').length; });
      showView('threats'); addMaxBtns(); const land = document.getElementById('chartVuln').closest('.chart'); land.querySelector(':scope>.maxbtn').click();
      const b = land.getBoundingClientRect(); r.full = land.classList.contains('maxed') && Math.abs(b.width - innerWidth) < 2 && Math.abs(b.height - innerHeight) < 2 && b.top === 0;
      r.wide = document.documentElement.scrollWidth - innerWidth;
      focusThreatCard('v', vulns[0].cve); const D = document.getElementById('ddrawer'); r.panel = !D.hidden && +getComputedStyle(D).zIndex > +getComputedStyle(land).zIndex;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); r.escPanelFirst = D.hidden && land.classList.contains('maxed');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); r.closed = !land.classList.contains('maxed') && !document.body.classList.contains('hasmax');
      showView('plan'); addMaxBtns(); const pr = document.getElementById('planRace'); pr.querySelector(':scope>.maxbtn').click(); r.planMax = pr.classList.contains('maxed'); maxClose(true); showView('clocks'); return r; });
    T(dev.name, 'trends', 'What the evidence is about has an All row; it clears a chosen kind', v57.picked && v57.cleared && v57.allRow >= 2, JSON.stringify([v57.picked, v57.cleared, v57.allRow]));
    T(dev.name, 'plan', 'one Plan chart: deadlines vs Q-Day in the country card, a row per country, chips select, hover shows the milestone', v57.inCard && v57.oldGone && v57.rows === v57.gn && v57.sel && v57.hover, JSON.stringify([v57.inCard, v57.oldGone, v57.rows, v57.sel, v57.hover]));
    T(dev.name, 'page', 'every chart has a full-screen button; full screen fills the window, keeps the side panel, Esc closes panel then chart', Object.values(v57.btns).every(n => n >= 1) && v57.full && v57.wide <= 0 && v57.panel && v57.escPanelFirst && v57.closed && v57.planMax, JSON.stringify(v57).slice(0, 260));
    // 5.8.0: calmer clock, Mosca headroom, two Threats stories, CNSA 2.0 label, Readiness gate, what each tab rests on
    const v58 = await page.evaluate(() => { const r = {}; showView('clocks');
      r.q = $('qDate').textContent; r.def = !!document.querySelector('#view-clocks #qDef') && /Q-Day/.test($('qDef').textContent);
      r.cad = clock.positions.length < 2 || !!document.querySelector('#motion .mcad');
      const gap = (qTarget - nTarget) / 864e5 / 365.25, L = TX('hLives').split(/\s+/).filter(Boolean).map(Number), rows = [...document.querySelectorAll('#bufLives .hl')];
      r.lives = rows.length === L.length && rows.every((x, i) => x.classList.contains('late') === (gap - L[i] < 0) && x.textContent.includes(Math.abs(gap - L[i]).toFixed(1)));
      showView('threats'); const names = () => [...document.querySelectorAll('#vulnList .vname')].map(x => x.textContent);
      r.stories = document.querySelectorAll('#thStory button').length;
      setThStory('crypto'); r.crypto = !names().some(n => /Log4Shell/.test(n)) && names().some(n => /ROCA/.test(n)) && !document.querySelector('#chartVuln .vdot') && /cryptography itself/.test($('thWhy').textContent);
      setThStory('hard'); r.hard = names().some(n => /Log4Shell/.test(n)) && !names().some(n => /ROCA/.test(n)) && document.querySelectorAll('#attackList .atk').length > 0;
      setThStory('both'); r.both = names().some(n => /Log4Shell/.test(n)) && names().some(n => /ROCA/.test(n));
      showView('plan'); r.cnsa = [...document.querySelectorAll('#chartGantt text')].some(t => /CNSA 2\.0/.test(t.textContent)) || innerWidth < 600;
      sessionStorage.removeItem('qdVendGate'); window._vgOpen = false; showView('vendors');
      const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;
      r.gated = vis($('vGate')) && !vis($('chartVendors').closest('.chart')) && !vis($('dash-vendors')) && /right of reply/i.test($('vGate').textContent);
      vendAccept(); r.open = !$('vGate') && vis($('chartVendors').closest('.chart')) && document.querySelectorAll('#chartVendors circle').length > 5;
      showVendInfo(vendors[0].n); const rp = document.querySelector('#vendInfo .vreply'); r.reply = !!rp && /Vendor%20right%20of%20reply/.test(rp.href) && !!document.querySelector('#vendInfo .vailbl');
      r.rests = ['clocks', 'trends', 'plan', 'threats', 'vendors'].every(t => /\d+ checked word for word/.test((document.querySelector('#view-' + t + ' > .restson') || {}).textContent || ''));
      showView('clocks'); return r; });
    T(dev.name, 'clocks', 'Q-Day shown to the quarter, with its definition and method beside the clock and the monthly review', /^Q[1-4] \d{4}/.test(v58.q) && v58.def && v58.cad, JSON.stringify([v58.q.slice(0, 8), v58.def, v58.cad]));
    T(dev.name, 'clocks', 'headroom by data lifetime (Mosca): late when the lifetime is longer than the headroom', v58.lives, '');
    T(dev.name, 'threats', 'two stories: cryptographic breaks, why migration is hard, both', v58.stories === 3 && v58.crypto && v58.hard && v58.both, JSON.stringify([v58.stories, v58.crypto, v58.hard, v58.both]));
    T(dev.name, 'plan', 'the US row is labelled CNSA 2.0 (national security systems)', v58.cnsa, '');
    T(dev.name, 'vendors', 'scores hidden until the reader accepts they are AI-managed; right of reply link and AI label on each vendor', v58.gated && v58.open && v58.reply, JSON.stringify([v58.gated, v58.open, v58.reply]));
    T(dev.name, 'page', 'each tab says what it rests on (checked, partly, our judgement)', v58.rests, '');
    // 5.9.0: a claim checked sentence by sentence shows each sentence's quote and source, escaped; it counts as confirmed
    const v59 = await page.evaluate(() => { const c = CLAIMS.get('vendors.json:[0].crypto'); if (!c) return { none: true }; const keep = JSON.stringify(c);
      Object.assign(c, { status: 'confirmed', reworded: '2026-12-04', parts: [{ text: 'a', url: 'https://example.org/a', title: 'Page A', quote: 'First <b>quote</b>.', status: 'confirmed', checked: '2026-12-04' }, { text: 'b', url: 'javascript:alert(1)', title: 'Page B', quote: 'Second quote.', status: 'confirmed', checked: '2026-12-04' }] });
      const h = chk('vendors.json', '[0].crypto'), d = document.createElement('div'); d.innerHTML = h;
      const r = { qs: d.querySelectorAll('q').length, esc: !d.querySelector('q b'), safe: [...d.querySelectorAll('a')].every(a => /^https:|#$/.test(a.getAttribute('href'))), rew: /Reworded on/.test(d.textContent), tip: bestSrc(c).quote === 'First <b>quote</b>.' };
      Object.keys(c).forEach(k => delete c[k]); Object.assign(c, JSON.parse(keep)); return r; });
    T(dev.name, 'claims', 'a claim checked sentence by sentence shows each quote and source, escaped, with the reword note', v59.none || (v59.qs === 2 && v59.esc && v59.safe && v59.rew && v59.tip), JSON.stringify(v59));
    // a returning visitor (no welcome card) still gets the clock animation and a drawn timeline
    await page.evaluate(() => localStorage.setItem('qday_welcomed', '1')); await page.reload(); await page.waitForTimeout(1600);
    const ret = await page.evaluate(() => ({ welcome: document.getElementById('welcome').classList.contains('open'), tl: document.getElementById('qtlSvg').childElementCount }));
    T(dev.name, 'clocks', 'returning visitor: no welcome card, the timeline is drawn', !ret.welcome && ret.tl > 10, JSON.stringify(ret));
    // every dated chart runs at least to the current year and shows a Today line (they follow the date, not the code)
    const today = await page.evaluate(() => { const out = {}; [['trends','chartCollapse'],['trends','chartOutlook'],['plan','chartGantt'],['threats','chartVuln']].forEach(([v, id]) => { showView(v); const s = document.getElementById(id); out[id] = { x1: +(s && s.dataset.x1), line: !!(s && s.querySelector('line.today')), lab: [...(s ? s.querySelectorAll('text.ai5') : [])].some(t => t.textContent.includes(String(new Date().getUTCFullYear()))) }; }); return out; });
    for (const [id, o] of Object.entries(today)) T(dev.name, 'charts', `${id} runs to the current year with a Today line`, o.x1 > new Date().getUTCFullYear() && o.line && o.lab, JSON.stringify(o));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    T(dev.name, 'new evidence', 'not wider than the screen', wide <= 1, `${wide}px`);
    T(dev.name, 'new evidence', 'no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // Every claim without a confirmed or partly confirmed source removed at once: the page must still work
  if (PATHS.includes('/')) for (const dev of DEVICES) {
    const ctx = await browser.newContext({ viewport: dev.viewport, isMobile: dev.isMobile, hasTouch: dev.hasTouch, deviceScaleFactor: dev.deviceScaleFactor || 1 });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'claims.json'), 'utf8'));
    reg.claims.forEach(c => { if (c.kind === 'fact' && !['confirmed', 'partial'].includes(c.status)) { c.status = 'withdrawn'; c.sourceSearch = { date: '2026-12-04', tried: [] }; } });
    const loaded = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manifest.json'), 'utf8')).files.map(f => f.file));
    const n = reg.claims.filter(c => c.status === 'withdrawn' && loaded.has(c.file)).length;   // the rest are for the weekly run only
    await page.route('**/data/claims.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(reg) }));
    await page.goto(base + '/'); await page.waitForFunction(() => typeof window.showView === 'function', null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(600); await page.evaluate(() => { if (window.closeWelcome) closeWelcome(); });
    const hidden = await page.evaluate(() => (window.WITHDRAWN || []).length);
    T(dev.name, 'removed', `the ${n} unconfirmed claims are hidden`, hidden === n, `${hidden} hidden`);
    for (const t of TABS) {
      await page.evaluate(t => showView(t), t); await page.waitForTimeout(400);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      T(dev.name, 'removed', `${t} still works, not wider than the screen`, wide <= 1, `${wide}px`);
    }
    for (const k of await page.evaluate(() => Object.keys(panes))) await page.evaluate(k => { open_(k); close_(); }, k);
    await page.evaluate(() => { showView('vendors'); showVendInfo(vendors[0].n); });
    const gone = await page.evaluate(() => { open_('sources'); const t = document.getElementById('paneBody').textContent; close_(); return t; });
    T(dev.name, 'removed', 'Sources pane lists the removed claims', /Removed claims/.test(gone));
    // What is left still points at its own claim (indexes move when items are removed)
    const wrong = await page.evaluate(() => { const ids = new Set(window.WITHDRAWN || []), bad = [];
      const look = (o, where) => { if (o && o._c) for (const [k, id] of Object.entries(o._c)) if (ids.has(id) && (k === '' || o[k])) bad.push(where + ' ' + id); };
      [...collapse.required, ...collapse.builtReported, ...collapse.builtRoadmap, ...outlook, ...griCurve, ...sizes].forEach(o => look(o, 'item'));
      gantt.forEach(g => g.marks.forEach(m => look(m, 'mark'))); model.regulations.forEach(r => r.milestones.forEach(m => look(m, 'milestone'))); look(ransomVolume, 'ransom');
      return bad; });
    T(dev.name, 'removed', 'items left on the page keep their own source badges', wrong.length === 0, wrong.slice(0, 3).join(' | '));
    T(dev.name, 'removed', 'no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // 5.9.2: the tour's voice, with a pretend speech engine (the rig's browser has none): speech starts a moment after
  // cancelling, one sentence at a time, the voice is named on the bar; a failing voice is retried with the default
  // voice once, then the bar says the browser did not play it and the captions carry on
  // 5.9.5: the tour speaks as the energy app does (cancel, then every sentence queued at once); the automatic voice is
  // Sonia, not Edge's "Multilingual" voice; a failing voice hands over to the next best for the rest of the visit; the
  // bar's Voice list sets and remembers the voice
  for (const mode of ['ok', 'fail', 'allfail', 'pick', 'mid', 'late', 'dup', 'twice', 'cold']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(m => { try { localStorage.setItem('qday_welcomed', '1'); localStorage.removeItem('qday_demo'); } catch (e) {}
      const log = window.__tts = { spoke: [] };
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      const vs = [{ name: 'Microsoft Ada Multilingual Online (Natural) - English (United Kingdom)', lang: 'en-GB' },
        { name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB' }, { name: 'Other Voice - English (United States)', lang: 'en-US' }];
      let q = [], busy = false; log.started = []; const st = u => { log.started.push(u.text + '|' + (u.voice ? u.voice.name : '-').slice(10, 15)); u.onstart && u.onstart(); };
      const next = () => { if (busy || !q.length) return; busy = true; const u = q.shift();
        const bad = (m === 'fail' && u.voice && /Sonia/.test(u.voice.name)) || (m === 'allfail' && u.voice) || (m === 'mid' && u.voice && /Sonia/.test(u.voice.name) && !/^This is/.test(u.text));
        const opening = /^This is/.test(u.text);
        if (m === 'late' && opening && u.voice && /Sonia/.test(u.voice.name)) { setTimeout(() => { st(u); setTimeout(() => { busy = false; q = []; u.onerror && u.onerror({ error: 'synthesis-failed' }); }, 20); }, 10); return; }
        if (m === 'dup' && opening && !log.dupDone) { log.dupDone = true; setTimeout(() => { st(u); setTimeout(() => { st(u); setTimeout(() => { busy = false; u.onend && u.onend(); next(); }, 20); }, 10); }, 10); return; }
        setTimeout(() => { if (bad) { busy = false; q = []; u.onerror && u.onerror({ error: 'synthesis-failed' }); return; }
          st(u); setTimeout(() => { busy = false; u.onend && u.onend(); next(); }, 20); }, 10); };
      // 'cold': the voices arrive late, as in Edge just after a refresh
      let ready = m !== 'cold'; const ls = []; if (!ready) setTimeout(() => { ready = true; ls.forEach(f => f()); }, 400);
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => ready ? vs : [], addEventListener(t, f) { if (t === 'voiceschanged') ls.push(f); }, resume() { log.resumed = true; },
        cancel() { const old = q; q = []; old.forEach(u => u.onerror && u.onerror({ error: 'canceled' })); },
        speak(u) { if (u.volume === 0) { log.warm = (log.warm || []).concat((u.voice ? u.voice.name : '-').slice(10, 15) + '@' + log.started.length); setTimeout(() => u.onend && u.onend(), 5); return; }
          log.spoke.push({ text: u.text, voice: u.voice ? u.voice.name : null }); q.push(u); next(); } } }); }, mode);
    await page.goto(base + '/'); await page.waitForFunction(() => typeof window.startDemo === 'function');
    const r = await page.evaluate(async m => { const w = ms => new Promise(f => setTimeout(f, ms)); startDemo(); await w(m === 'fail' ? 300 : 900);
      const n = document.getElementById('dmNote'), sel = document.getElementById('dmVoice');
      const out = { spoke: __tts.spoke.slice(0, 6), queued: __tts.spoke.length, resumed: !!__tts.resumed, note: n && !n.hidden ? n.textContent : '', cap: demoState().cap,
        opts: sel ? sel.options.length : 0, shown: sel ? !sel.closest('label').hidden : false };
      if (m === 'fail') { __tts.spoke = []; document.querySelector('#demoBar [data-a="next"]').click(); await w(300); out.next = __tts.spoke.slice(0, 1); }
      if (m === 'ok') { const st = demo.steps, two = st.findIndex(x => /headroom/.test(x.t)), ai = st.findIndex(x => /AI models|AIs/.test(x.t));
        stopDemo(); __tts.spoke = []; startDemo(two); await w(400); out.head = __tts.spoke.map(x => x.text);
        stopDemo(); __tts.spoke = []; startDemo(ai); await w(400); out.ai = __tts.spoke.map(x => x.text); out.aiCap = demoState().cap; }
      if (m === 'mid') { await w(400); out.all = __tts.spoke.map(x => x.text); }
      if (m === 'late' || m === 'dup') { await w(400); out.all = __tts.started.slice(); out.state = demoState(); }
      if (m === 'cold') { await w(900); out.all = __tts.started.slice(); out.warm = __tts.warm; }
      if (m === 'twice') { stopDemo(); __tts.spoke = []; startDemo(); startDemo(); await w(500); out.all = __tts.spoke.map(x => x.text); }
      if (m === 'pick') { __tts.spoke = []; sel.value = 'Other Voice - English (United States)'; sel.dispatchEvent(new Event('change')); await w(300);
        out.picked = __tts.spoke.slice(0, 1); out.saved = JSON.parse(localStorage.getItem('qday_demo') || '{}').voice; }
      stopDemo(); return out; }, mode);
    const one = x => (x.text.match(/[.!?](\s|$)/g) || []).length <= 1, J = JSON.stringify({ ...r, spoke: r.spoke.map(x => (x.voice || "-").slice(10, 16)) }).slice(0, 500);
    if (mode === 'ok') T('laptop', 'tour voice', 'speaks every sentence with Sonia (not the Multilingual voice), no resume, names the voice, lists the voices',
      r.spoke.length >= 2 && r.spoke.every(one) && r.spoke.every(x => /Sonia/.test(x.voice || '')) && !r.resumed && /Voice: Microsoft Sonia/.test(r.note) && r.shown && r.opts === 4 && !errors.length, J);
    if (mode === 'fail') { T('laptop', 'tour voice', 'a failing voice hands over to the next best voice, and the bar says so',
      /Sonia/.test(r.spoke[0].voice || '') && r.spoke.some(x => /Ada/.test(x.voice || '')) && /Sonia.*did not play here.*Ada/.test(r.note) && !errors.length, J);
      T('laptop', 'tour voice', 'the next step goes straight to the voice that worked', r.next && r.next[0] && /Ada/.test(r.next[0].voice || ''), J); }
    if (mode === 'ok') { T('laptop', 'tour voice', 'a decimal ("1.9 years") stays in one sentence and nothing before it is dropped',
      r.head.length >= 2 && r.head.some(x => /headroom: \d+(\.\d+)? years today/.test(x)), JSON.stringify(r.head));
      T('laptop', 'tour voice', 'says "AI models", never "AIs"', r.ai.length && !r.ai.some(x => /\bAIs\b/.test(x)) && r.ai.some(x => /AI models/.test(x)) && !/\bAIs\b/.test(r.aiCap), JSON.stringify(r.ai)); }
    if (mode === 'late') T('laptop', 'tour voice', 'a voice that reports an error after it has said the opening line carries on with the next sentence, same voice: the line is not repeated',
      r.all.filter(x => /^This is the Q-Day Observatory/.test(x)).length === 1 && r.all.filter(x => /^The left clock/.test(x)).length === 1 && r.all.some(x => /^The left clock.*\|Sonia/.test(x)) && !errors.length, JSON.stringify(r.all).slice(0, 400));
    if (mode === 'dup') T('laptop', 'tour voice', 'if the browser starts the same sentence twice, the tour moves on and says the rest once each',
      r.all.filter(x => /^The left clock/.test(x)).length === 1 && r.all.filter(x => /^The right clock/.test(x)).length === 1 && r.state.on && !errors.length, JSON.stringify(r.all).slice(0, 400));
    if (mode === 'cold') T('laptop', 'tour voice', 'first tour after a refresh: waits for the voices, warms the voice up silently once, then says the opening line once with Sonia',
      r.warm && r.warm.length === 1 && /^Sonia@0$/.test(r.warm[0]) && r.all.filter(x => /^This is the Q-Day Observatory/.test(x)).length === 1 && /\|Sonia/.test(r.all[0] || '') && !errors.length, JSON.stringify(r.warm) + JSON.stringify(r.all).slice(0, 300));
    if (mode === 'twice') T('laptop', 'tour voice', 'starting the tour twice in a moment says the opening line once',
      r.all.filter(x => /^This is the Q-Day Observatory/.test(x)).length === 1 && !errors.length, JSON.stringify(r.all).slice(0, 300));
    if (mode === 'mid') T('laptop', 'tour voice', 'a voice that fails partway through a step hands over from that sentence: the opening line is heard once',
      r.all.filter(x => /^This is the Q-Day Observatory/.test(x)).length === 1 && r.all.length >= 3 && !errors.length, JSON.stringify(r.all).slice(0, 400));
    if (mode === 'allfail') T('laptop', 'tour voice', 'when no voice plays, the bar says so and the captions carry on',
      /did not play the voice \(synthesis-failed\)/.test(r.note) && r.cap.length > 20 && !errors.length, J);
    if (mode === 'pick') T('laptop', 'tour voice', 'choosing a voice on the bar uses it straight away and remembers it',
      r.picked[0] && r.picked[0].voice === 'Other Voice - English (United States)' && r.saved === 'Other Voice - English (United States)' && !errors.length, J);
    await ctx.close(); }
  // 5.9.4: on a phone, the tour bar with a long list of voices stays inside the screen
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('qday_welcomed', '1'); } catch (e) {} window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      const vs = ['Microsoft Sonia Online (Natural) - English (United Kingdom)', 'Microsoft Aria Online (Natural) - English (United States)'].map(x => ({ name: x, lang: /Kingdom/.test(x) ? 'en-GB' : 'en-US' }));
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => vs, addEventListener() {}, resume() {}, cancel() {}, speak(u) { setTimeout(() => u.onstart && u.onstart(), 10); } } }); });
    await page.goto(base + '/'); await page.waitForFunction(() => typeof window.startDemo === 'function');
    const out = await page.evaluate(async () => { startDemo(); await new Promise(f => setTimeout(f, 800));
      const r = [...document.querySelectorAll('#demoBar, #demoBar *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.tagName + '.' + e.className); stopDemo(); return r; });
    T('phone', 'tour voice', 'the tour bar and its Voice list fit the screen', out.length === 0, out.slice(0, 4).join(' | '));
    await ctx.close(); }
  // voicetest.html: the voice test page runs every test with a pretend speech engine and reports each one
  { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      const vs = [{ name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB' }];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => vs, addEventListener() {}, resume() {}, cancel() {},
        speak(u) { setTimeout(() => { u.onstart && u.onstart(); setTimeout(() => u.onend && u.onend(), 10); }, 10); } } }); });
    await page.goto(base + '/voicetest.html'); await page.click('#run');
    await page.waitForFunction(() => !document.getElementById('run').disabled && document.querySelectorAll('#out tr').length > 0, null, { timeout: 15000 }).catch(() => {});
    const r = await page.evaluate(() => [...document.querySelectorAll('#out tr td:nth-child(2)')].map(t => t.textContent));
    T('laptop', 'voice test', 'the voice test page runs all its tests', r.length === 8 && r.every(x => x === 'played') && !errors.length, r.join(',') + errors.join(' | '));
    await ctx.close(); }
  // 5.10: Your exposure: one result beside the questions that stays in view; data lifetime asked once; dragging a bar
  // end sets your own X or Y and "Use my answers" puts the answers back; phones: a result strip and one question at a time
  { const ctx = await browser.newContext({ viewport: { width: 1899, height: 950 } }); const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('qday_welcomed', '1'); localStorage.removeItem('qday_exposure'); localStorage.removeItem('qday_mosca_set'); } catch (e) {} });
    await page.goto(base + '/?tab=exposure'); await page.waitForTimeout(900);
    const r = await page.evaluate(async () => { const w = ms => new Promise(f => setTimeout(f, ms)), o = {};
      const pick = (q, i) => document.querySelectorAll(`#expQs .eq[data-q="${q}"] .eopt`)[i].click();
      pick('sector', 0); pick('country', 0); pick('life', 1); pick('hndl', 1); setAssess('tech');
      assess.tech.forEach((q, i) => { if (q.dim !== 'shelf') pickAns(i, 1, q.o[1][1]); }); await w(700);
      o.shelfShown = [...document.querySelectorAll('#assessQs .aq')].filter((q, i) => assess.tech[i].dim === 'shelf' && q.offsetParent).length;
      o.label = document.getElementById('segTech').textContent; o.quickGone = !document.querySelector('#expQuick');
      o.x = +mX.value; o.y = +mY.value; o.aY = aY; o.v1 = document.getElementById('erVb').textContent;
      scrollTo(0, document.documentElement.scrollHeight); await w(300); const rt = document.getElementById('expRes').getBoundingClientRect(); o.sticky = rt.top >= 0 && rt.top < 200;
      scrollTo(0, 0); await w(200);
      const svg = document.getElementById('erSvg'), h = svg.querySelector('.erh[data-k="y"]'), b = svg.getBoundingClientRect(), hb = h.getBoundingClientRect();
      const ev = (t, x) => svg.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: hb.top + hb.height / 2, pointerId: 1 }));
      h.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: hb.left + hb.width / 2, clientY: hb.top + hb.height / 2, pointerId: 1 }));
      ev('pointermove', hb.left - b.width * 0.15); ev('pointerup', hb.left - b.width * 0.15); await w(600);
      o.yDrag = +mY.value; o.v2 = document.getElementById('erVb').textContent; o.own = JSON.parse(localStorage.getItem('qday_exposure') || '{}').own;
      const ap = document.querySelector('#expRes [data-act="apply"]'); o.applyShown = !ap.hidden; ap.click(); await w(600); o.yBack = +mY.value;
      o.hk = !!svg.querySelector('.erh[data-k="x"]'); return o; });
    T('desktop-1899', 'exposure', 'data lifetime is asked once; the persona buttons count the questions shown', r.shelfShown === 0 && /8 questions/.test(r.label) && r.quickGone, JSON.stringify(r).slice(0, 300));
    T('desktop-1899', 'exposure', 'answers set X and Y; the result stays in view while scrolling the questions', r.x === 4 && r.y === r.aY && r.sticky && /Exposed by|On track/.test(r.v1), JSON.stringify(r).slice(0, 300));
    T('desktop-1899', 'exposure', 'dragging the end of the Y bar sets your own Y; "Use my answers" puts it back', r.yDrag < r.y && r.v2 !== r.v1 && r.own && r.own.y === r.yDrag && r.applyShown && r.yBack === r.y && r.hk && !errors.length, JSON.stringify(r).slice(0, 300) + errors.join(' | '));
    await ctx.close(); }
  // 5.11.2: Feedback & more from the author: LinkedIn feedback and a HorizonQ Observatories card with a picture of the
  // hub; no other LinkedIn articles; the standard personal-capacity wording
  for (const dev of DEVICES.filter(d => ['laptop', 'phone'].includes(d.name))) { const vp = { n: dev.name };
    const { name: _n, ...opts } = dev; const ctx = await browser.newContext(opts); const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('qday_welcomed', '1'); } catch (e) {} });
    await page.goto(base + '/'); await page.waitForFunction(() => typeof window.open_ === 'function'); await page.evaluate(() => open_('author')); await page.waitForTimeout(800);
    const r = await page.evaluate(() => { const b = document.getElementById('paneBody'), cards = [...b.querySelectorAll('.wcard')], img = b.querySelector('.wthumb img');
      return { cards: cards.map(c => c.getAttribute('href')), pulse: b.querySelectorAll('a[href*="linkedin.com/pulse"]').length, img: img ? img.naturalWidth : 0,
        inside: img ? img.getBoundingClientRect().right <= b.getBoundingClientRect().right + 1 : false, text: b.innerText, wide: document.documentElement.scrollWidth - innerWidth }; });
    T(vp.n, 'author', 'feedback on LinkedIn and a HorizonQ card with a picture of the hub; no other articles; standard wording',
      r.cards.length === 2 && /linkedin\.com\/in\//.test(r.cards[0]) && r.cards[1] === 'https://horizonqltd.com/' && r.pulse === 0 && r.img > 0 && r.inside && r.wide <= 1
      && /Written in a personal capacity and do not represent the position of any organisation I am engaged with\./.test(r.text) && !errors.length, JSON.stringify({ ...r, text: '' }) + errors.join(' | '));
    await ctx.close(); }
  // 5.11: the persona questions were rewritten (4 executive, 8 technical, 6 auditor): every one starts with "Don't know"
  // (scored as the lowest answer) and has a "Why we ask" line; the actions include the new exceptions and signing-root steps
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('qday_welcomed', '1'); localStorage.removeItem('qday_exposure'); } catch (e) {} });
    await page.goto(base + '/?tab=exposure'); await page.waitForTimeout(900);
    const r = await page.evaluate(async () => { const w = ms => new Promise(f => setTimeout(f, ms)), o = { n: {}, dk: {}, why: {} };
      const tog = document.getElementById('expListTog'); if (tog && document.querySelector('.esteps')) tog.click();
      for (const p of ['exec', 'tech', 'auditor']) { setAssess(p); await w(150);
        const qs = [...document.querySelectorAll('#assessQs .aq:not(.eshelf)')];
        o.n[p] = qs.length; o.dk[p] = qs.every(q => /^Don.t know$/.test(q.querySelector('.aopt').textContent.trim()));
        o.why[p] = qs.every(q => /^Why we ask:\s+\S/.test((q.querySelector('.qwhy') || {}).textContent || '')); }
      setAssess('tech'); assess.tech.forEach((q, i) => { if (q.dim !== 'shelf') pickAns(i, 0, q.o[0][1]); }); await w(300);
      o.dkLvl = document.getElementById('lvlName').textContent; o.dkY = aY; return o; });
    T('desktop-1280', 'exposure', 'persona questions: 4 executive, 8 technical, 6 auditor, each with "Don\'t know" and a "Why we ask" line', r.n.exec === 4 && r.n.tech === 8 && r.n.auditor === 6 && Object.values(r.dk).every(Boolean) && Object.values(r.why).every(Boolean) && !errors.length, JSON.stringify(r) + errors.join(' | '));
    T('desktop-1280', 'exposure', '"Don\'t know" everywhere scores as the lowest level and the longest migration', /Unknown/.test(r.dkLvl) && r.dkY === 12, JSON.stringify(r));
    await ctx.close(); }
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('qday_welcomed', '1'); localStorage.removeItem('qday_exposure'); } catch (e) {} });
    await page.goto(base + '/?tab=exposure'); await page.waitForTimeout(900);
    const r = await page.evaluate(async () => { const w = ms => new Promise(f => setTimeout(f, ms)), o = {}, vis = () => [...document.querySelectorAll('#expQs .eq, #assessQs .aq')].filter(e => e.offsetParent);
      o.mini = document.getElementById('expRes').classList.contains('mini'); o.shown1 = vis().length; o.n1 = document.getElementById('expStepN').textContent;
      vis()[0].querySelector('.eopt').click(); await w(600); o.n2 = document.getElementById('expStepN').textContent; o.shown2 = vis().length;
      document.getElementById('expListTog').click(); await w(100); const t0 = document.getElementById('expRes').getBoundingClientRect().top + scrollY; scrollTo(0, t0 + 600); await w(200);
      o.scrolled = scrollY; o.stripTop = document.getElementById('expRes').getBoundingClientRect().top; document.getElementById('expListTog').click(); await w(100);
      document.getElementById('expListTog').click(); await w(100); o.listAll = vis().length; document.getElementById('expListTog').click();
      document.getElementById('erMore').click(); await w(200); o.expanded = !document.getElementById('expRes').classList.contains('mini') && !!document.querySelector('#erT1').offsetParent;
      return o; });
    T('phone', 'exposure', 'phones: a result strip that stays at the top; one question at a time, moving on when answered; "show all" lists them; Details opens the full result',
      r.mini && r.shown1 === 1 && r.shown2 === 1 && r.n1 !== r.n2 && r.scrolled > 300 && r.stripTop >= 0 && r.stripTop < 120 && r.listAll >= 4 && r.expanded && !errors.length, JSON.stringify(r) + errors.join(' | '));
    await ctx.close(); }
  // 5.9.3: Your exposure at Stuart's 1899-wide window: the question cards stay inside their box with a persona chosen,
  // and with no saved Mosca values Y starts at the years to the NCSC deadline, saying so under the scale
  { const ctx = await browser.newContext({ viewport: { width: 1899, height: 950 } }); const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('qday_welcomed', '1'); localStorage.removeItem('qday_mosca_set'); } catch (e) {} });
    await page.goto(base + '/?tab=exposure'); await page.waitForTimeout(600);
    const r = await page.evaluate(() => { setAssess('tech'); const box = document.getElementById('assessQs').getBoundingClientRect(); let out = [];
      document.querySelectorAll('#assessQs .aq, #assessQs .aq *').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && (b.right > box.right + 1 || b.left < box.left - 1)) out.push(e.className || e.tagName); });
      const yrs = Math.min(15, Math.max(1, Math.round((nTarget - Date.now()) / 864e5 / 365.25)));
      const dup = [...document.querySelectorAll('#assessQs .qt')].filter(q => /^\d+\s*·/.test(q.children[1].textContent)).length;
      return { dup, out: out.slice(0, 5), y: +document.getElementById('mY').value, yrs, note: document.getElementById('mAssume').textContent }; });
    T('desktop-1899', 'exposure', 'question cards stay inside their box with a persona chosen, numbered once', r.out.length === 0 && r.dup === 0 && !errors.length, 'dup ' + r.dup + ' ' + r.out.join(' | ') + errors.join(' | '));
    T('desktop-1899', 'exposure', 'Y starts at the years to the NCSC deadline and says so', r.y === r.yrs && /NCSC deadline/.test(r.note), JSON.stringify(r).slice(0, 300));
    await ctx.close(); }
  // 5.9.1: every window width between phone and laptop: never wider than the screen, the menu reachable, the name on one line
  { const ctx = await browser.newContext({ viewport: { width: 700, height: 800 } }); const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('qday_welcomed', '1'); } catch (e) {} });
    for (const w of [661, 700, 760, 820, 900, 1000, 1100, 1199]) {
      await page.setViewportSize({ width: w, height: 800 }); await page.goto(base + '/'); await page.waitForTimeout(400);
      const r = await page.evaluate(() => { const m = document.getElementById('menuBtn').getBoundingClientRect(), wm = document.querySelector('.appbar .wordmark').getBoundingClientRect();
        return { wide: document.documentElement.scrollWidth - innerWidth, menu: m.right <= innerWidth, oneLine: wm.height < 30 }; });
      T(`w${w}`, '/', 'not wider than the screen, menu on screen, name on one line', r.wide <= 1 && r.menu && r.oneLine, JSON.stringify(r)); }
    await ctx.close(); }
  // Nothing from the archived v3.5 page is lost: every piece of its words is somewhere on the new page (any tab;
  // blocks have moved, e.g. the Mosca test to Your exposure). The panes must still read exactly the same.
  if (COMPARE) for (const dev of DEVICES) {
    const all = Object.entries(texts).filter(([k]) => k.startsWith(dev.name + ' ') && !k.includes('pane:')).map(([, v]) => (v['/'] || []).join(' ')).join(' ');
    for (const [k, v] of Object.entries(texts).filter(([k]) => k.startsWith(dev.name + ' '))) {
      // 5.11.2: the author pane was rewritten on purpose (LinkedIn feedback and the HorizonQ hub only); checked on its own
      if (k.includes('pane:author')) continue;
      if (k.includes('pane:')) { const [a, b] = [v['/v3/'], v['/']]; let i = 0; while (i < a.length && a[i] === b[i]) i++;
        T(dev.name, 'compare', `${k.split(' ')[1]} reads the same as the archived page`, a === b, `first difference at ${i}: "${a.slice(i, i + 60)}" vs "${b.slice(i, i + 60)}"`); continue; }
      if (!v['/v3/']) continue;
      // 5.2: the Q-Day date is shown as a month ("Jan 2038", not "1 Jan 2038"), as the estimate is to the month
      // 5.6: the Threats chart's instructions were rewritten (one tap opens the side panel; the key sits above the chart)
      // 5.9.3: Your exposure says "the quick check (the Mosca test)"; Y now starts at the years to the NCSC deadline,
      // so the archive's default Y (5y) and its verdict differ on purpose
      const rewritten = t => /double-tap to open its card · ransomware layer starts hidden|apply to the Mosca test below|^\d+y$|^Exposed — X \+ Y > Z by|^You need ~\d+ years \(X \d+ \+ Y \d+\)|^(Executive|Technical|Auditor) · \d+$/.test(t);
      // 5.8.0: Q-Day dates are shown to the quarter, so the archive's "1 Jan 2038" is "Q1 2038" now
      const MQ = { Jan: 1, Feb: 1, Mar: 1, Apr: 2, May: 2, Jun: 2, Jul: 3, Aug: 3, Sep: 3, Oct: 4, Nov: 4, Dec: 4 }, asQ = t => { const m = /^(?:\d{1,2} )?([A-Z][a-z]{2}) (\d{4})$/.exec(t); return m && MQ[m[1]] ? `Q${MQ[m[1]]} ${m[2]}` : null; };
      // 5.9.0: claims reworded to say no more than their sources (data/reword.json) no longer read as the archive did
      // (compared without punctuation, months to three letters: the archive says "Jul 2026" where the data said "July 2026")
      const nrm = x => x.toLowerCase().replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g, '$1').replace(/[^a-z0-9]+/g, ''), reworded = t => { const n = nrm(t); return n.length > 10 && REWORDED.some(b => b.includes(n) || n.includes(b)); };
      const lost = v['/v3/'].filter(t => !all.includes(t) && !rewritten(t) && !reworded(t) && !(asQ(t) && all.includes(asQ(t))) && !(/^1 [A-Z][a-z]{2} \d{4}$/.test(t) && all.includes(t.slice(2))));
      T(dev.name, 'compare', `${k.split(' ')[1]}: nothing from the archived page is lost`, lost.length === 0, lost.slice(0, 3).join(' | '));
    }
  }
  // switchover: the old preview address forwards to the main page, keeping the tab in the address
  if (!ONLY) { const ctx = await browser.newContext(); const page = await ctx.newPage(); await page.goto(base + '/next/?tab=plan'); await page.waitForURL(u => !/\/next\//.test(u.pathname), { timeout: 5000 }).catch(() => {});
    const u = new URL(page.url()); T('laptop', 'moved', '/next/ forwards to the main page, keeping the tab', u.pathname === '/' && u.searchParams.get('tab') === 'plan', page.url());
    await page.goto(base + '/v3/'); T('laptop', 'moved', '/v3/ keeps the old page, marked archived', /Archived: version 3\.5/.test(await page.textContent('body')));
    await ctx.close(); }
  await browser.close(); srv.close();
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
