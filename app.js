// Words that carry figures live in data/text.json (strings); TX(key) reads one
const TX=k=>(TEXT.strings&&TEXT.strings[k])??'';
let catOff={},threatsCharted=false;const atkOff={crypto:false,hndl:false,ransom:true};
let volOff=false;
const VOL_PER_DOT=50;
let planCharted=false;

/* ============================ HELPERS ============================ */
const $=id=>document.getElementById(id);
const fmt=d=>fmtDay(d);
const sigDate=g=>g.dateApprox==='month'?fmtMonth(g.date):fmt(g.date);   // evidence dated only by its month   // "8 Jan 2034" (next/dates.js)
const daysTo=d=>Math.max(0,Math.ceil((new Date(d)-new Date())/864e5));
const cssvar=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const nowYear=()=>new Date().getFullYear();
/* ============================ THE CLOCK (from data/clock.json) ============================
   Nothing about Q-Day is typed into the code. The scenarios are the latest position in the clock's history:
   positions[0] is the original (v3.5); the weekly run adds a position each Monday (scripts/clock.mjs). */
const clockNow=clock.positions[clock.positions.length-1],clockFirst=clock.positions[0];
const AXES={fast:'earliest',weighted:'likely',cautious:'latest'};
/* Charts follow today's date and the live clock: nothing about "now" or the Q-Day window is fixed in the code. */
const NOW_Y=(()=>{const d=new Date();return d.getUTCFullYear()+(d.getUTCMonth()+(d.getUTCDate()-1)/31)/12;})();
const ymY=s=>{const[y,m]=String(s).split('-');return +y+((+m||1)-1)/12;};
const QWIN={lo:ymY(clockNow.earliest),hi:ymY(clockNow.latest)+1/12,likely:ymY(clockNow.likely)};
// round year ticks every `step` years inside the range (the Today line names the current month and year)
function yearTicks(x0,x1,step){const a=[];for(let t=Math.ceil(x0/step)*step;t<=x1+1e-9;t+=step)a.push(t);return a;}
// a dashed Today line with the month and year, kept inside the chart
function todayLine(svg,px,top,bot,W,col){const x=px(NOW_Y),lab=fillTX('todayLab',{d:fmtMonth(Date.now())});
  svg.appendChild(el('line',{x1:x,y1:top,x2:x,y2:bot,stroke:col,'stroke-width':1.2,'stroke-dasharray':'3 3',opacity:.8,class:'today ai5'}));
  svg.appendChild(el('text',{x,y:top-4,'text-anchor':x>W-60?'end':x<60?'start':'middle',fill:col,'font-family':'monospace','font-size':8.5,'font-weight':600,class:'ai5'},lab));}
model.scenarios=Object.fromEntries(Object.entries(AXES).map(([k,a])=>[k,{label:clockNow.labels[k],year:+clockNow[a].slice(0,4),date:clockNow[a]+'-01T00:00:00Z',text:clockNow.text[k]}]));
const escH=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https:\/\//.test(String(u||''))?escH(u):'#';
function monthsBetween(a,b){const[ay,am]=a.split('-').map(Number),[by,bm]=b.split('-').map(Number);return(by-ay)*12+(bm-am);}
function fmtYM(s){const[y,m]=String(s).split('-');return fmtMonth(Date.UTC(+y,(+m||1)-1,1));}
// Clock dates are shown to the quarter (5.8.0): a month would claim more precision than the evidence has
function fmtQ(s){const[y,m]=String(s).split('-');return m?fillTX('qFmt',{q:Math.floor((+m-1)/3)+1,y}):String(s);}
const DIR={closer:'Closer',further:'Further',none:'No change',disputed:'AIs disagree'};
// Source checks (data/claims.json, scripts/sources-check.mjs): a badge per claim, the checked quote when there is one
const CLAIMS=new Map(((window.claims&&claims.claims)||[]).map(c=>[c.id,c]));
const CHK={confirmed:['✓','ok'],partial:['≈','part'],withdrawn:['✗','gone']};
const KIND={official:'official source',paper:'research paper',company:'company source',press:'press',other:'other source'};
function chk(file,path){const c=CLAIMS.get(file+':'+path);if(!c||c.kind!=='fact')return'';
  const [ic,cl]=CHK[c.status]||['○','no'];const lab=(claims.labels&&claims.labels[c.status])||c.status;
  // 5.9.0: a claim checked sentence by sentence shows each sentence's quote and source
  if(c.parts&&c.status==='confirmed'&&c.parts.length){const when=c.parts[0].checked;
    return `<div class="chk chk-${cl}" title="${escH(lab)}"><b>${ic} ${escH(lab)}</b>${when?` <small>checked ${fmt(when)}</small>`:''}${c.parts.length>1?` <small>${escH(TX('chkParts'))}</small>`:''}`+
      c.parts.map(p=>` <q>${escH(p.quote)}</q> <a href="${safeUrl(p.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${escH(p.title||'source')} ↗</a>`).join('')+
      (c.reworded?` <small>${escH(fillTX('chkReworded',{d:fmt(c.reworded)}))}</small>`:'')+`</div>`;}
  const s=c.sources.find(x=>x.status===c.status&&x.quote);
  const q=s?` <q>${escH(s.quote)}</q> <a href="${safeUrl(s.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${escH(s.title||'source')} ↗</a>${s.sourceKind?` <small>(${escH(KIND[s.sourceKind]||s.sourceKind)}, found by web search)</small>`:''}`:'';
  const when=(c.sources.find(x=>x.checked)||{}).checked;
  return `<div class="chk chk-${cl}" title="${escH(lab)}"><b>${ic} ${escH(lab)}</b>${when?` <small>checked ${fmt(when)}</small>`:''}${q}${s&&s.note?` <small>${escH(s.note)}</small>`:''}</div>`;}
// Claims marked in the data by withdraw.js (tagClaims): show a claim's check next to it wherever it appears
function claimOf(o,k=''){const id=o&&o._c&&o._c[k];const c=id&&CLAIMS.get(id);return c&&c.kind==='fact'?c:null;}
function chkOf(o,k=''){const c=claimOf(o,k);if(!c)return'';const i=c.id.indexOf(':');return chk(c.id.slice(0,i),c.id.slice(i+1));}
function bestSrc(c){if(c&&c.parts&&c.status==='confirmed'&&c.parts.length)return c.parts[0];return c&&c.sources.find(x=>x.status===c.status&&x.quote);}
function chkLab(c){return (claims.labels&&claims.labels[c.status])||c.status;}
function chkLink(s){return `<a href="${safeUrl(s.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${escH(s.title||'source')} ↗</a>`;}
function chkMini(o,k=''){const c=claimOf(o,k);if(!c)return'';const [ic,cl]=CHK[c.status]||['○','no'];const s=bestSrc(c);
  return `<span class="chkm chk-${cl}" title="${escH(chkLab(c))}">${ic} ${s?chkLink(s):escH(chkLab(c))}</span>`;}
function chkTip(o,k=''){const c=claimOf(o,k);if(!c)return'';const [ic,cl]=CHK[c.status]||['○','no'];const s=bestSrc(c);
  return `<br><span class="chkm chk-${cl}">${ic} ${escH(chkLab(c))}${s?': '+escH(s.title||'source'):''}</span>`;}
// A row of the checked sources behind a chart, under it
function srcRow(id,cs){const svg=$(id);if(!svg)return;let box=$(id+'Src');
  if(!box){box=document.createElement('details');box.id=id+'Src';box.className='srcrow';svg.after(box);}
  const by=new Map();cs.filter(Boolean).forEach(c=>{const s=bestSrc(c),key=s?s.url:'#'+c.status;const e=by.get(key)||{c,s,n:0};e.n++;by.set(key,e);});
  const n=cs.filter(Boolean).length;box.hidden=!by.size;
  box.innerHTML=by.size?`<summary>${escH(TX('srcRowHead'))} (${n})</summary>`+[...by.values()].map(({c,s,n})=>{const [ic,cl]=CHK[c.status]||['○','no'];
    return `<span class="chkm chk-${cl}" title="${escH(chkLab(c))}">${ic} ${s?chkLink(s):escH(chkLab(c))}${n>1?` <small>×${n}</small>`:''}</span>`;}).join(' '):'';}
function chkSummary(){if(!window.claims||!claims.counts)return'';const n=claims.counts,L=claims.labels||{};
  const facts=Object.entries(n).filter(([k])=>k!=='assessment').reduce((a,[,v])=>a+v,0);
  const gone=claims.claims.filter(c=>c.status==='withdrawn');
  return `<div class="chksum"><h3>How the sources are checked</h3><p>Every factual claim in this page's data is listed with its source. Each week a script (no AI) reads every source and checks that the quoted words and the claim's figures are in it, word for word. Where a claim had no quote, an AI looks for supporting words in the source; the script checks those too, and nothing is shown as checked unless it passes. Where a claim had no source, or its sources did not support it, an AI searches the web for one (official material first, press last); the script reads each page it suggests and checks the words itself. A claim that still has no checked source is removed from the page, and searched for again later. Scores and ratings are the site's own assessment, shown as opinion.</p><p><b>${facts}</b> claims:</p><ul>${Object.entries(n).filter(([k,v])=>v&&k!=='assessment').map(([k,v])=>`<li>${escH(L[k]||k)}: <b>${v}</b></li>`).join('')}</ul>${gone.length?`<details><summary>Removed claims (${gone.length})</summary><ul>${gone.map(c=>`<li>${escH(c.label)}: <q>${escH(c.text)}</q> <small>searched ${fmt(c.sourceSearch.date)}</small></li>`).join('')}</ul></details>`:''}</div>`;}
/* ---- Step 5: AI opinions (labelled), from data/verdicts.json, data/stack.json and threats among the signals ---- */
const VCLS={'moved forward':'fwd','announced only':'ann','no change':'same','went backwards':'back',"can't tell":'unk'};
const curVerdict=h=>[...(h||[])].reverse().find(x=>x.agreed)||null;
// "Report an error": opens a public GitHub issue on this repo with the item named (address in data/text.json)
function reportLink(what,url){const u=TX('reportIssueUrl');if(!u)return'';
  const q=`?title=${encodeURIComponent('Error report: '+what)}&body=${encodeURIComponent(`What is wrong (and a source if you have one):\n\n\n---\nItem: ${what}\nPage: ${location.href}${url?'\nSource: '+url:''}`)}`;
  return `<a class="rpt" href="${safeUrl(u+q)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Report an error ↗</a>`;}
// Vendors' right of reply (5.8.0): a public GitHub issue titled for the vendor, words in data/text.json
function replyLink(name){const u=TX('reportIssueUrl');if(!u)return'';
  const q=`?title=${encodeURIComponent(fillTX('vgReplyTitle',{v:name||''}))}&body=${encodeURIComponent(fillTX('vgReplyBody',{v:name||'',p:location.href}))}`;
  return `<a class="rpt vreply" href="${safeUrl(u+q)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${escH(TX('vgReply'))}</a>`;}
/* Readiness gate (5.8.0): the vendor and organisation scores are AI-managed and may be wrong, so they stay hidden until
   the reader says they understand. Remembered for the visit (sessionStorage). Words: data/text.json (vg*). */
const VG_KEY='qdVendGate';
function vendOpen(){try{return sessionStorage.getItem(VG_KEY)==='1';}catch(e){return !!window._vgOpen;}}
function vendGate(){const v=$('view-vendors');if(!v)return;const open=vendOpen();v.classList.toggle('gated',!open);
  let g=$('vGate');if(open){if(g)g.remove();return;}
  if(!g){g=document.createElement('div');g.id='vGate';g.className='vgate';g.setAttribute('role','region');g.setAttribute('aria-labelledby','vgT');
    g.innerHTML=`<h3 id="vgT">${escH(TX('vgTitle'))}</h3>${TX('vgBody')}<div class="vgact"><button type="button" class="vgok" onclick="vendAccept()">${escH(TX('vgAccept'))}</button>${replyLink('')}</div>`;
    const at=v.querySelector('.aidisc')||v.querySelector('.vhead');at.after(g);}}
function vendAccept(){try{sessionStorage.setItem(VG_KEY,'1');}catch(e){}window._vgOpen=true;vendGate();
  if(!vendCharted){drawVendors();drawOrgs();vendCharted=true;}if(typeof drawHeat==='function')drawHeat();
  window.dispatchEvent(new Event('resize'));const d=$('dash-vendors');if(d)try{d.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}}
// Readiness written by the Readiness pass (data/readiness.json): checked sentences, the stage both AIs agreed, and
// the original v3.5 text kept underneath. Returns '' when there is no entry yet (the page then shows the original).
const RCLS={'in use':'fwd','being tested':'ann','plan published':'ann','no public plan':'same',"can't tell":'unk'};
function readyEntry(kind,name){const e=window.readiness&&readiness.entities&&readiness.entities.find(x=>x.key===kind+':'+name);return e&&((e.products||[]).length||(e.progress||[]).length)?e:null;}
function readyBlock(kind,name,orig){const e=readyEntry(kind,name);if(!e)return'';
  const list=(h,xs)=>xs&&xs.length?`<div class="silbl">${escH(TX(h))}</div><ul class="rlist">${xs.map(x=>`<li>${escH(x.text)}${chkMini(x)}</li>`).join('')}</ul>`:'';
  const st=e.stage?`<div class="vnow"><span class="vd vd-${RCLS[e.stage]||'unk'}">${escH(e.stage)}</span> <small>${escH(e.stageWhy||'')}</small></div>`:'';
  return `<div class="ai5 rblock"><div class="silbl">${escH(TX('readyHead'))} <small>${escH(fmt(e.date))}</small></div>${st}
    ${e.underReview?`<div class="sitext"><i>${escH(TX('readyReview'))}</i> ${escH(e.underReview)}</div>`:''}
    ${list('readyProducts',e.products)}${list('readyProgress',e.progress)}
    <small class="ailab">${escH(e.label||'')} Models: ${escH([e.by,e.second&&e.second.model].filter(Boolean).join(' and '))}.</small>${reportLink(name,(e.progress&&e.progress[0]||{}).url)}
    <details class="rorig"><summary>${escH(TX('readyOrig'))}</summary>${orig}</details></div>`;}
// This week's takeaway at the top of each tab (data/takeaways.json, AI-written from checked sources, labelled)
function buildTakeaways(){const T=window.takeaways&&takeaways.tabs;if(!T)return;
  Object.entries(T).forEach(([tab,t])=>{const sec=$('view-'+tab);if(!sec||!t.sentences||!t.sentences.length)return;
    let box=sec.querySelector('.aitk');if(!box){box=document.createElement('div');box.className='ai5 aitk';const at=sec.querySelector('.vdesc')||sec.querySelector('.vhead');if(at)at.after(box);else sec.prepend(box);}
    const cite=c=>c.url?`<a href="${safeUrl(c.url)}" target="_blank" rel="noopener" title="${escH(c.title||c.id)}">↗</a>`:'';
    box.innerHTML=`<div class="aitk-h">${escH(TX('tkHead'))} <time>${escH(fmt(t.date))}</time></div><p>${t.sentences.map(x=>`${escH(x.text)}<sup class="tkc">${(x.cites||[]).map(cite).join('')}</sup>`).join(' ')}</p>
      <small class="ailab">${escH(t.label||'')} Models: ${escH([t.by,t.review&&t.review.model].filter(Boolean).join(' and '))}.</small> ${reportLink(TX('tkHead')+' ('+tab+')')}`;});}
function verdictBlock(kind,name){const vd=window.verdicts&&verdicts.history&&verdicts.history[kind+':'+name];
  const head=`<div class="silbl">Weekly AI verdict</div>`;
  if(!vd||!vd.length)return `<div class="ai5 vblock">${head}<div class="sitext">${escH(TX('verdictNone'))}</div>${reportLink(name)}</div>`;
  const cur=curVerdict(vd),last=vd[vd.length-1];
  const row=x=>`<li><time>${fmt(x.date)}</time> <span class="vd vd-${VCLS[x.verdict]||'unk'}">${escH(x.verdict)}</span>${x.agreed?'':' <i>(under review)</i>'}</li>`;
  return `<div class="ai5 vblock">${head}${cur?`<div class="vnow"><span class="vd vd-${VCLS[cur.verdict]||'unk'}">${escH(cur.verdict)}</span> <time>${fmt(cur.date)}</time></div><div class="sitext">${escH(cur.summary)}</div><div class="chk chk-ok"><q>${escH(cur.source.quote)}</q> <a href="${safeUrl(cur.source.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${escH(cur.source.title||'source')} ↗</a></div>`:''}
    ${last.agreed?'':`<div class="sitext"><i>Under review by the AIs:</i> ${escH(last.underReview||'')}</div>`}
    <small class="ailab">${escH(last.label)} Models: ${escH([last.by,last.second&&last.second.model].filter(Boolean).join(' and '))}.</small>
    ${vd.length>1?`<details><summary>History (${vd.length})</summary><ul class="vhist">${vd.slice().reverse().map(row).join('')}</ul></details>`:''}${reportLink(name,cur&&cur.source.url)}</div>`;}
function stackView(name){const h=window.stackViews&&stackViews.history;if(!h||!h.length)return'';const last=h[h.length-1];
  const views=last.models.map(m=>({m,c:m.components.find(x=>x.name===name)})).filter(x=>x.c);if(!views.length)return'';
  const past=h.slice(-6).map(e=>`${fmt(e.date)}: ${e.models.map(m=>{const c=m.components.find(x=>x.name===name);return c?c.gauge:'–';}).join(' / ')}`).join(' · ');
  return `<div class="ai5"><div class="lbl two">AI view, ${escH(fmt(last.date))}</div>${views.map(({m,c})=>`<div class="aig"><span class="aim">${escH(m.model)}</span><span class="track"><i style="width:${Math.max(0,Math.min(100,c.gauge))}%"></i></span><b>${c.gauge}</b></div><div class="detail">${escH(c.why)}${c.held?' <i>(this week\'s view was held back by the checks; last view shown)</i>':''}</div>`).join('')}<small class="ailab">${escH(last.label)}${h.length>1?' Earlier: '+escH(past):''}</small>${reportLink('Stack: '+name)}</div>`;}
const THR={'quantum-cryptanalysis':'Quantum cryptanalysis','pqc-attack':'Attack on post-quantum algorithms','classical-break':'Real-world break','hndl':'Harvest now, decrypt later','warning':'Official warning'};
function drawThreatFeed(){const box=$('threatFeed');if(!box)return;const t=(window.signals&&signals.signals||[]).filter(g=>g.threat).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  box.innerHTML=`<h3>Latest cryptographic threats</h3><p class="csub">${escH(TX('threatFeedSub'))}</p>`+(t.length?t.slice(0,20).map(g=>`<div class="tfi tfi-${escH(g.threat)}"><time>${sigDate(g)}</time><span class="tk">${escH(THR[g.threat]||g.threat)}</span><div><b class="tti">${escH(g.title)}</b><div class="tdet"> ${escH(g.summary||'')}<div class="tmean"><b>What this means for Q-Day:</b> ${escH(g.meaning||'')} <small class="ailab">${escH(g.meaningLabel||'')}</small></div><a class="srclink" href="${safeUrl(g.source&&g.source.url)}" target="_blank" rel="noopener">${escH((g.source&&(g.source.publisher||g.source.title))||'source')} ↗</a> ${reportLink(g.title,g.source&&g.source.url)}</div></div></div>`).join(''):`<p class="tnone">${escH(TX('threatFeedNone'))}</p>`);}
function signalRow(g){return `<div class="sigrow"><span class="sigdir sig-${escH(g.direction)}">${escH(DIR[g.direction]||g.direction)}</span><time>${sigDate(g)}</time><span><b>${escH(g.title)}</b> ${escH(g.summary||'')} <a class="srclink" href="${safeUrl(g.source&&g.source.url)}" target="_blank" rel="noopener">${escH((g.source&&(g.source.publisher||g.source.title))||'source')} ↗</a><em class="siglab">${escH(g.label||'')}</em></span></div>`;}
function buildMotion(){
  const box=$('motion');if(!box)return;
  const P=clock.positions,d=monthsBetween(clockFirst.likely,clockNow.likely);
  const moved=d===0?'the same as the original':`${Math.abs(d)} month${Math.abs(d)===1?'':'s'} ${d<0?'earlier':'later'} than the original`;
  const cl=document.querySelector('#view-clocks .clocks');
  if(cl&&!$('qDef')){const q=document.createElement('p');q.id='qDef';q.className='ai5 qdef';q.innerHTML=TX('qDef');($('scenWrap')||cl).after(q);}
  const R=clock.rules||{},lastAi=[...P].reverse().find(p=>p.kind==='ai'),nextRev=lastAi&&R.minDaysBetweenReviews?new Date(Date.parse(lastAi.date)+R.minDaysBetweenReviews*864e5):null;
  let h=`<div class="mhead"><span class="mlab">${d<0?'↙ Closer':d>0?'↗ Further':'Motion'}</span> Most likely Q-Day <b>${fmtQ(clockNow.likely)}</b>, ${moved} (${escH(clockFirst.by)}, ${fmt(clockFirst.date)}).</div>`+(nextRev?`<p class="mnote mcad">${escH(fillTX('clockCadence',{d:fmt(nextRev),m:R.weakEvidenceMonths}))}</p>`:'');
  h+=`<div class="mtrail" aria-label="How the most likely date has moved">${P.filter((p,i)=>i===0||fmtQ(p.likely)!==fmtQ(P[i-1].likely)).map(p=>`<span class="mstep${p.kind==='original'?' orig':''}"><small>${fmt(p.date)}</small>${fmtQ(p.likely)}</span>`).join('<span class="marr" aria-hidden="true">→</span>')}</div>`;
  if(P.length===1){
    h+=`<p class="mnote">This is the original estimate. From the first weekly run it is reviewed once a month against new evidence and the opinions of two AIs; each move shows here with the evidence behind it.</p>`;
  }else{
    h+=`<div class="mops"><div class="mwarn">⚠ ${escH(clock.label)} · ${fmt(clockNow.date)}</div>`+
      (clockNow.opinions||[]).map(o=>`<div class="mop"><b>${escH(o.model)}</b> <span>earliest ${fmtQ(o.earliest)} · most likely ${fmtQ(o.likely)} · latest ${fmtQ(o.latest)}</span><p>${escH(o.reasoning)}</p></div>`).join('')+
      (clockNow.held?`<p class="mnote">${escH(clockNow.held)}</p>`:'')+`</div>`;
    const why=(clockNow.signals||[]).map(id=>signals.signals.find(g=>g.id===id)).filter(Boolean);
    if(why.length)h+=`<div class="msub">Why it moved</div>`+why.map(signalRow).join('');
  }
  const recent=[...signals.signals].sort((a,b)=>b.date.localeCompare(a.date));
  h+=`<button class="disc" aria-expanded="false" data-target="sigAll" onclick="toggle(this)" style="margin-top:10px">All signals (${recent.length})<svg class="ic chev" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></button><div class="disc-body" id="sigAll" hidden>${recent.length?recent.map(signalRow).join(''):'<p class="mnote">No signals yet: the weekly run adds them from new research, hardware results, expert surveys and government announcements, each with its source.</p>'}</div>`;
  box.innerHTML=h;
}
let scen='weighted',tgt='rsa',qTarget=new Date(model.scenarios.weighted.date);
const nTarget=new Date(NCSC_DEADLINE);
function toggle(btn){const open=btn.getAttribute('aria-expanded')==='true';btn.setAttribute('aria-expanded',String(!open));const t=$(btn.dataset.target);if(t)t.hidden=open;if(btn.classList.contains('sechead'))updatePlanAll();}
function planAll(){
  const heads=document.querySelectorAll('#view-plan .sechead');
  const anyClosed=[...heads].some(h=>h.getAttribute('aria-expanded')!=='true');
  heads.forEach(h=>{h.setAttribute('aria-expanded',String(anyClosed));const t=$(h.dataset.target);if(t)t.hidden=!anyClosed;});
  updatePlanAll();
}
function updatePlanAll(){
  const b=$('planAllBtn');if(!b)return;const s=b.querySelector('span');if(!s)return;
  const anyClosed=[...document.querySelectorAll('#view-plan .sechead')].some(h=>h.getAttribute('aria-expanded')!=='true');
  s.textContent=anyClosed?'Expand all':'Collapse all';
}
function toggleCard(c){const next=c.getAttribute('aria-expanded')==='true'?'false':'true';const top=c.offsetTop;[...document.querySelectorAll('#view-stack .comp')].filter(k=>Math.abs(k.offsetTop-top)<2).forEach(k=>k.setAttribute('aria-expanded',next));}
function fitDigits(){document.querySelectorAll('.counter .unit b').forEach(b=>{b.style.fontSize='';let fs=parseFloat(getComputedStyle(b).fontSize),g=0;while(b.scrollWidth>b.clientWidth+0.5&&fs>9&&g<40){fs-=1;b.style.fontSize=fs+'px';g++;}});}
// NaN when the points it needs were removed (no checked source): callers then show nothing rather than a guess
function crossover(floor){const road=collapse.builtRoadmap,log=Math.log10;if(!floor||road.length<2)return NaN;const a=road[road.length-2],b=road[road.length-1];const m=(log(b.y)-log(a.y))/(b.x-a.x);return b.x+(log(floor)-log(b.y))/m;}
const linkIcon='<svg class="ic" viewBox="0 0 24 24"><path d="M10 13a5 5 0 007 0l2-2a5 5 0 00-7-7l-1 1"/><path d="M14 11a5 5 0 00-7 0l-2 2a5 5 0 007 7l1-1"/></svg>';

/* ============================ NAV + URL STATE ============================ */
let charted=false;let vendCharted=false;let _wideT=null;
function showView(v,fromPop){
  document.querySelectorAll('.view').forEach(s=>s.classList.toggle('active',s.id==='view-'+v));
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.v===v));
  if(v==='clocks'&&!$('welcome').classList.contains('open'))setTimeout(()=>playClock(),60);
  if(v==='trends'&&!charted){drawCollapse();drawOutlook();charted=true;}
  if(v==='threats'&&!threatsCharted){drawThreatFeed();drawVulnCluster();threatsCharted=true;}
  if(v==='plan'&&!planCharted){drawSizes();drawGantt();buildPlanTop();planCharted=true;}
  if(v==='vendors'){vendGate();if(!vendCharted&&vendOpen()){drawVendors();drawOrgs();vendCharted=true;}}
  if(v==='learn'&&!learnCharted){drawEcc();buildSizeBars();drawConst();drawCycle();drawMgmt();learnCharted=true;}
  if(v==='clocks')requestAnimationFrame(fitDigits);
  syncURL(v,!fromPop);window.scrollTo({top:0,behavior:'auto'});
}
addEventListener('popstate',e=>{try{const p=new URLSearchParams(location.search);const t=p.get('tab')||'clocks';if(document.getElementById('view-'+t))showView(t,true);}catch(err){}});
function curView(){const a=document.querySelector('.view.active');return a?a.id.replace('view-',''):'clocks';}
let _navReady=false;
function syncURL(v,push){try{const p=new URLSearchParams();p.set('tab',v||curView());p.set('scenario',scen);p.set('target',tgt);if(document.documentElement.dataset.theme==='light')p.set('theme','light');const u='?'+p.toString();if(push&&_navReady)history.pushState({tab:v},'',u);else history.replaceState({tab:v||curView()},'',u);}catch(e){}}
function readURL(){try{const p=new URLSearchParams(location.search);if(p.get('theme')==='light')document.documentElement.dataset.theme='light';const s=p.get('scenario');if(s&&model.scenarios[s])scen=s;const t=p.get('target');if(t==='ecc'||t==='rsa')tgt=t;return p.get('tab');}catch(e){return null;}}

/* ============================ THEME ============================ */
const sunI='<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const moonI='<svg class="ic" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>';
function paintTheme(){const light=document.documentElement.dataset.theme==='light';$('themeBtn').innerHTML=light?sunI:moonI;$('themeBtn').title=light?'Switch to dark':'Switch to light';}
function toggleTheme(){document.documentElement.dataset.theme=document.documentElement.dataset.theme==='light'?'dark':'light';paintTheme();if(charted){drawCollapse();drawOutlook();}if(threatsCharted){drawVulnCluster();}if(planCharted){drawSizes();drawGantt();}if(vendCharted){drawVendors();drawOrgs();}if(learnCharted){drawEcc();drawConst();drawCycle();_mgSel=null;drawMgmt();}syncURL();}

/* ============================ COUNTDOWN ============================ */
function parts(ms){ms=Math.max(0,ms);return{d:Math.floor(ms/864e5),h:Math.floor(ms%864e5/36e5),m:Math.floor(ms%36e5/6e4),s:Math.floor(ms%6e4/1e3)};}
let lastLen=0,lastDay=-1;
function tick(){
  const q=parts(qTarget-new Date()),n=parts(nTarget-new Date());
  const spin=performance.now()<_tlSpin;if(!spin)$('q_d').textContent=q.d;$('q_h').textContent=String(q.h).padStart(2,'0');$('q_m').textContent=String(q.m).padStart(2,'0');$('q_s').textContent=String(q.s).padStart(2,'0');
  if(!spin)$('n_d').textContent=n.d;$('n_h').textContent=String(n.h).padStart(2,'0');$('n_m').textContent=String(n.m).padStart(2,'0');$('n_s').textContent=String(n.s).padStart(2,'0');
  const len=Math.max(String(q.d).length,String(n.d).length);if(len!==lastLen){lastLen=len;fitDigits();}
  if(q.d!==lastDay){lastDay=q.d;$('srCountdown').textContent='Estimated Q-Day '+fmtQ(clockNow[AXES[scen]])+', about '+q.d.toLocaleString('en-GB')+' days away. NCSC deadline '+n.d.toLocaleString('en-GB')+' days away.';}
}
function setBuffer(){
  const gap=Math.round((qTarget-nTarget)/864e5),b=$('buffer');
  if(gap>=0){b.className='buffer pos';$('bufVal').textContent='+'+(gap/365).toFixed(1)+' yr';$('bufNote').textContent=TX('headroomIfMet');}
  else{b.className='buffer neg';$('bufVal').textContent=(gap/365).toFixed(1)+' yr';$('bufNote').textContent='Q-Day BEFORE migration completes.';}
  // Mosca (5.8.0): data that must stay secret X years after it is sent is exposed if X + migration time > time to Q-Day,
  // so the headroom for it is (Q-Day − deadline) − X. Lifetimes from data/text.json (hLives).
  let l=$('bufLives');if(!l){l=document.createElement('div');l.id='bufLives';l.className='hlives';$('bufNote').after(l);}
  l.innerHTML=`<div class="hlt">${escH(TX('hLivesHead'))}</div>`+mosLives().map(r=>`<div class="hl${r.h<0?' late':''}"><span>${escH(fillTX('hLife',{x:r.x}))}</span><b>${escH(fillTX(r.h<0?'hLifeLate':'hLifeOk',{n:Math.abs(r.h).toFixed(1)}))}</b></div>`).join('');
}
// Headroom for each data lifetime in text.json (hLives): (Q-Day − deadline) − lifetime, in years
function mosLives(){const gap=(qTarget-nTarget)/864e5/365.25;return TX('hLives').split(/\s+/).filter(Boolean).map(Number).map(x=>({x,h:gap-x}));}

/* ============================ THE TIMELINE (Clocks, v4) ============================
   One picture of the race: the estimate range, Today, the NCSC deadline, the original and current Q-Day, the headroom
   between them, and the reader's own Mosca bar (X + Y from today). It animates on the first view of each visit: the
   full version when it is the reader's first visit or the clock has moved since their last, a short one otherwise,
   none for readers who ask for less motion. "Replay" plays the full version. Words: data/text.json (tl*). */
const ymDate=s=>new Date(s.length>7?s:s+'-01T00:00:00Z');
const yrsOf=d=>d.getUTCFullYear()+(d.getUTCMonth()+d.getUTCDate()/31)/12;
const fillTX=(k,o)=>TX(k).replace(/\{(\w+)\}/g,(m,x)=>o[x]!=null?o[x]:m);
const reduceMotion=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}};
let tlShown=false,tlMosca=false,_tlSpin=0;
function moscaSet(){try{return localStorage.getItem('qday_mosca_set')==='1';}catch(e){return false;}}
function buildAnswer(){
  const box=$('qAnswer');if(!box)return;
  const s=model.scenarios[scen],gap=(qTarget-nTarget)/864e5/365.25,first=ymDate(clockFirst[AXES[scen]]),mv=monthsBetween(clockFirst[AXES[scen]],clockNow[AXES[scen]]);
  const o={label:escH(s.label),date:escH(fmtQ(clockNow[AXES[scen]])),gap:Math.abs(gap).toFixed(1),ncsc:escH(fmt(nTarget)),orig:escH(fmt(clockFirst.date)),when:escH(fmt(clockNow.date)),n:Math.abs(mv),
    dir:escH(TX(mv<0?'tlEarlier':'tlLater')),s:Math.abs(mv)===1?'':'s'};
  box.innerHTML=`<p class="qa1">${fillTX(gap>=0?'tlAnswerAfter':'tlAnswerBefore',o)}</p><p class="qa2">${fillTX(mv===0?'tlSame':'tlMoved',o)} ${fillTX(clock.positions.length>1?'tlReconsidered':'tlWeekly',o)}</p>`;
}
function drawTimeline(mode){   // mode: 'full' | 'short' | undefined (no animation)
  const svg=$('qtlSvg');if(!svg)return;const box=svg.parentElement;
  const cs=getComputedStyle(box),W=Math.max(280,Math.floor(box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight))),narrow=W<600,fs=narrow?12:14,fsm=narrow?10:11.5;
  const X=+$('mX').value,Yv=+$('mY').value;tlMosca=moscaSet();
  const today=new Date(),t0=today.getUTCFullYear(),q=qTarget,qx0=ymDate(clockFirst[AXES[scen]]);
  const lo=ymDate(clockNow.earliest),hi=ymDate(clockNow.latest);
  const span=Math.max(yrsOf(hi)+2,yrsOf(nTarget)+2)-t0,x1=t0+Math.min(Math.max(span,tlMosca?Math.min(X+Yv,span+6)+1:0),24);
  const L=narrow?14:30,R=narrow?16:34,px0=y=>L+(y-t0)/(x1-t0)*(W-L-R);
  // Q-Day's label goes right of its line; where that would run off the edge it is lifted above the NCSC label
  const ql=narrow?[TX('tlQdayShort'),fmtQ(clockNow[AXES[scen]])]:[fillTX('tlQdayLong',{label:model.scenarios[scen].label,d:fmtQ(clockNow[AXES[scen]])})];
  // Text widths measured, not guessed (a hidden tab measures 0: then a generous guess)
  const MF=cssvar('--mono')||'monospace',meas=(t,size,weight=400)=>{const e=el('text',{x:0,y:-99,'font-family':MF,'font-size':size,'font-weight':weight},t);svg.appendChild(e);const w=e.getBBox().width;e.remove();return w||String(t).length*size*.68;};
  const qw=Math.max(...ql.map(t=>meas(t,fs,700))),qxa=px0(yrsOf(qTarget)),lift=qxa>=px0(yrsOf(nTarget))&&qxa+7+qw>W-2;
  const px=px0,Y=(narrow?104:96)+(lift?ql.length*15+6:0);
  const rows={rng:Y+(narrow?36:38),gho:Y+(narrow?52:56),head:Y+(narrow?74:80)};rows.mos=rows.head+(narrow?58:54);
  const H=(tlMosca?rows.mos+30:rows.head+30);
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('height',H);svg.innerHTML='';
  const C={ink:cssvar('--ink'),mut:cssvar('--muted'),fnt:cssvar('--faint'),thr:cssvar('--threat'),thr2:cssvar('--threat-2'),def:cssvar('--defence'),bad:cssvar('--alert')||'#ff5d6c'},M=cssvar('--mono')||'monospace';
  const add=(n,a,t)=>{const e=el(n,a,t);svg.appendChild(e);return e;};
  const T=(x,y,t,a={})=>add('text',{x,y,fill:C.mut,'font-family':M,'font-size':fsm,...a},t);
  const anim=mode&&!reduceMotion(),sp=mode==='full'?1:0.4,A=(e,k,dur,delay,ease='ease-out')=>{if(anim&&e.animate)try{e.animate(k,{duration:dur*1000*sp,delay:delay*1000*sp,easing:ease,fill:'backwards'});}catch(x){}return e;};
  const fade=(e,d)=>A(e,[{opacity:0},{opacity:1}],.5,d);
  const draw=(e,len,d,dur=.9)=>A(e,[{strokeDasharray:len,strokeDashoffset:len},{strokeDasharray:len,strokeDashoffset:0}],dur,d);
  // axis and years
  draw(add('line',{x1:px(t0),y1:Y,x2:px(x1),y2:Y,stroke:C.fnt,'stroke-width':2}),W,0,1);
  const step=narrow?(x1-t0>14?4:2):(x1-t0>18?2:1);
  for(let y=t0+1;y<=x1;y++){const x=px(y);fade(add('line',{x1:x,y1:Y-4,x2:x,y2:Y+4,stroke:C.fnt}),.05*(y-t0));if((y-t0)%step===0&&x+meas(y,fsm)/2<W-1)fade(T(x,Y+18,y,{'text-anchor':'middle',fill:C.fnt}),.05*(y-t0));}
  // estimate range
  const bx=px(yrsOf(lo)),bw=Math.max(4,px(yrsOf(hi))-bx);
  const band=add('rect',{x:bx,y:Y-20,width:bw,height:40,rx:8,fill:'rgba(255,158,61,.12)',stroke:'rgba(255,158,61,.38)'});
  fade(band,.9);A(band,[{opacity:1},{opacity:.45},{opacity:1}],.7,1.4,'ease-in-out');
  fade(T(Math.min(bx+bw,W-4),rows.rng,fillTX(narrow?'tlRangeShort':'tlRange',{from:fmtQ(clockNow.earliest),to:fmtQ(clockNow.latest)}),{'text-anchor':'end',fill:C.thr2}),1);
  // today
  const tx=px(yrsOf(today));
  fade(add('line',{x1:tx,y1:Y-30,x2:tx,y2:Y+6,stroke:C.ink,'stroke-width':1.5,'stroke-dasharray':'3 3'}),.6);
  fade(T(tx+3,Y-36,TX('tlToday'),{fill:C.ink}),.6);
  // NCSC deadline and Q-Day: labels go on the outer side of each line
  const nx=px(yrsOf(nTarget)),qx=px(yrsOf(q)),qLeft=qx<nx,top=Y-(narrow?70:58);
  fade(add('line',{x1:nx,y1:top-4,x2:nx,y2:Y+10,stroke:C.def,'stroke-width':3}),.7);
  const nl=narrow?[TX('tlNcsc'),fillTX('tlNcscYear',{y:nTarget.getUTCFullYear()})]:[fillTX('tlNcscLong',{y:nTarget.getUTCFullYear()})];
  nl.forEach((t,k)=>fade(T(qLeft?nx+7:nx-7,top+k*15,t,{'text-anchor':qLeft?'start':'end',fill:C.def,'font-size':fs,'font-weight':600}),.7));
  const moved=Math.abs(px(yrsOf(qx0))-qx)>1;
  if(moved){const g=add('g',{});g.appendChild(el('circle',{cx:px(yrsOf(qx0)),cy:Y,r:9,fill:'none',stroke:'rgba(255,158,61,.55)','stroke-width':2,'stroke-dasharray':'3 3'}));fade(g,1.2);}
  const og=fillTX('tlOriginal',{d:fmtQ(clockFirst[AXES[scen]])}),ow=meas(og,fsm)/2+2;
  fade(T(Math.min(W-ow,Math.max(ow,moved?px(yrsOf(qx0)):qx)),rows.gho,og,{'text-anchor':'middle'}),1.2);
  const qg=add('g',{class:'qmark'});
  qg.appendChild(el('circle',{cx:qx,cy:Y,r:7,fill:C.thr}));
  qg.appendChild(el('line',{x1:qx,y1:top-4,x2:qx,y2:Y-9,stroke:C.thr,'stroke-width':2}));
  const qtop=lift?top-ql.length*15-6:top;
  if(lift)qg.appendChild(el('line',{x1:qx,y1:qtop-4,x2:qx,y2:top-4,stroke:C.thr,'stroke-width':2}));
  ql.forEach((t,k)=>qg.appendChild(el('text',{x:lift?W-2:qLeft?qx-7:qx+7,y:qtop+k*15,'text-anchor':lift||qLeft?'end':'start',fill:C.thr,'font-family':M,'font-size':fs,'font-weight':700},t)));
  if(moved)A(qg,[{transform:`translateX(${px(yrsOf(qx0))-qx}px)`,opacity:.3},{transform:'translateX(0)',opacity:1}],1,1.4,'cubic-bezier(.3,.7,.3,1)');
  else A(qg,[{transform:'translateY(-26px)',opacity:0},{transform:'translateY(0)',opacity:1}],.8,1.4,'cubic-bezier(.34,1.56,.64,1)');
  // headroom between the deadline and Q-Day
  const gap=(qTarget-nTarget)/864e5/365.25,hc=gap>=0?C.def:C.bad,ha=Math.min(nx,qx),hb=Math.max(nx,qx);
  draw(add('path',{d:`M${gap>=0?ha:hb} ${rows.head} L${gap>=0?hb:ha} ${rows.head}`,stroke:hc,'stroke-width':3,fill:'none'}),hb-ha+1,2.2,.6);
  const ht=T((ha+hb)/2,rows.head+18,'',{'text-anchor':'middle',fill:hc,'font-size':fs,'font-weight':700});fade(ht,2.2);
  const hText=v=>fillTX(gap>=0?(narrow?'tlHeadroomShort':'tlHeadroom'):'tlShortfall',{n:(gap>=0?'+':'−')+v.toFixed(1)});
  if(anim){const t1=performance.now()+2200*sp,d=700*sp;const f=t=>{const k=Math.max(0,Math.min(1,(t-t1)/d));ht.textContent=hText(Math.abs(gap)*k);if(k<1)requestAnimationFrame(f);};requestAnimationFrame(f);}else ht.textContent=hText(Math.abs(gap));
  // the reader's Mosca bar: from today, X + Y years
  if(tlMosca){const need=X+Yv,end=yrsOf(today)+need,ex=Math.min(px(end),W-R),qy=yrsOf(q),exposed=end>qy,cut=exposed?qx:ex;
    const g1=add('path',{d:`M${tx} ${rows.mos} L${cut} ${rows.mos}`,stroke:C.def,'stroke-width':8,'stroke-linecap':'round',fill:'none'});draw(g1,cut-tx+1,2.7,.7);
    if(exposed){const g2=add('path',{d:`M${qx} ${rows.mos} L${ex} ${rows.mos}`,stroke:C.bad,'stroke-width':8,'stroke-linecap':'round',fill:'none'});draw(g2,ex-qx+1,3.3,.4);
      if(px(end)>W-R)fade(T(W-4,rows.mos-8,'→',{'text-anchor':'end',fill:C.bad,'font-size':fs}),3.5);}
    const over=Math.round(end-qy);
    fade(T(tx,rows.mos+22,fillTX(narrow?(exposed?'tlMoscaExposedShort':'tlMoscaOkShort'):(exposed?'tlMoscaExposed':'tlMoscaOk'),{x:X,y:Yv,n:Math.abs(over),s:Math.abs(over)===1?'':'s'}),{fill:exposed?C.bad:C.def,'font-size':fs,'font-weight':600}),3.4);
    fade(T(tx,rows.mos-12,TX(narrow?'tlMoscaLabShort':'tlMoscaLab'),{fill:C.fnt}),2.7);}
  // the counters spin up with it
  if(anim){_tlSpin=performance.now()+1900*sp;const q0=parts(qTarget-new Date()).d,n0=parts(nTarget-new Date()).d,s0=performance.now()+300*sp,d=1600*sp;
    const f=t=>{const k=Math.max(0,Math.min(1,(t-s0)/d)),e=1-Math.pow(1-k,3);$('q_d').textContent=Math.round(q0*e);$('n_d').textContent=Math.round(n0*e);if(k<1)requestAnimationFrame(f);};requestAnimationFrame(f);
    const a2=document.querySelector('#qAnswer .qa2');if(a2)A(a2,[{opacity:0},{opacity:1}],.6,2.8);}
  $('qtlFoot').textContent=TX('tlFoot');
}
function playClock(force){
  if(curView()!=='clocks'&&!force)return;
  const mode='full';try{localStorage.setItem('qday_seen',clockNow.date);}catch(e){}   // the full opening animation on every visit (Stuart, 4 Dec 2026)
  if(tlShown&&!force)return;tlShown=true;
  drawTimeline(mode);
  if(mode==='full'&&!force&&!moscaSet()&&!reduceMotion()){const c=$('moscaCta');if(c)setTimeout(()=>{c.classList.add('glow');setTimeout(()=>c.classList.remove('glow'),2600);},3600);}
}
function goMosca(){const b=$('moscaToggle'),box=$('moscaBox');if(b&&box&&box.hidden)toggle(b);try{localStorage.setItem('qday_mosca_set','1');}catch(e){}drawTimeline();
  const f=$('moscaForm');if(f&&f.scrollIntoView)f.scrollIntoView({behavior:reduceMotion()?'auto':'smooth',block:'start'});}
let _tlRz=null;addEventListener('resize',()=>{clearTimeout(_tlRz);_tlRz=setTimeout(()=>{if(tlShown)drawTimeline();},150);});

/* ============================ SCENARIO + MOSCA ============================ */
function buildScenario(){$('scenario').innerHTML=Object.entries(model.scenarios).map(([k,s])=>`<button class="sbtn" data-k="${k}" onclick="setScenario('${k}')">${s.label}</button>`).join('');}
function setScenario(k){
  scen=k;qTarget=new Date(model.scenarios[k].date);
  document.querySelectorAll('.sbtn').forEach(b=>b.classList.toggle('on',b.dataset.k===k));
  $('qScenarioLabel').textContent=model.scenarios[k].label;
  $('qDate').innerHTML=escH(fmtQ(clockNow[AXES[scen]]))+'<small class="qdm">'+escH(TX('qDateNote'))+'</small>';$('scenText').textContent=model.scenarios[k].text;
  const zc=$('zChip');if(zc){const Z=model.scenarios[k].year-nowYear();zc.innerHTML='Z &#8776; <b>'+Z+' years</b> &#8212; this scenario puts Q-Day at <b>'+model.scenarios[k].year+'</b>';}
  setBuffer();tick();mosca();buildAnswer();if(tlShown)drawTimeline();syncURL();
}
function mosca(user){
  if(user===true){try{if(localStorage.getItem('qday_mosca_set')!=='1'){localStorage.setItem('qday_mosca_set','1');}}catch(e){}if(tlShown)drawTimeline();}
  const X=+$('mX').value,Y=+$('mY').value,Z=model.scenarios[scen].year-nowYear();
  $('xOut').textContent=X+'y';$('yOut').textContent=Y+'y';
  {const m=$('mAssume');if(m)m.textContent=Y===yToDeadline()?fillTX('mAssumeDeadline',{y:Y,ncsc:fmt(nTarget)}):TX('mAssumeOwn');}
  const need=X+Y,scaleMax=Math.max(need,Z,1);
  $('barX').style.width=(X/scaleMax*100)+'%';$('barY').style.width=(Y/scaleMax*100)+'%';
  $('zScale').textContent='Z \u2248 '+Z+'y (to '+model.scenarios[scen].year+')';
  const r=$('mResult'),exposed=need>Z,over=need-Z;
  r.className='mresult '+(exposed?'exposed':'ok');
  try{const k='qday_mosca',key=X+','+Y+','+scen,all=JSON.parse(localStorage.getItem(k)||'{}'),was=all[key],mv=$('moscaMoved');
    if(mv){mv.hidden=!(was&&was.pos!==clockNow.date&&was.exposed!==exposed);
      if(!mv.hidden)mv.textContent='Your answer changed because Q-Day moved on '+fmt(clockNow.date)+' (see Motion above).';}
    delete all[key];all[key]={pos:clockNow.date,exposed};const ks=Object.keys(all);ks.slice(0,Math.max(0,ks.length-30)).forEach(x=>delete all[x]);
    localStorage.setItem(k,JSON.stringify(all));}catch(e){}
  $('mVerdict').textContent=exposed?('Exposed \u2014 X + Y > Z by ~'+over+' year'+(over===1?'':'s')):'On track \u2014 X + Y \u2264 Z';
  $('mDetail').textContent=exposed
    ?('You need ~'+need+' years (X '+X+' + Y '+Y+') but only ~'+Z+' remain before this scenario\u2019s Q-Day. Data with this shelf-life should be migrated now \u2014 harvest-now-decrypt-later already applies.')
    :('You need ~'+need+' years (X '+X+' + Y '+Y+') and ~'+Z+' remain \u2014 a margin of ~'+(Z-need)+' year'+((Z-need)===1?'':'s')+'. Keep the plan moving; margins shrink as estimates accelerate.');
}
function toggleRec(b){const x=b.nextElementSibling;const open=!x.hidden;x.hidden=open;b.setAttribute('aria-expanded',String(!open));}
let aMode=null;const aAns={exec:{},tech:{},auditor:{}};const aW={exec:{},tech:{},auditor:{}};let aX=null,aY=null;
function qdw(i){return (assess[aMode][i]&&assess[aMode][i].dw)||1;}
function qw(i){const w=aW[aMode][i];return (w===undefined)?qdw(i):w;}
function fmtW(v){return '\u00d7'+v.toFixed(2).replace(/0$/,'');}
function resetQW1(i){delete aW[aMode][i];const inp=$('qwIn_'+i);if(inp)inp.value=Math.round(qdw(i)*100);const o=$('qwOut_'+i);if(o)o.textContent=fmtW(qdw(i));const r=$('qwReset');if(r)r.hidden=!Object.keys(aW[aMode]).length;scoreAssess();}
function toggleQwExp(i){const d=$('qwExp_'+i);if(d)d.hidden=!d.hidden;}
function setQW(i,v){aW[aMode][i]=(+v)/100;const o=$('qwOut_'+i);if(o)o.textContent=fmtW(qw(i));const r=$('qwReset');if(r)r.hidden=!Object.keys(aW[aMode]).length;scoreAssess();}
function resetQW(){aW[aMode]={};document.querySelectorAll('#assessQs .qwrow input').forEach((inp,i)=>{inp.value=Math.round(qdw(i)*100);});document.querySelectorAll('#assessQs .qwrow output').forEach((o,i)=>{o.textContent=fmtW(qdw(i));});const r=$('qwReset');if(r)r.hidden=true;scoreAssess();}
function saveAns(){try{sessionStorage.setItem('qday_assess2',JSON.stringify(aAns));}catch(e){}}
function loadAns(){try{const s=sessionStorage.getItem('qday_assess2');if(s){const o=JSON.parse(s);['exec','tech','auditor'].forEach(k=>{if(o&&o[k])aAns[k]=o[k];});}}catch(e){}}
function segId(k){return 'seg'+k[0].toUpperCase()+k.slice(1);}
function setAssess(m){aMode=m;['exec','tech','auditor'].forEach(k=>$(segId(k)).classList.toggle('on',k===m));$('aNote').textContent=aNotes[m];const pk=$('aPick');if(pk)pk.hidden=true;const s2=$('aStep2');if(s2)s2.hidden=false;buildAssess();scoreAssess();}
function buildAssess(){
  $('assessQs').innerHTML=assess[aMode].map((q,i)=>{const cur=aAns[aMode][i];const rec=recTopics[recMap[aMode][i]];const recHtml=rec?`<button class="reccall" aria-expanded="false" onclick="toggleRec(this)"><svg class="ic" viewBox="0 0 24 24"><path d="M4 5a2 2 0 012-2h10a2 2 0 012 2v14l-7-3-7 3z"/></svg>NCSC &amp; international guidance<svg class="ic chev" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></button><div class="recbody" hidden><p>${rec.t}${chkMini(rec,'t')}</p><div class="reclinks">${rec.l.map(x=>`<a class="srclink" href="${x[1]}" target="_blank" rel="noopener">${linkIcon}${x[0]} ↗</a>`).join('')}</div></div>`:'';return `<div class="aq"><div class="qt"><span class="qn">${i+1}</span><span>${String(q.q).replace(/^\d+\s*·\s*/,'')}</span></div><div class="aopts">${q.o.map((o,j)=>`<button class="aopt${cur&&cur.j===j?' on':''}" onclick="pickAns(${i},${j},${o[1]})">${o[0]}</button>`).join('')}</div><div class="qwrow"><span class="qwlab">weight · ${q.dim==='shelf'?'sets X':q.dim==='ag'?'drives Y':'maturity only'}</span><input id="qwIn_${i}" type="range" min="0" max="200" value="${Math.round(qw(i)*100)}" oninput="setQW(${i},this.value)" aria-label="Weight of this question"><output id="qwOut_${i}">${fmtW(qw(i))}</output><button class="qwi" onclick="toggleQwExp(${i})" aria-label="Why this default weight" title="Why this default?">ⓘ</button><button class="qwi" onclick="resetQW1(${i})" aria-label="Reset this weight to its default" title="Reset to default">↺</button></div><div class="qwexp" id="qwExp_${i}" hidden>Default ${fmtW(q.dw||1)} — ${q.wr||''}</div>${recHtml}</div>`;}).join('');
  $('aresetBtn').hidden=Object.keys(aAns[aMode]).length===0;
}
function pickAns(i,j,val){
  aAns[aMode][i]={j,val};saveAns();
  const q=$('assessQs').children[i];[...q.querySelectorAll('.aopt')].forEach((b,k)=>b.classList.toggle('on',k===j));
  $('aresetBtn').hidden=false;
  scoreAssess();
}
function resetAssess(){aAns[aMode]={};aW[aMode]={};saveAns();aX=null;aY=null;$('applyBtn').classList.remove('ready');buildAssess();$('assessResult').hidden=true;}
function scoreAssess(){
  const set=assess[aMode],ans=aAns[aMode],done=Object.keys(ans).length;
  const res=$('assessResult');
  if(!done){res.hidden=true;return;}
  res.hidden=false;
  let agSum=0,agN=0,matSum=0,matN=0,shelf=null,shelfW=1;
  set.forEach((q,i)=>{const a=ans[i];if(!a)return;const w=qw(i);if(!w)return;
    if(q.dim==='shelf'){shelf=a.val;shelfW=w;}
    else if(q.dim==='ag'){agSum+=a.val*w;agN+=w;}
    else{matSum+=a.val*w;matN+=w;}});
  const scoreVals=[];if(agN)scoreVals.push(agSum/agN);if(matN)scoreVals.push(matSum/matN);
  const mean=scoreVals.length?scoreVals.reduce((a,b)=>a+b,0)/scoreVals.length:0;
  const lvl=Math.min(5,Math.max(1,Math.round(mean||1)));
  $('lvlbar').innerHTML=[1,2,3,4,5].map(n=>`<i class="${n<=lvl?'on':''}"></i>`).join('');
  $('lvlName').textContent=levels[lvl].n;$('lvlDesc').textContent=levels[lvl].d;
  aY=agN?Math.min(15,Math.max(1,Math.round(15-(agSum/agN)*2.6))):null;
  aX=shelf!=null?Math.min(50,Math.max(1,Math.round(shelf*shelfW))):null;
  $('asugg').innerHTML=`<span class="chip">Suggested <b>Y \u2248 ${aY!=null?aY+'y':'\u2014'}</b> migration</span><span class="chip">Suggested <b>X \u2248 ${aX!=null?aX+'y':'\u2014'}</b> shelf-life</span>`;
  const b=$('applyBtn');b.disabled=(aX==null&&aY==null);
  const total=set.length,complete=done===total;
  b.textContent=(complete&&!b.disabled?'\u2713 ':'')+'Apply X & Y to the Mosca test';
  b.classList.toggle('ready',complete&&!b.disabled);
  $('aresetBtn').hidden=false;
  $('aprog').textContent=complete
    ?('All '+total+' answered — apply your results below.')
    :(done+' of '+total+' answered'+((aX==null||aY==null)?' \u2014 answer the data-risk question for X'+(agN?'':' and an agility question for Y'):' \u2014 finish for a full picture, or apply now'));
}
function copyMosca(btn){
  const X=+$('mX').value,Y=+$('mY').value,Z=model.scenarios[scen].year-nowYear();
  let t='Q-Day Observatory — Mosca test result\n'
    +'Scenario: '+model.scenarios[scen].label+' (Q-Day '+model.scenarios[scen].year+', Z ≈ '+Z+'y)\n'
    +'X (data shelf-life): '+X+'y · Y (migration time): '+Y+'y\n'
    +'Verdict: '+$('mVerdict').textContent+'\n'+$('mDetail').textContent;
  const lvl=$('lvlName').textContent;
  if(lvl&&!$('assessResult').hidden)t+='\n\nReadiness level: '+lvl+' — '+$('lvlDesc').textContent;
  if(aMode&&Object.keys(aAns[aMode]).length){
    t+='\n\nReadiness assessment — '+(personaLbl[aMode]||aMode)+' persona:';
    assess[aMode].forEach((q,i)=>{const a=aAns[aMode][i];t+='\nQ'+(i+1)+'. '+q.q+'\n    → '+(a?q.o[a.j][0]:'(not answered)');});
  }
  t+='\n\nSource: Q-Day Observatory · illustrative planning anchors, not forecasts · '+location.href;
  const done=()=>{const s=btn.querySelector('span');if(s){const o=s.textContent;s.textContent='Copied ✓';setTimeout(()=>{s.textContent=o;},1600);}};
  try{navigator.clipboard.writeText(t).then(done).catch(()=>{fallbackCopy(t);done();});}catch(e){fallbackCopy(t);done();}
}
function fallbackCopy(t){try{const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();}catch(e){}}
const personaLbl={exec:'Executive',tech:'Technical',auditor:'Auditor'};
function applyAssess(){
  if(aX!=null){$('mX').value=Math.min(50,Math.max(1,aX));}
  if(aY!=null){$('mY').value=Math.min(15,Math.max(1,aY));}
  const box=$('moscaBox');if(box.hidden){$('moscaToggle').setAttribute('aria-expanded','true');box.hidden=false;}
  mosca();
  const f=$('moscaForm'),ab=$('appliedBanner');
  if(ab){ab.innerHTML='&#10003; Applied from your '+(personaLbl[aMode]||'')+' assessment &#8212; X set to <b>'+$('mX').value+'y</b>, Y set to <b>'+$('mY').value+'y</b>. The verdict below now uses these values.';ab.hidden=false;}
  if(f){f.classList.remove('applied');void f.offsetWidth;f.classList.add('applied');f.scrollIntoView({behavior:'smooth',block:'start'});}
  try{$('mX').focus({preventScroll:true});}catch(e){}
}

function buildStack(){
  $('stack').innerHTML=model.components.map(c=>`<div class="comp" role="button" tabindex="0" aria-expanded="false" onclick="toggleCard(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleCard(this)}"><div class="ctop"><b>${c.name}</b><span class="pct">${c.pct}%</span></div><div class="met">${c.metric}</div><div class="track"><i style="width:${c.pct}%"></i></div><div class="more-btn">Tap for how it works, plain terms &amp; source<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg></div><div class="comp-more"><div class="lbl">Plain terms</div><div class="novice">${c.novice}</div><div class="lbl two">How it works <span class="badge ${c.conf}">${c.conf}</span></div><div class="detail">${c.detail}</div>${chk('model.json',`components[${model.components.indexOf(c)}].detail`)}<a class="srclink" href="${c.href}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${linkIcon}${c.srcLabel} ↗</a>${stackView(c.name)}</div></div>`).join('');
  const pcts=model.components.map(c=>c.pct),sum=pcts.reduce((a,b)=>a+b,0),score=Math.round(sum/pcts.length);
  $('score').textContent=score+'%';$('ring').style.setProperty('--p',score);
  $('scoreCalc').innerHTML='The simple, unweighted mean of the six readiness values below \u2014 ('+pcts.join(' + ')+') \u00f7 '+pcts.length+' \u2248 '+score+'%. It is a rough orientation aid, not a measurement: a low score on any single long-pole (logical qubits, physical scale, depth) gates the whole attack, so the true picture is closer to the weakest links than to the average.';
}
function buildNodes(){$('nodes').innerHTML=model.ncsc.map((n,i)=>`<div class="node"><div class="yr">${n.year}</div><div class="ttl">${n.title}</div><div class="days" data-i="${i}">${daysTo(n.date).toLocaleString('en-GB')} days left</div><div class="act">${n.info}${chkMini(n,'info')}</div><div class="novice">${n.novice}</div><a class="srclink" href="${n.href}" target="_blank" rel="noopener">${linkIcon}${n.srcLabel} ↗</a></div>`).join('');}
function buildRegs(){$('regs').innerHTML=model.regulations.map(r=>`<div class="regcard"><div class="rtop"><span class="flag">${r.region}</span><span class="rbody">${r.body}</span></div>${r.milestones.map(m=>`<div class="milestone"><b>${m[0]}</b><span>${m[1]}${chkMini(m)}</span></div>`).join('')}${r.href?`<a class="srclink" href="${r.href}" target="_blank" rel="noopener">${linkIcon}${r.srcLabel} ↗</a>`:`<div class="rsrc">${r.srcLabel}</div>`}</div>`).join('');}
// New evidence from the weekly run, newest first (signals.json), as log items with their source
const newSignals=f=>(window.signals&&signals.signals||[]).filter(f||(()=>true)).slice().sort((a,b)=>b.date.localeCompare(a.date));
const sigItem=s=>`<div class="logitem new"><time>${sigDate(s)}</time><span><em class="newtag">${escH(TX('newChangeTag'))}</em> <b class="ltt">${escH(s.title)}.</b><span class="ldet"> ${escH(s.summary||'')} <a class="srclink" href="${escH(s.source.url)}" target="_blank" rel="noopener">${escH(s.source.publisher||s.source.title)} ↗</a></span></span></div>`;
function buildPlanNew(){const b=$('planNew');if(!b)return;const since=TX('newSince'),list=newSignals(s=>s.kind==='deadline'&&s.date>=since);
  b.innerHTML=`<h4>${escH(fillTX('planNewHead',{d:fmt(since)}))}</h4>`+(list.length?`<p class="pn-sub">${escH(TX('planNewSub'))}</p>`+list.map(sigItem).join(''):`<p>${escH(TX('planNewNone'))}</p>`);}
function buildChangelog(){buildPlanNew();const fresh=newSignals(s=>['estimate','hardware','survey','attack'].includes(s.kind));
  $('changelog').innerHTML=fresh.map(s=>sigItem(s).replace('class="logitem new"','class="logitem new ai5"')).join('')+model.changelog.map(c=>`<div class="logitem"><time>${c.d}</time><span>${c.t} <a class="srclink" href="${c.u}" target="_blank" rel="noopener">${c.s} ↗</a></span></div>`).join('');}

/* ============================ THREATS ============================ */
function sevClass(c){return c>=9?'sevpill-crit':c>=7?'sevpill-high':'sevpill-med';}
function cardTog(el){const next=el.getAttribute('aria-expanded')==='true'?'false':'true';const top=el.offsetTop,par=el.parentElement;[...par.children].filter(k=>k.hasAttribute('aria-expanded')&&Math.abs(k.offsetTop-top)<2).forEach(k=>k.setAttribute('aria-expanded',next));}
function cardKey(e,el){if(e.key==='Enter'||e.key===' '){e.preventDefault();cardTog(el);}}
function buildCatFilter(){$('catFilter').innerHTML=Object.entries(catMeta).map(([k,m])=>`<button class="catchip" data-c="${k}" aria-pressed="true" title="Tap to show/hide" onclick="toggleCat('${k}')"><span class="dot" style="background:${m.color}"></span>${m.label}</button>`).join('')+Object.entries(akMeta).map(([k,m])=>`<button class="catchip${atkOff[k]?' off':''}" data-c="atk_${k}" aria-pressed="${!atkOff[k]}" title="Tap to show/hide" onclick="toggleCat('atk_${k}')"><span class="dot dia" style="background:${m.color}"></span>${m.label}</button>`).join('')
  +(volOk()?'':'<!-- volume layer: fewer than three years with a checked source -->')+`<button class="catchip${volOff?' off':''}"${volOk()?'':' hidden'} data-c="vol" aria-pressed="${!volOff}" title="Illustrative annual-volume layer" onclick="toggleCat('vol')"><span class="dot" style="background:#ff8a3d;width:5px;height:5px"></span>Attack volume (annual)</button>`;}
function toggleCat(k){let off;if(k==='vol'){volOff=!volOff;off=volOff;const b=document.querySelector('.catchip[data-c="vol"]');if(b){b.classList.toggle('off',off);b.setAttribute('aria-pressed',String(!off));}drawVulnCluster();return;}if(k.indexOf('atk_')===0){const kk=k.slice(4);atkOff[kk]=!atkOff[kk];off=atkOff[kk];buildAttacks();}else{catOff[k]=!catOff[k];off=catOff[k];buildVulns();}const b=document.querySelector('.catchip[data-c="'+k+'"]');if(b){b.classList.toggle('off',off);b.setAttribute('aria-pressed',String(!off));}drawVulnCluster();}
// The ransomware volume layer (5.7): two series, each one source counted the same way every year.
// fbi: ransomware complaints to the FBI (research task "ransom-fbi"; official, US only).
// leak: victims named on ransomware leak sites worldwide (task "ransom-leak", one tracker); until it has two years,
// the checked Unit 42 counts (ransom-volume.json). Every figure has a quote checked word for word on its page.
// A series is drawn when it has three or more years; the layer is offered when either is.
function volSeries(){const R=(window.research&&research.tasks)||{},it=id=>((R[id]||{}).items||[]).filter(x=>x.count>0&&x.year>=2010);
  const fbi={},leak={};it('ransom-fbi').forEach(x=>{if(!fbi[x.year])fbi[x.year]={n:+x.count,url:x.url,title:x.title};});
  const lr=it('ransom-leak');if(lr.length>=2)lr.forEach(x=>{if(!leak[x.year])leak[x.year]={n:+x.count,url:x.url,title:x.title};});
  else{Object.keys(ransomVolume).forEach(y=>{const v=ransomVolume[y];leak[y]={n:+(v&&v.value!=null?v.value:v),url:'',title:'Unit 42'};});
    it('ransom-volume').forEach(x=>{if(!leak[x.year])leak[x.year]={n:+x.count,url:x.url,title:x.title};});}
  const ok=o=>Object.keys(o).filter(y=>o[y].n>0).length>=3;return{fbi:ok(fbi)?fbi:{},leak:ok(leak)?leak:{}};}
function ransomVol(){const v=volSeries(),out={};Object.keys(v.leak).forEach(y=>out[y]=v.leak[y].n);Object.keys(v.fbi).forEach(y=>{if(out[y]==null)out[y]=v.fbi[y].n;});return out;}
const volOk=()=>{const v=volSeries();return Object.keys(v.fbi).length>0||Object.keys(v.leak).length>0;};
function drawVulnCluster(){
  const svg=$('chartVuln');if(!svg)return;svg.innerHTML='';srcRow('chartVuln',Object.keys(ransomVolume).map(y=>claimOf(ransomVolume,y)));
  const phone=(typeof innerWidth==='number')&&innerWidth<700,W=540,H=phone?600:340,L=42,R=18,T=18,B=52;svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const FS=phone?17:9,LF=phone?15:6.8;   // phones: a taller drawing and larger words, so it can be read
  const _minY=Math.min.apply(null,vulns.map(v=>v.year).concat(attacks.map(a=>a.year)));
  const _maxY=Math.max.apply(null,vulns.map(v=>v.year).concat(attacks.map(a=>a.year)));
  const x0=thF.from?Math.max(_minY-1,thF.from-1):_minY-1,x1=Math.max(_maxY,Math.floor(NOW_Y))+1,y0=3,y1=10.6;
  const wide=(typeof innerWidth==='number')&&innerWidth>=1200;_wideT=wide;
  const ink=cssvar('--ink')||'#e8f1ef';
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R),py=v=>T+(y1-v)/(y1-y0)*(H-T-B);
  const cF=cssvar('--faint'),bg=cssvar('--bg'),alert=cssvar('--alert');
  for(let v=4;v<=10;v++){const y=py(v);svg.appendChild(el('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'rgba(160,200,195,.08)','stroke-width':1}));svg.appendChild(el('text',{x:L-6,y:y+FS*.4,'text-anchor':'end',fill:cF,'font-family':'monospace','font-size':FS},v));}
  yearTicks(x0,x1-.5,phone?4:2).forEach(t=>svg.appendChild(el('text',{x:px(t),y:H-B+18+(phone?8:0),'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':FS},t)));
  svg.appendChild(el('text',{x:L-34,y:T-5,fill:cF,'font-family':'monospace','font-size':FS},'severity'));
  svg.dataset.x1=x1;svg.dataset.x0=x0;todayLine(svg,px,T+8,H-B,W,cssvar('--defence-2'));
  // vulnerabilities: circles sized by CVSS
  const byYear={};vulns.filter(v=>!catOff[v.cat]&&thOk(v)).forEach(v=>{(byYear[v.year]=byYear[v.year]||[]).push(v);});
  vulns.forEach(v=>{
    if(catOff[v.cat]||!thOk(v))return;   // records from NVD and CISA are ordinary points, ringed while new
    const grp=byYear[v.year],idx=grp.indexOf(v),n=grp.length,jx=(n>1?(idx-(n-1)/2)*8:0);
    const cx=px(v.year)+jx,cy=py(v.cvss),col=catMeta[v.cat].color,r=Math.max(3,3+(v.cvss-5)*0.9)*(phone?1.5:1);
    svg.appendChild(el('circle',{cx,cy,r:r+4,fill:col,opacity:.13}));
    if(v.isNew)svg.appendChild(el('circle',{cx,cy,r:r+5,fill:'none',stroke:ink,'stroke-width':1.6,'stroke-dasharray':'3 2',class:'newring',style:'pointer-events:none'}));
    const c=el('circle',{cx,cy,r,fill:col,stroke:bg,'stroke-width':1.5,class:'pt'+(v.isRec?' rec':''),style:'cursor:pointer;pointer-events:all'});
    let tip='<b>'+v.name+'</b><br>'+v.cve+' \u00b7 '+v.year+'<br>CVSS '+v.cvss+(v.cvssNote?'*':'')+' \u00b7 '+catMeta[v.cat].label;
    if(wide)tip+='<br><span style="opacity:.85">'+v.affects+'</span><br><span style="opacity:.6">'+escH(TX('thTapAgain'))+'</span>';
    c.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});c.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});c.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hideTip();});tapOpen(c,e=>showTip(svg,e,tip),e=>{hideTip();focusThreatCard('v',v.cve);});
    kbd(c,v.name+', '+v.cve+', CVSS '+v.cvss,e=>showTip(svg,e,tip));c.addEventListener('blur',hideTip);
    svg.appendChild(c);
    const nm=String(v.name).replace(/<[^>]+>/g,''),pr=(v.isRec?(/^CVE-/.test(nm)?-20:0):10)+v.cvss,mx=phone?12:15;
    if((wide||(phone&&!v.isRec))&&!/^CVE-/.test(nm))svg.appendChild(el('text',{x:cx,y:cy-r-4,fill:ink,'font-family':'monospace','font-size':LF,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none','data-p':pr,'data-cx':cx,'data-cy':cy,'data-r':r},nm.length>mx?nm.slice(0,mx-1)+'\u2026':nm));
  });
  // attacks: diamonds sized by impact
  {const vn=$('volNote');if(vn)vn.hidden=!volShown();}
  if(volShown()){
    const rr=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);},V=volSeries(),yrs=[...new Set([...Object.keys(V.fbi),...Object.keys(V.leak)])].filter(y=>+y>=x0&&+y<=x1);
    const fmtK=c=>c>=1000?(c/1000).toFixed(1).replace(/\.0$/,'')+'k':''+c,solid=cssvar('--solid')||'#0d1417';
    yrs.forEach(yr=>{const xc=px(+yr),f=V.fbi[yr],l=V.leak[yr];
      // faint: leak-site victims (behind, wider); solid: FBI complaints (in front)
      [[l,22,.3,1.25,'#ffb27a',3],[f,11,.8,1.45,'#ff6a2d',7]].forEach(([d,w,op,r,col,seed])=>{if(!d)return;const n=Math.round(d.n/VOL_PER_DOT);
        for(let i=0;i<n;i++){const dx=(rr(+yr*97+i*seed)-0.5)*w,dy=T+6+rr(+yr*13+i*7+seed)*(H-T-B-30);
          svg.appendChild(el('circle',{cx:xc+dx,cy:dy,r:r*(phone?1.5:1),fill:col,opacity:op,class:'vdot'+(d===f?' vs':' vf'),style:'pointer-events:none'}));}});
      // at the foot of the column: the worldwide count (faint) over the FBI count (solid); a tap or hover gives both
      const fs=phone?12:6.6,yb=H-B-4,lines=[l?[fmtK(l.n),'#ffb27a',.85]:null,f?[fmtK(f.n),'#ff6a2d',1]:null].filter(Boolean);
      const tip=`<b>${escH(yr)}</b>`+(f?`<br>${escH(fillTX('volFbi',{n:f.n.toLocaleString('en-GB')}))}`:'')+(l?`<br>${escH(fillTX('volLeak',{n:l.n.toLocaleString('en-GB'),src:l.title||''}))}`:'')+`<br><small>${escH(TX('volFloor'))}</small>`;
      const bw=fs*2.9,bh=lines.length*(fs+2)+4,hit=el('rect',{x:xc-bw/2,y:yb-bh+2,width:bw,height:bh,rx:3,fill:solid,opacity:.82,class:'vpill',style:'cursor:pointer'});
      hit.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});hit.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hideTip();});
      tapOpen(hit,e=>showTip(svg,e,tip));kbd(hit,`${yr}: ${f?fillTX('volFbi',{n:f.n}):''} ${l?fillTX('volLeak',{n:l.n,src:l.title||''}):''}`,e=>showTip(svg,e,tip));svg.appendChild(hit);
      lines.forEach(([t,c,o],i)=>svg.appendChild(el('text',{x:xc,y:yb-(lines.length-1-i)*(fs+2),fill:c,opacity:o,'font-family':'monospace','font-size':fs,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},t)));
    });
  }
  {
    const byYa={};attacks.filter(a=>!atkOff[a.akind]&&thOk(a)).forEach(a=>{(byYa[a.year]=byYa[a.year]||[]).push(a);});
    attacks.forEach(a=>{
      if(atkOff[a.akind]||!thOk(a))return;
      const grp=byYa[a.year],idx=grp.indexOf(a),n=grp.length,jx=(n>1?(idx-(n-1)/2)*10:0)+6;
      const cx=px(a.year)+jx,cy=py(a.impactScore),s=Math.max(4,4+(a.impactScore-6)*1.3)*(phone?1.5:1);
      const dia=(S)=>`${cx} ${cy-S} ${cx+S} ${cy} ${cx} ${cy+S} ${cx-S} ${cy}`;
      const akc=akMeta[a.akind].color;svg.appendChild(el('polygon',{points:dia(s+4),fill:akc,opacity:.14}));if(a.isNew)svg.appendChild(el('polygon',{points:dia(s+6),fill:'none',stroke:ink,'stroke-width':1.6,'stroke-dasharray':'3 2',class:'newring',style:'pointer-events:none'}));
      const d=el('polygon',{points:dia(s),fill:akc,stroke:bg,'stroke-width':1.5,class:'pt',style:'cursor:pointer;pointer-events:all'});
      let tip='<b>'+a.name+'</b><br>'+a.year+' \u00b7 '+(a.rep?a.brand:a.attribution)+'<br>'+escH(fillTX(a.rep?'atkImpactAi':'atkImpactEd',{n:a.impactScore.toFixed(1)}));
      if(wide)tip+='<br><span style="opacity:.85">'+a.brand+'</span><br><span style="opacity:.6">'+escH(TX('thTapAgain'))+'</span>';
      d.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});d.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});d.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hideTip();});tapOpen(d,e=>showTip(svg,e,tip),e=>{hideTip();focusThreatCard('a',a.name);});
      kbd(d,a.name+', '+a.year+', impact '+a.impactScore.toFixed(1),e=>showTip(svg,e,tip));d.addEventListener('blur',hideTip);
      svg.appendChild(d);
      if(wide)svg.appendChild(el('text',{x:cx,y:(idx%2?cy+s+11:cy-s-6),fill:akc,'font-family':'monospace','font-size':LF,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none','data-p':a.impactScore+(a.rep?0:10.5),'data-cx':cx,'data-cy':cy,'data-r':s},a.name.length>15?a.name.slice(0,14)+'\u2026':a.name));
    });
  }
}
// The flaws and attacks are a compact list (5.6): a row opens the side panel, as a point on the chart does.
// Sorted newest first, or by score or name; the list's heading counts what the filters leave.
let thSort='year';
function thSorted(a,t){const sc=x=>t==='v'?+x.cvss||0:+x.impactScore||0,nm=x=>String(x.name).replace(/<[^>]+>/g,'').toLowerCase();
  return a.slice().sort(thSort==='name'?(p,q)=>nm(p).localeCompare(nm(q)):thSort==='score'?(p,q)=>sc(q)-sc(p)||q.year-p.year:(p,q)=>String(q.date||q.year).localeCompare(String(p.date||p.year))||sc(q)-sc(p));}
function thRow(el){const t=el.dataset.t,x=(t==='v'?vulns:attacks)[+el.dataset.i];if(!x)return;focusThreatCard(t,t==='v'?x.cve:x.name);}
function thRowKey(e,el){if(e.key==='Enter'||e.key===' '){e.preventDefault();thRow(el);}}
function thListCount(){const b=$('thListLbl');if(!b)return;const n=$('vulnList').children.length+$('attackList').children.length;b.textContent=fillTX('thListSum',{n});}
function setThSort(k){thSort=k;document.querySelectorAll('#thSort button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s===k)));buildVulns();buildAttacks();}
function buildVulns(){
  $('vulnList').innerHTML=thSorted(vulns.filter(v=>!catOff[v.cat]&&thOk(v)),'v').map(v=>{const col=catMeta[v.cat].color;return `<div class="vuln${v.isRec?' ai5':''}" role="button" tabindex="0" aria-expanded="false" data-k="${v.cve}" data-t="v" data-i="${vulns.indexOf(v)}" style="border-left-color:${col}" onclick="thRow(this)" onkeydown="thRowKey(event,this)"><div class="vtop"><span class="vname">${v.name}${v.isRec?` <span class="vnew${v.isNew?'':' old'}">${escH(TX(v.isNew?(v.kev?'vulnNewKev':'vulnNew'):(v.kev?'vulnRecKev':'vulnRec')))}</span>`:''}</span><span class="sev ${sevClass(v.cvss)}">${v.cvss}</span></div><div class="cve">${v.cve} · ${v.year}</div><div class="cat" style="color:${col}">${catMeta[v.cat].label}</div><div class="more-btn">Tap for detail &amp; source<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg></div><div class="vmore"><div class="vaff">Affects: ${v.affects}</div>${v.isRec?'':chk('vulns.json',`[${vulns.indexOf(v)}].affects`)}<div class="vdesc2">${v.desc}</div>${v.isNew?chkOf(v,'desc'):chk('vulns.json',`[${vulns.indexOf(v)}].desc`)}${v.fix?`<div class="vfix"><span class="fixlbl">✓ Fix / mitigation</span>${v.fix}</div>`:''}<a class="srclink" href="${v.url}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${linkIcon}${v.src} ↗</a>${v.cvssNote?`<div class="vhint">${v.cvssNote}</div>`:''}<button class="backg" onclick="backToGraph(event)">↑ Back to graph</button></div></div>`;}).join('');thListCount();
}
function atkRepCard(a){return `<div class="atk ai5" role="button" tabindex="0" aria-expanded="false" data-k="${a.name}" data-t="a" data-i="${attacks.indexOf(a)}" onclick="thRow(this)" onkeydown="thRowKey(event,this)"><div class="atop"><span class="aname">${a.name}${a.isNew?` <span class="vnew">${escH(TX('atkNew'))}</span>`:''}</span><span class="ayear">${a.year}</span></div><span class="atype">${a.type}</span><div class="arow"><b>${escH(TX('atkSourceLbl'))}</b> ${a.brand}</div><div class="arow"><b>${escH(TX('atkImpactLbl'))}</b> ${escH(fillTX('atkImpactAi',{n:a.impactScore}))}</div>`+
  `<div class="more-btn">${escH(TX('atkMore'))}<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg></div><div class="amore"><div class="arow">${a.method}</div><blockquote class="aquote">“${a.quote}”</blockquote>${a.impact?`<div class="arow"><b>${escH(TX('atkMeansLbl'))}</b> ${a.impact}</div>`:''}<p class="cnote">${a.impLabel}</p><a class="srclink" href="${a.url}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${linkIcon}${a.src} ↗</a><button class="backg" onclick="backToGraph(event)">↑ Back to graph</button></div></div>`;}
function buildAttacks(){
  $('attackList').innerHTML=thSorted(attacks.filter(a=>!atkOff[a.akind]&&thOk(a)),'a').map(a=>a.rep?atkRepCard(a):`<div class="atk" role="button" tabindex="0" aria-expanded="false" data-k="${a.name}" data-t="a" data-i="${attacks.indexOf(a)}" onclick="thRow(this)" onkeydown="thRowKey(event,this)"><div class="atop"><span class="aname">${a.name}</span><span class="ayear">${a.year}</span></div><span class="atype">${a.type}</span><div class="arow"><b>Target:</b> ${a.brand}</div><div class="arow"><b>Attribution:</b> ${a.attribution}</div><div class="more-btn">Tap for method, impact &amp; source<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg></div><div class="amore"><div class="arow"><b>Method:</b> ${a.method}</div>${chk('attacks.json',`[${attacks.indexOf(a)}].method`)}<div class="arow"><b>Impact:</b> ${a.impact}</div>${chk('attacks.json',`[${attacks.indexOf(a)}].impact`)}<div class="arow prevent"><b>✓ Prevented by:</b> ${a.prevented}</div><a class="srclink" href="${a.url}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${linkIcon}${a.src} ↗</a><button class="backg" onclick="backToGraph(event)">↑ Back to graph</button></div></div>`).join('');thListCount();
}
function drawSizes(){
  const svg=$('chartSizes');if(!svg)return;svg.innerHTML='';srcRow('chartSizes',sizes.map(d=>claimOf(d,'bytes')));
  const W=540,L=8,R=14,T=8,B=30,rowH=42,vpad=70,log=Math.log10;
  const data=sizes.slice().sort((a,b)=>a.bytes-b.bytes),H=T+B+data.length*rowH;
  svg.setAttribute('viewBox','0 0 '+W+' '+H);
  const bmin=40,bmax=20000,plotW=W-L-R-vpad,px=b=>L+(log(b)-log(bmin))/(log(bmax)-log(bmin))*plotW;
  const cF=cssvar('--faint'),cD=cssvar('--defence'),cT=cssvar('--threat'),cInk=cssvar('--ink');
  [100,1000,10000].forEach(g=>{const x=px(g);svg.appendChild(el('line',{x1:x,y1:T,x2:x,y2:H-B,stroke:'rgba(160,200,195,.08)','stroke-width':1}));svg.appendChild(el('text',{x,y:H-B+16,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':9},g>=1000?(g/1000)+'KB':g+'B'));});
  data.forEach((d,i)=>{
    const top=T+i*rowH,yLab=top+13,yBar=top+27,col=d.pqc?cT:cD,bw=Math.max(2,px(d.bytes)-L);
    const g=el('g',{style:'cursor:pointer'});
    g.appendChild(el('rect',{x:0,y:top+1,width:W,height:rowH-2,fill:'transparent',style:'pointer-events:all'}));
    g.appendChild(el('text',{x:L,y:yLab,fill:cInk,'font-family':'monospace','font-size':10,'font-weight':600},d.name+'  ·  '+d.std));
    g.appendChild(el('rect',{x:L,y:yBar-7,width:bw,height:14,rx:3,fill:col,opacity:d.pqc?.92:.85}));
    g.appendChild(el('text',{x:L+bw+6,y:yBar+3.5,fill:col,'font-family':'monospace','font-size':9.5,'font-weight':700},(d.approx?'~':'')+d.bytes.toLocaleString('en-GB')+' B'));
    tapOpen(g,e=>showSizeInfo(d.name,e));
    kbd(g,d.name+' — open detail',e=>showSizeInfo(d.name,e));
    svg.appendChild(g);
  });
}
function showSizeInfo(name,e){
  const d=sizes.find(s=>s.name===name);if(!d)return;const box=$('sizeInfo');
  box.innerHTML=`<button class="cox" onclick="closeCallout('sizeInfo')" aria-label="Close">×</button><div class="siname">${d.name} <span class="sistd ${d.pqc?'pq':'cl'}">${d.std}</span> <span class="sibytes">${(d.approx?'~':'')+d.bytes.toLocaleString('en-GB')} bytes</span></div><div class="silbl">What it is</div><div class="sitext">${d.what}</div><div class="silbl">In plain terms</div><div class="sitext">${d.lay}</div>${chkOf(d,'bytes')}<a class="srclink" href="${d.url}" target="_blank" rel="noopener" style="margin-top:10px">${linkIcon}NIST PQC (FIPS 203/204/205) ↗</a>`;
  box.hidden=false;_coAt=Date.now();placeCallout(box,e);
}
// New vulnerabilities found by the weekly check (data/vulns-new.json, from NVD and CISA KEV; their words are the
// official records', so they are escaped here). Only scored ones go on the chart.
// Threats chart filters (5.4): only what is new this month, and from a year onwards; the strip and cards follow
// 5.8.0: two stories. "crypto" = cryptography failed or was bypassed; "hard" = other flaws and ransomware, which show why
// migration is slow (data: "story":"hard" in vulns.json and attacks.json; anything else is crypto)
let thF={newOnly:false,from:0,story:'both'};const thStoryOf=x=>x.story==='hard'?'hard':'crypto';
const thOk=x=>(!thF.newOnly||!!x.isNew)&&(!thF.from||x.year>=thF.from)&&(thF.story==='both'||thStoryOf(x)===thF.story);
const volShown=()=>!volOff&&volOk()&&thF.story!=='crypto';
function setThStory(s){thF.story=s;if(s!=='crypto'&&atkOff.ransom)toggleCat('atk_ransom');
  document.querySelectorAll('#thStory button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s===s)));
  const w=$('thWhy');if(w)w.textContent=TX('thWhy_'+s);drawVulnCluster();buildVulns();buildAttacks();if(typeof drawThYear==='function')drawThYear();}
// Real attacks found by the weekly run (signals with an attack: a primary source, impact rated by AI) join the diamonds
function mergeNewAttacks(){const sg=window.signals&&signals.signals;if(!sg||!window.attacks)return;const from=new Date(Date.now()-30*864e5).toISOString().slice(0,10);
  sg.filter(g=>g.attack&&g.source&&!attacks.some(a=>a.sig===g.id)).forEach(g=>attacks.push({sig:g.id,rep:true,akind:g.threat==='hndl'?'hndl':'crypto',name:escH(g.title),year:+String(g.date).slice(0,4),date:g.date,
    impactScore:+g.attack.impact,impLabel:escH(g.attack.label||''),type:escH(TX('atkReported')),brand:escH(g.source.publisher||''),attribution:escH(TX('atkSeeSource')),method:escH(g.summary||''),impact:escH(g.meaning||''),
    quote:escH(g.source.quote||''),url:safeUrl(g.source.url),src:escH(g.source.title||g.source.publisher||''),isNew:String(g.date)>=from}));}
function mergeNewVulns(){const n=window.vulnsNew&&vulnsNew.items;if(!n||!window.vulns)return;
  const from=new Date(Date.now()-(vulnsNew.showDays||30)*864e5).toISOString().slice(0,10);
  n.filter(v=>v.cvss!=null&&catMeta[v.cat]&&!vulns.some(x=>x.cve===v.cve)).forEach(v=>{const o={...v,isRec:true,isNew:(v.found||v.date)>=from,name:escH(v.name),affects:escH(v.affects),desc:escH(v.desc),fix:escH(v.fix||''),src:escH(v.src),url:safeUrl(v.url),cve:escH(v.cve)};
    if(v._c)Object.defineProperty(o,'_c',{value:v._c});vulns.push(o);});}
function buildVendFilter(){$('vendFilter').innerHTML=Object.entries(vendSectors).map(([k,m])=>`<button class="catchip" data-c="v_${k}" aria-pressed="true" title="Tap to show/hide" onclick="toggleVend('${k}')"><span class="dot" style="background:${m.color}"></span>${m.label}</button>`).join('');}
function toggleVend(k){vendOff[k]=!vendOff[k];const b=document.querySelector('.catchip[data-c="v_'+k+'"]');if(b){b.classList.toggle('off',vendOff[k]);b.setAttribute('aria-pressed',String(!vendOff[k]));}drawVendors();const vi=$('vendInfo');if(vi)vi.hidden=true;}
function drawVendors(){
  const svg=$('chartVendors');if(!svg)return;svg.innerHTML='';
  const W=540,H=400,L=44,R=14,T=18,B=44;
  const light=document.documentElement.dataset.theme==='light';
  const ink=light?'#1c2b28':'#e8f1ef',mut=light?'#5c6f6b':'#8fa3a0',line=light?'rgba(20,50,48,.14)':'rgba(232,241,239,.10)',bg=cssvar('--bg');
  const y=s=>T+(100-s)/100*(H-T-B);
  const tiers=[[75,'Leading'],[50,'Advancing'],[30,'Emerging'],[0,'Lagging']];
  tiers.forEach(([v,l],i)=>{
    const top=y(i===0?100:tiers[i-1][0]),bot=y(v);
    svg.appendChild(el('rect',{x:L,y:top,width:W-L-R,height:bot-top,fill:i===0?'rgba(70,212,196,.05)':i===3?'rgba(255,90,95,.05)':'transparent',style:'pointer-events:none'}));
    svg.appendChild(el('line',{x1:L,y1:bot,x2:W-R,y2:bot,stroke:line,'stroke-width':1,'stroke-dasharray':i<3?'4 4':'none',style:'pointer-events:none'}));
    const my=(top+bot)/2;
    svg.appendChild(el('text',{x:29,y:my,fill:mut,'font-family':'monospace','font-size':6.8,'text-anchor':'middle',transform:'rotate(-90 29 '+my+')',style:'pointer-events:none;letter-spacing:.14em'},l.toUpperCase()));
  });
  for(let s=0;s<=100;s+=25){svg.appendChild(el('text',{x:L-6,y:y(s)+3,fill:mut,'font-family':'monospace','font-size':8,'text-anchor':'end'},s));}
  const secAvg=k=>{const vs=vendors.filter(v=>v.sec===k);return vs.length?vs.reduce((a,v)=>a+v.score,0)/vs.length:0;};
  const secs=Object.keys(vendSectors).filter(k=>!vendOff[k]).sort((a,b)=>secAvg(a)-secAvg(b));
  const colW=(W-L-R)/Math.max(1,secs.length);
  secs.forEach((k,i)=>{
    const cx=L+colW*i+colW/2;
    const lb=vendSectors[k].label.toUpperCase();let l1=lb,l2='';
    if(lb.indexOf(' & ')>=0){const p=lb.split(' & ');l1=p[0];l2='& '+p.slice(1).join(' & ');}
    else if(lb.indexOf(' ')>=0){const sp=lb.split(' ');const mid=Math.ceil(sp.length/2);l1=sp.slice(0,mid).join(' ');l2=sp.slice(mid).join(' ');}
    svg.appendChild(el('text',{x:cx,y:H-B+14,fill:vendSectors[k].color,'font-family':'monospace','font-size':6.6,'text-anchor':'middle',style:'pointer-events:none;letter-spacing:.04em'},l1));
    if(l2)svg.appendChild(el('text',{x:cx,y:H-B+23,fill:vendSectors[k].color,'font-family':'monospace','font-size':6.6,'text-anchor':'middle',style:'pointer-events:none;letter-spacing:.04em'},l2));
    if(i>0)svg.appendChild(el('line',{x1:L+colW*i,y1:T,x2:L+colW*i,y2:H-B,stroke:line,'stroke-width':.6,style:'pointer-events:none'}));
    const vs=vendors.filter(v=>v.sec===k).sort((a,b)=>b.score-a.score);
    vs.forEach((v,j)=>{
      const px=cx+((j%2===0?-1:1)*Math.min(colW/4, 8+6*Math.floor(j/2)))*(vs.length>1?1:0);
      const py=y(v.score);
      const r=5+v.s[0]*0.32;
      const col=vendSectors[k].color;
      if(v.s[3]>=10){const ring=el('circle',{cx:px,cy:py,r:r+3.4,fill:'none',stroke:col,'stroke-width':1,'stroke-dasharray':'2 3',opacity:.8,style:'pointer-events:none'});svg.appendChild(ring);}
      const halo=el('circle',{cx:px,cy:py,r:Math.max(15,r+6),fill:'transparent',style:'cursor:pointer;pointer-events:all'});
      const node=el('circle',{cx:px,cy:py,r,fill:col,stroke:bg,'stroke-width':1.6,class:'vnode',style:'cursor:pointer;pointer-events:all'});
      const tip='<b>'+v.n+'</b><br>Score '+v.score+' \u00b7 '+v.tier+'<br><span style="opacity:.7">tap for full analysis</span>';
      [halo,node].forEach(t=>{
        t.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});
        t.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});
        t.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hideTip();});
        tapOpen(t,e=>{hideTip();showVendInfo(v.n);});
      });
      kbd(node,v.n+', score '+v.score+', '+v.tier+' \u2014 open analysis',e=>{hideTip();showVendInfo(v.n);});
      svg.appendChild(halo);svg.appendChild(node);
      svg.appendChild(el('text',{x:px,y:py-r-5,fill:ink,'font-family':'monospace','font-size':7.5,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},v.n.length>14?v.n.split(' ')[0]:v.n));
    });
  });
  svg.appendChild(el('text',{x:11,y:(T+H-B)/2,fill:mut,'font-family':'monospace','font-size':7.5,'text-anchor':'middle',transform:'rotate(-90 11 '+((T+H-B)/2)+')',style:'pointer-events:none;letter-spacing:.14em'},'CAPABILITY SCORE'));
}
// How old a vendor's score is: re-scored by two AIs (scripts/rescore.mjs) or from the original July 2026 review
function vendAge(v){const d=v.scored||TX('scoredOrig');const parts=(v.scoreSplit||[]).map(i=>sublabels[i]).filter(Boolean).map(x=>String(x).replace(/ \/\d+$/,''));
  return `<div class="vscored">${escH(fillTX('scoredAt',{d:fmtYM(d)}))} · ${escH(TX(v.scored?'scoredAi':'scoredOld'))}${parts.length?' · '+escH(fillTX('scoreSplitNote',{p:parts.join(', ')})):''}</div>`;}
function showVendInfo(name){
  const v=vendors.find(x=>x.n===name);if(!v)return;const box=$('vendInfo');if(!box)return;
  const col=vendSectors[v.sec].color;
  const bars=v.s.map((sc,i)=>`<div class="vsrow"><span class="vslbl">${sublabels[i]}</span><span class="vsbar"><i style="width:${Math.round(sc/submax[i]*100)}%;background:${col}"></i></span><span class="vsval">${sc}</span></div>`).join('');
  const vOrig=`<div class="silbl">Products in scope</div><div class="sitext">${v.prod}</div>${chk('vendors.json',`[${vendors.indexOf(v)}].prod`)}
  <div class="silbl">Cryptographic situation</div><div class="sitext">${v.crypto}</div>${chk('vendors.json',`[${vendors.indexOf(v)}].crypto`)}`;
  const evd=v.ev.map(e=>`<a class="srclink" href="${e[1]}" target="_blank" rel="noopener">${linkIcon}${e[0]} \u2197</a>`).join('');
  box.innerHTML=`<button class="cox" onclick="closeCallout('vendInfo')" aria-label="Close">\u00d7</button>
  <div class="vailbl">${escH(TX('vAiLbl'))} ${replyLink(v.n)}</div>
  <div class="siname">${v.n} <span class="sistd" style="border-color:${col};color:${col}">${vendSectors[v.sec].label}</span> <span class="sibytes">${v.score}/100 \u00b7 ${v.tier}</span></div>
  <div class="vsub">${bars}</div>${vendAge(v)}
  <div class="silbl">Rationale (AI analysis \u2014 unverified)</div><div class="sitext">${v.why}</div>
  ${readyBlock('vendor',v.n,vOrig)||vOrig}
  <div class="silbl">Evidence \u00b7 confidence: ${v.conf}</div><div class="vevd">${evd}</div>
  ${verdictBlock('vendor',v.n)}
  <div class="vfoot">${TX('vendorFoot')}</div>`;
  box.hidden=false;try{box.scrollIntoView({behavior:'smooth',block:'nearest'});}catch(e){}
}
function vendorCSV(){
  const esc=s=>'"'+String(s).replace(/"/g,'""')+'"';
  const head=['Vendor','Sector','Score','Tier','Confidence','PQC adoption /30','Guidance /20','Hygiene /20','Research /15','Ecosystem /15','Rationale','Products','Crypto situation','Evidence URLs'];
  const rows=vendors.map(v=>[v.n,vendSectors[v.sec].label,v.score,v.tier,v.conf,v.s[0],v.s[1],v.s[2],v.s[3],v.s[4],v.why,v.prod,v.crypto,v.ev.map(e=>e[1]).join(' ')].map(esc).join(','));
  const csv='\uFEFF'+head.map(esc).join(',')+'\n'+rows.join('\n')+TX('csvCaveat');
  try{const b=new Blob([csv],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='qday-vendor-crypto-analysis.csv';document.body.appendChild(a);a.click();a.remove();}catch(e){}
}
// 5.7: one Plan chart, "Deadlines vs Q-Day, by country": the race's rows, chips, today line and past/finish marks,
// with the old timeline's migration bars, hover tips, tap-for-detail, sources and key. Drawn at the real width, so
// text stays readable on every screen; on wide screens the milestone names are written under their marks.
function drawGantt(){
  const svg=$('chartGantt');if(!svg)return;svg.innerHTML='';srcRow('chartGantt',gantt.flatMap(g=>g.marks).map(m=>claimOf(m)));
  const W=Math.max(300,Math.floor(svg.parentNode&&svg.parentNode.clientWidth||540)),narrow=W<520,wide=W>=820;
  const L=narrow?50:132,R=40,T=30,B=26,rowH=narrow?36:wide?52:40;
  const x0=Math.min(Math.floor(NOW_Y),...gantt.map(g=>g.start),...gantt.flatMap(g=>g.marks.map(m=>m.y)))-.3,x1=Math.max(Math.ceil(QWIN.hi),...gantt.map(g=>g.end))+.6;svg.dataset.x1=x1;
  const H=T+B+gantt.length*rowH;svg.setAttribute('viewBox','0 0 '+W+' '+H);
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R);
  const cF=cssvar('--faint'),cM=cssvar('--muted'),cD=cssvar('--defence'),cD2=cssvar('--defence-2'),cT=cssvar('--threat'),cT2=cssvar('--threat-2'),cInk=cssvar('--ink'),bg=cssvar('--bg');
  // Q-Day window band: earliest to latest on the live clock, with the most likely date
  svg.appendChild(el('rect',{x:px(QWIN.lo),y:T-6,width:px(QWIN.hi)-px(QWIN.lo),height:H-T-B+6,rx:6,fill:'rgba(255,158,61,.11)',stroke:'rgba(255,158,61,.32)','stroke-width':1,style:'pointer-events:none'}));
  const ql=px(QWIN.likely);svg.appendChild(el('line',{x1:ql,x2:ql,y1:T-6,y2:H-B,stroke:cT,'stroke-width':1.6,opacity:.8,style:'pointer-events:none'}));
  svg.appendChild(el('text',{x:ql,y:T-12,'text-anchor':'middle',fill:cT2,'font-family':'monospace','font-size':10.5,'font-weight':700},'Q-Day'));
  todayLine(svg,px,T-6,H-B,W,cD2);
  yearTicks(Math.ceil(x0),Math.floor(x1),narrow?4:2).forEach(t=>svg.appendChild(el('text',{x:px(t),y:H-8,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':10},t)));
  gantt.forEach((g,i)=>{
    const y=T+i*rowH+(wide?rowH/2-7:rowH/2),sel=g.region===_raceSel,all=_raceSel==='all',grp=el('g',{class:'rrow','data-r':g.region});
    const bgr=el('rect',{x:2,y:T+i*rowH+2,width:W-4,height:rowH-4,rx:8,fill:sel?'rgba(70,212,196,.07)':'transparent',stroke:sel?'rgba(70,212,196,.5)':'none',style:'cursor:pointer'});
    bgr.addEventListener('click',()=>raceSel(g.region));grp.appendChild(bgr);
    grp.appendChild(el('text',{x:8,y:y+4,fill:sel?cInk:cM,'font-family':'monospace','font-size':12,'font-weight':700,style:'pointer-events:none'},g.region));
    if(!narrow)grp.appendChild(el('text',{x:46,y:y+4,fill:cM,'font-size':11,style:'pointer-events:none'},(g.short||g.body).length>14?(g.short||g.body).slice(0,13)+'…':(g.short||g.body)));
    if(g.auto)grp.appendChild(el('text',{x:narrow?8:46,y:y+16,fill:cD2,'font-family':'monospace','font-size':8.5,style:'pointer-events:none'},TX('ganttAi')));
    // the migration window: faint before today, solid from today to the finish
    const op=sel||all?1:.55,now=Math.max(NOW_Y,g.start);
    grp.appendChild(el('rect',{x:px(g.start),y:y-4,width:Math.max(3,px(g.end)-px(g.start)),height:8,rx:4,fill:cD,opacity:.25*op,style:'pointer-events:none'}));
    if(g.end>now)grp.appendChild(el('rect',{x:px(now),y:y-5,width:px(g.end)-px(now),height:10,rx:5,fill:cD,opacity:.85*op,style:'pointer-events:none'}));
    let lastLab=-1e9;
    g.marks.forEach(m=>{
      const cx=px(m.y),past=m.y+1<=NOW_Y,fin=m.y===g.end;
      const tip='<b>'+escH(g.region)+' · '+m.y+'</b><br>'+escH(m.l)+chkTip(m)+'<br><span style="opacity:.7">'+escH(TX('ganttTap'))+'</span>';
      const halo=el('circle',{cx,cy:y,r:13,fill:'transparent',class:'ghit',style:'cursor:pointer;pointer-events:all'});
      const dot=el('circle',{cx,cy:y,r:fin?7:5.5,fill:fin?cD:past?bg:cT,stroke:fin?bg:past?cF:bg,'stroke-width':past?2.2:1.4,opacity:op,style:'cursor:pointer;pointer-events:all'});
      [halo,dot].forEach(t=>{
        t.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});
        t.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});
        t.addEventListener('pointerleave',hideTip);
        tapOpen(t,e=>{hideTip();showGanttInfo(g,m,e);});
      });
      kbd(dot,g.region+' '+m.y+': '+m.l+' — '+TX('ganttTap'),e=>{hideTip();showGanttInfo(g,m,e);});
      grp.appendChild(halo);grp.appendChild(dot);
      if(wide&&cx-lastLab>96){const t=String(m.l);grp.appendChild(el('text',{x:cx,y:y+21,'text-anchor':'middle',fill:past?cF:cM,'font-size':9.5,style:'pointer-events:none',class:'glab'},t.length>17?t.slice(0,16)+'…':t));lastLab=cx;}
    });
    if(!g.marks.some(m=>m.y===g.end))grp.appendChild(el('circle',{cx:px(g.end),cy:y,r:7,fill:cD,stroke:bg,'stroke-width':1.4,opacity:op,style:'pointer-events:none'}));
    grp.appendChild(el('text',{x:px(g.end)+11,y:y+4,fill:sel?cD2:cT2,'font-family':'monospace','font-size':11,'font-weight':700,style:'pointer-events:none'},g.end));
    svg.appendChild(grp);
  });
}
const drawRace=()=>drawGantt();
let _coAt=0;
// rows the weekly run added (Stage 4) are AI-found text: strip anything that could be markup, once, so every place
// that prints a row (charts, tiles, tips) is safe; their quote and label are shown escaped in the detail
const plainTxt=t=>String(t==null?'':t).replace(/&/g,' and ').replace(/[<>"`]/g,'').replace(/\s+/g,' ').trim();
function cleanAutoGantt(){(window.gantt||[]).filter(g=>g.auto).forEach(g=>{g.body=plainTxt(g.body);g.region=plainTxt(g.region).slice(0,6);g.url=safeUrl(g.url);
  g.marks.forEach(m=>{m.l=plainTxt(m.l);m.d=plainTxt(m.d);m.y=+m.y;if(m.url)m.url=safeUrl(m.url);});});}
function showGanttInfo(g,m,e){
  const box=$('ganttInfo');if(!box)return;
  const link=(m.url||g.url)?`<a class="srclink" href="${m.url||g.url}" target="_blank" rel="noopener" style="margin-top:9px">${linkIcon}${g.region} source ↗</a>`:'<div class="vhint" style="margin-top:8px">No public link for this row — see Methodology &amp; sources.</div>';
  box.innerHTML=`<button class="cox" onclick="closeCallout('ganttInfo')" aria-label="Close">×</button><div class="siname">${g.region} · ${m.y} <span class="sistd pq">${g.body}</span></div><div class="silbl">${m.l}</div><div class="sitext">${m.d}</div>${m.quote?`<div class="sitext rsq">“${escH(m.quote)}”</div><div class="vhint">${escH(TX('rgAuto'))}</div>`:''}${chkOf(m)}${link}`;
  box.hidden=false;_coAt=Date.now();placeCallout(box,e);
}
function closeCallout(id){if(Date.now()-_coAt<450)return;const b=$(id);if(b)b.hidden=true;}

/* ============================ SVG CHARTS ============================ */
const NS='http://www.w3.org/2000/svg';
function el(tag,attrs,txt){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(txt!=null)e.textContent=txt;return e;}
function showTip(svg,e,html){const tip=$('tip'),ch=svg.closest('.chart'),box=ch.getBoundingClientRect();try{if(tip.parentNode!==ch)ch.appendChild(tip);}catch(err){}tip.innerHTML=html;tip.classList.add('show');let x=e.clientX-box.left+12,y=e.clientY-box.top+12;if(x>box.width-160)x=box.width-160;tip.style.left=Math.max(6,x)+'px';tip.style.top=Math.max(6,y)+'px';}
function kbd(elm,label,fn){try{elm.setAttribute('tabindex','0');elm.setAttribute('role','button');if(label)elm.setAttribute('aria-label',label);elm.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();fn(fakePt(elm));}});}catch(err){}}
function fakePt(elm){try{const r=elm.getBoundingClientRect();return{clientX:r.left+r.width/2,clientY:r.top+r.height/2,target:elm,stopPropagation(){}};}catch(e){return{clientX:0,clientY:0,target:elm,stopPropagation(){}};}}
function placeCallout(box,e){try{const wide=(typeof innerWidth==='number')&&innerWidth>=980;if(!wide||!e||!e.target||!e.target.getBoundingClientRect){box.classList.remove('float');box.style.left='';box.style.top='';if(box.scrollIntoView)box.scrollIntoView({behavior:'smooth',block:'nearest'});return;}const ch=box.closest('.chart');if(!ch)return;const cr=ch.getBoundingClientRect(),tr=e.target.getBoundingClientRect();box.classList.add('float');const bw=340;let left=tr.left-cr.left+tr.width+12;if(left+bw>cr.width-8)left=Math.max(8,tr.left-cr.left-bw-12);let top=Math.max(8,tr.top-cr.top-8);box.style.left=left+'px';box.style.top=top+'px';}catch(err){}}
/* touch-first activation: iPadOS/Android fire hover emulation before click and can
   withhold the click entirely when hover handlers mutate the DOM, so open on
   pointerup for touch/pen and de-duplicate the synthetic click that may follow. */
function tapOpen(elm,fn,dblFn){
  elm.addEventListener('pointerup',e=>{if(e.pointerType&&e.pointerType!=='mouse'){e.stopPropagation();const now=Date.now();if(dblFn&&elm._lt&&now-elm._lt<380){elm._lt=0;dblFn(e);return;}elm._lt=now;elm._tat=now;fn(e);}});
  elm.addEventListener('click',e=>{e.stopPropagation();if(elm._tat&&Date.now()-elm._tat<800)return;fn(e);});
  if(dblFn)elm.addEventListener('dblclick',e=>{e.stopPropagation();dblFn(e);});
}
function focusThreatCard(kind,key){
  if(kind==='v'){const v=vulns.find(x=>x.cve===key);if(v&&catOff[v.cat])toggleCat(v.cat);}
  else{const a=attacks.find(x=>x.name===key);if(a&&atkOff[a.akind])toggleCat('atk_'+a.akind);}
  const list=$(kind==='v'?'vulnList':'attackList');if(!list)return;const dl=$('thList');if(dl)dl.open=true;
  const card=[...list.children].find(c=>{const x=c.dataset&&(c.dataset.t==='v'?vulns:attacks)[+c.dataset.i];return x?(kind==='v'?x.cve:x.name)===key:c.dataset&&c.dataset.k===key;});if(!card)return;
  card.setAttribute('aria-expanded','true');
  if(card.scrollIntoView)card.scrollIntoView({behavior:'smooth',block:'center'});
  card.classList.remove('flash');void card.offsetWidth;card.classList.add('flash');
}
function backToGraph(e){if(e)e.stopPropagation();const c=$('chartVuln');if(c&&c.closest('.chart').scrollIntoView)c.closest('.chart').scrollIntoView({behavior:'smooth',block:'start'});}
function toggleFS(btn){
  const ch=btn.closest('.chart');if(!ch)return;
  if(ch.classList.contains('fs')){exitFS();return;}
  exitFS();
  try{
    ch._ph=document.createElement('div');ch._ph.className='fsph';ch._ph.hidden=true;
    ch.parentNode.insertBefore(ch._ph,ch);
    document.body.appendChild(ch);          /* escape all ancestor stacking contexts */
  }catch(e){}
  ch.classList.add('fs');
  const d=$('fsdim');if(d)d.hidden=false;
  if(document.body.classList)document.body.classList.add('noscroll');
  btn.setAttribute('aria-label','Shrink chart');btn.title='Shrink';
}
function exitFS(){
  document.querySelectorAll('.chart.fs').forEach(ch=>{
    ch.classList.remove('fs');
    const b=ch.querySelector('.fsbtn');if(b){b.setAttribute('aria-label','Expand chart');b.title='Expand';}
    try{if(ch._ph&&ch._ph.parentNode){ch._ph.parentNode.replaceChild(ch,ch._ph);ch._ph=null;}}catch(e){}
  });
  const d=$('fsdim');if(d)d.hidden=true;
  if(document.body.classList)document.body.classList.remove('noscroll');
}
function hideTip(){$('tip').classList.remove('show');}
function addPt(svg,cx,cy,r,color,tip){const c=el('circle',{cx,cy,r,fill:cssvar('--bg'),stroke:color,'stroke-width':2,class:'pt',style:'cursor:pointer;pointer-events:all'});c.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});c.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});c.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hideTip();});tapOpen(c,e=>showTip(svg,e,tip));kbd(c,tip.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim(),e=>showTip(svg,e,tip));c.addEventListener('blur',hideTip);svg.appendChild(c);}

function drawCollapse(){
  const svg=$('chartCollapse');svg.innerHTML='';srcRow('chartCollapse',[...collapse.required,...collapse.builtReported,...collapse.builtRoadmap].map(p=>claimOf(p)));
  const W=540,H=330,L=46,R=24,T=22,B=46,yBot=0,yTop=9,log=Math.log10;
  const floor=model.targets[tgt].floor;
  const req=collapse.required.slice();if(tgt==='ecc')req.push({x:2026,y:5e5,ev:TX('eccFloorNote')});
  const rep=collapse.builtReported,road=collapse.builtRoadmap,vend=collapse.vendors;
  const xstar=crossover(floor),ystar=floor,yr=Math.round(xstar);
  if(!isFinite(xstar)||!req.length||!rep.length){svg.appendChild(el('text',{x:270,y:165,'text-anchor':'middle',fill:cssvar('--faint'),'font-family':'monospace','font-size':11},TX('chartRemoved')));applyTargetText(NaN);return;}
  const x0=2012,x1=Math.max(2044,Math.ceil(xstar)+3);
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R),py=ly=>T+(yTop-ly)/(yTop-yBot)*(H-T-B);
  const cT=cssvar('--threat'),cT2=cssvar('--threat-2'),cD=cssvar('--defence'),cD2=cssvar('--defence-2'),cInk=cssvar('--ink'),cF=cssvar('--faint');
  const optY=Math.min(...vend.map(v=>v.y)),conY=Math.max(...vend.map(v=>v.y));
  // scenario window band
  svg.dataset.x1=x1;
  svg.appendChild(el('rect',{x:px(QWIN.lo),y:T,width:px(QWIN.hi)-px(QWIN.lo),height:H-T-B,fill:'rgba(255,158,61,.08)',stroke:'rgba(255,158,61,.25)','stroke-width':1}));
  svg.appendChild(el('text',{x:(px(QWIN.lo)+px(QWIN.hi))/2,y:T-7,'text-anchor':'middle',fill:cT2,'font-family':'monospace','font-size':9.5,'font-weight':600},'scenario window'));
  // gridlines
  const lab={0:'1',3:TX('axis1K'),6:TX('axis1M'),9:'1B'};
  for(let ex=yBot;ex<=yTop;ex++){const y=py(ex);svg.appendChild(el('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'rgba(160,200,195,.09)','stroke-width':1}));if(lab[ex]!=null)svg.appendChild(el('text',{x:L-7,y:y+3.5,'text-anchor':'end',fill:cF,'font-family':'monospace','font-size':10},lab[ex]));}
  todayLine(svg,px,T+12,H-B,W,cD2);
  yearTicks(x0+2,x1-1,5).forEach(t=>svg.appendChild(el('text',{x:px(t),y:H-B+19,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':10},t)));
  function poly(pts,color,dashed){let d='';pts.forEach((p,i)=>{d+=(i?'L':'M')+px(p.x)+' '+py(log(p.y))+' ';});const at={d,fill:'none',stroke:color,'stroke-width':2.3,'stroke-linejoin':'round','stroke-linecap':'round'};if(dashed)at['stroke-dasharray']='5 4';svg.appendChild(el('path',at));}
  // required descent + floor
  poly(req,cT,false);
  svg.appendChild(el('line',{x1:px(req[req.length-1].x),y1:py(log(floor)),x2:px(x1),y2:py(log(floor)),stroke:cT,'stroke-width':2,'stroke-dasharray':'5 4',opacity:.8}));
  svg.appendChild(el('text',{x:px(x1)-2,y:py(log(floor))-6,'text-anchor':'end',fill:cT2,'font-family':'monospace','font-size':9.5},floor>=1e6?TX('floorRsa'):TX('floorEcc')));
  // built
  poly(rep,cD,false);
  poly(road.concat([{x:xstar,y:ystar}]),cD,true);
  // vendor range bracket + dots
  svg.appendChild(el('line',{x1:px(optY),y1:py(log(floor)),x2:px(conY),y2:py(log(floor)),stroke:cD,'stroke-width':1.4,'stroke-dasharray':'2 3',opacity:.7}));
  vend.forEach(v=>addPt(svg,px(v.y),py(log(floor)),3.2,cD2,'<b>'+v.name+'</b><br>'+v.ev));
  // dropline + crossover marker
  const ix=px(xstar),iy=py(log(ystar));
  svg.appendChild(el('line',{x1:ix,y1:iy,x2:ix,y2:H-B,stroke:'rgba(238,244,242,.35)','stroke-width':1,'stroke-dasharray':'3 3'}));
  svg.appendChild(el('circle',{cx:ix,cy:iy,r:7,fill:'none',stroke:cInk,'stroke-width':1.5}));
  svg.appendChild(el('circle',{cx:ix,cy:iy,r:2.6,fill:cInk}));
  svg.appendChild(el('text',{x:ix,y:iy-11,'text-anchor':'middle',fill:cInk,'font-family':'monospace','font-size':10.5,'font-weight':700},'Q-Day \u2248'+yr));
  // data points with tips
  req.forEach(p=>addPt(svg,px(p.x),py(log(p.y)),3.2,cT,'<b>'+p.x+'</b><br>'+p.ev+chkTip(p)));
  rep.forEach(p=>addPt(svg,px(p.x),py(log(p.y)),2.9,cD,'<b>'+p.x+'</b><br>'+p.ev+chkTip(p)));
  road.slice(1).forEach(p=>addPt(svg,px(p.x),py(log(p.y)),2.9,cD,'<b>'+p.x+'</b><br>'+p.ev+chkTip(p)));
  // new points from the weekly run (signals with a checked data point): hollow diamonds, with a note
  const since=TX('newSince');
  const np=newSignals(s=>s.point&&s.date>=since&&(s.point.series==='qubits-built'||s.point.target.startsWith(tgt+'-')));
  np.forEach(s=>{const p=s.point,col=p.series==='qubits-built'?cD:cT,x=px(Math.min(x1,Math.max(x0,p.year+.5))),y=py(Math.min(yTop,Math.max(yBot,log(p.qubits))));
    // cat and logical qubits are not the physical qubits the lines count: dashed, with a note
    const kind=p.kind||(/\bcat[- ]qubits?\b/i.test(`${s.title} ${s.source&&s.source.quote}`)?'cat':/\blogical qubits?\b/i.test(`${s.title} ${s.source&&s.source.quote}`)?'logical':'physical');
    const tip=`<b>${p.year}: ${escH(p.as)}</b><br>${escH(s.title)}${kind!=='physical'?`<br><b>${escH(TX(kind==='cat'?'catQubitNote':'logicalQubitNote'))}</b>`:''}<br><i>${escH(TX('newPointTip'))}</i><br>${escH(s.source.publisher||'')} ${sigDate(s)}`;
    svg.appendChild(el('rect',{x:x-5,y:y-5,width:10,height:10,transform:`rotate(45 ${x} ${y})`,fill:'none',stroke:col,'stroke-width':1.6,class:'ai5',...(kind!=='physical'?{'stroke-dasharray':'2 2'}:{})}));
    addPt(svg,x,y,3,col,tip);});
  {let n=svg.parentNode.querySelector('.cnote');if(!n){n=document.createElement('p');n.className='ai5 cnote';svg.after(n);}n.hidden=!np.length;n.textContent=np.length?fillTX('newPointsNote',{d:fmt(since)}):'';}   // under the chart, so it wraps on narrow screens
  // labels
  svg.appendChild(el('text',{x:px(req[0].x)+3,y:py(log(req[0].y))-8,fill:cT2,'font-family':'monospace','font-size':10,'font-weight':600},'required'));
  svg.appendChild(el('text',{x:px(rep[0].x)+3,y:py(log(rep[0].y))+14,fill:cD2,'font-family':'monospace','font-size':10,'font-weight':600},'built'));
  applyTargetText(yr);
}
function drawOutlook(){
  const svg=$('chartOutlook');svg.innerHTML='';srcRow('chartOutlook',[...outlook,...griCurve].map(o=>claimOf(o)));
  const W=540,H=330,L=44,R=20,T=20,B=54,x0=Math.min(Math.floor(NOW_Y),...outlook.map(o=>+o.yr),...griCurve.map(g=>g.y))-3,x1=Math.max(Math.ceil(NOW_Y)+10,...outlook.map(o=>+o.yr),...griCurve.map(g=>g.y))+2;svg.dataset.x1=x1;
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R),py=v=>T+(100-v)/100*(H-T-B);
  const cT=cssvar('--threat'),cT2=cssvar('--threat-2'),cD=cssvar('--defence'),cD2=cssvar('--defence-2'),cInk=cssvar('--ink'),cF=cssvar('--faint');
  for(let v=0;v<=100;v+=25){const y=py(v);svg.appendChild(el('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'rgba(160,200,195,.09)','stroke-width':1}));svg.appendChild(el('text',{x:L-8,y:y+3.5,'text-anchor':'end',fill:cF,'font-family':'monospace','font-size':10},v+'%'));}
  todayLine(svg,px,T,H-B,W,cD2);
  yearTicks(x0+1,x1-1,5).forEach(t=>svg.appendChild(el('text',{x:px(t),y:H-B+19,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':10},t)));
  // 10-yr range bars
  outlook.forEach(o=>{const cx=px(+o.yr),yt=py(o.hi),h=py(o.lo)-py(o.hi);svg.appendChild(el('rect',{x:cx-9,y:yt,width:18,height:h,rx:4,fill:cT}));svg.appendChild(el('text',{x:cx,y:yt-6,'text-anchor':'middle',fill:cInk,'font-family':'monospace','font-size':10,'font-weight':600},o.lo+'\u2013'+o.hi));svg.appendChild(el('text',{x:cx,y:H-B+33,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':9},o.yr));});
  // cumulative curve
  let d='';griCurve.forEach((g,i)=>{d+=(i?'L':'M')+px(g.y)+' '+py(g.p)+' ';});
  svg.appendChild(el('path',{d,fill:'none',stroke:cD,'stroke-width':2.3,'stroke-linejoin':'round'}));
  svg.appendChild(el('line',{x1:L,y1:py(50),x2:W-R,y2:py(50),stroke:cD2,'stroke-width':1,'stroke-dasharray':'2 4',opacity:.5}));
  griCurve.forEach(g=>{addPt(svg,px(g.y),py(g.p),3.2,cD2,'<b>'+g.p+'% by '+g.y+TX('griTipHead')+chkTip(g));svg.appendChild(el('text',{x:px(g.y),y:py(g.p)-9,'text-anchor':'middle',fill:cD2,'font-family':'monospace','font-size':9},g.p+'%'));});
}


/* ============================ PLAN, TOP: plain sentence first, then layers (v4.1) ============================
   Everything comes from data/gantt.json (one row per country or body), the live clock and data/text.json. */
let _raceSel='UK';
const rgName=c=>TX('rgName_'+c)||c;
const chkInline=o=>chkTip(o).replace(/^<br>/,'');
function layerBox(id,explain,tech){
  return `<div class="layers" role="group"><button class="lb" aria-pressed="false" aria-controls="${id}Ex" onclick="layerToggle(this)"><span class="n">1</span>${escH(TX('layerExplain'))}</button>`+
    `<button class="lb" aria-pressed="false" aria-controls="${id}Tech" onclick="layerToggle(this)"><span class="n">2</span>${escH(TX('layerTech'))}</button></div>`+
    `<div class="lpanel" id="${id}Ex" hidden>${explain}</div><div class="lpanel" id="${id}Tech" hidden>${tech}</div>`;}
function layerToggle(b){const on=b.getAttribute('aria-pressed')!=='true';
  b.parentNode.querySelectorAll('.lb').forEach(x=>{x.setAttribute('aria-pressed',String(x===b&&on));const p=$(x.getAttribute('aria-controls'));if(p)p.hidden=!(x===b&&on);});}
function techList(g){return g.marks.map(m=>`<p><span class="tk">${m.y}</span> · <b>${escH(m.l)}.</b> ${escH(m.d||'')} ${chkInline(m)}</p>`).join('')+
  (g.url?`<p><a href="${safeUrl(g.url)}" target="_blank" rel="noopener">${escH(TX('openSource'))}: ${escH(g.body)} ↗</a></p>`:'');}
function buildPlanTop(){
  const box=$('planTop');if(!box||!gantt.length)return;
  buildRace();planPlain();
}
// The sentence, the track, the key numbers and the two layers follow the country picked in the race (or All)
function planPlain(){
  const g=gantt.find(x=>x.region===_raceSel),yrsTo=y=>Math.round(QWIN.likely-(y+1)),qd=escH(fmtQ(clockNow.likely));
  const dl=y=>Math.max(0,Math.ceil((Date.UTC(y,11,31)-Date.now())/864e5)).toLocaleString('en-GB');
  const tile=(k,v,sub,cls)=>`<div class="ptile"><div class="k">${escH(k)}</div><div class="v${cls?' '+cls:''}">${v}</div><div class="s">${escH(sub)}</div></div>`;
  const qTile=tile(TX('tileQday'),qd,fillTX('tileQdaySub',{d:fmt(clockNow.date)}),'thr');
  let head,who,track,explain,tech;
  if(g){const end=g.end,n=yrsTo(end),wo=TX('rgWho_'+g.region)||rgName(g.region),first=g.marks.find(m=>m.y<end);
    head=n>=1?fillTX('planHeadline',{who:escH(wo),end,n,years:TX(n===1?'yearOne':'yearMany')}):fillTX('planHeadlineLate',{who:escH(wo),end,q:qd});
    who=`${escH(rgName(g.region))} · ${escH(g.body)}`;
    $('planTiles').innerHTML=tile(fillTX('tileDeadline',{body:g.body}),end,fillTX('tileDaysLeft',{n:dl(end)}))+(first?tile(first.l,first.y,g.body):tile(TX('tileSteps'),g.marks.length,g.body))+qTile;
    track=g.marks.map((m,i)=>({y:m.y,c:(m.y===end?'f ':'')+(i%2?'':'lo'),t:String(m.y)}));
    explain=`<p>${escH(TX('rgExplain_'+g.region)||(g.auto?TX('rgAuto'):''))}</p><p>${escH(fillTX('planSteps',{body:g.body,steps:g.marks.map(m=>fillTX('countryBy',{l:m.l.toLowerCase(),y:m.y})).join(', ')}))}</p><p>${escH(TX('planExplain'))}</p>`;
    tech=techList(g)+(g.region==='UK'?`<p>${escH(TX('planTechMore'))}</p>`:'');
  }else{const ends=gantt.map(x=>x.end),cnt={};ends.forEach(e=>cnt[e]=(cnt[e]||0)+1);
    const mode=+Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]||a-b)[0],firstG=gantt.slice().sort((a,b)=>a.end-b.end)[0],n=yrsTo(mode);
    head=fillTX('planAllHead',{end:mode,n,years:TX(n===1?'yearOne':'yearMany'),first:escH(rgName(firstG.region)),firstEnd:firstG.end});
    who=escH(TX('chipAll'));
    $('planTiles').innerHTML=tile(TX('tileCommon'),mode,fillTX('tileCountries',{n:cnt[mode],all:gantt.length}))+tile(TX('tileEarliest'),firstG.end,rgName(firstG.region))+qTile;
    track=gantt.slice().sort((a,b)=>a.end-b.end).map((x,i)=>({y:x.end,c:'f '+(i%2?'':'lo'),t:x.region+' '+x.end}));
    explain=`<p>${escH(TX('planExplain'))}</p>`+gantt.map(x=>`<p><span class="tk">${escH(x.region)}</span> ${escH(TX('rgExplain_'+x.region)||'')}</p>`).join('');
    tech=gantt.map(x=>`<p><span class="tk">${escH(x.region)}</span> · <b>${escH(x.body)}:</b> ${x.marks.map(m=>`${m.y} ${escH(m.l.toLowerCase())}`).join(' · ')}${x.url?` <a href="${safeUrl(x.url)}" target="_blank" rel="noopener">↗</a>`:''}</p>`).join('');}
  // merge marks that share a year, so labels never sit on top of each other
  const seen={};track=track.filter(p=>{if(seen[p.y]){seen[p.y].t+=' · '+p.t.replace(/\s*\d{4}$/,'');return false;}seen[p.y]=p;return true;});
  const a=NOW_Y,b=QWIN.likely+.3,pc=y=>Math.max(0,Math.min(100,(y-a)/(b-a)*100));
  const pts=[{x:pc(a),c:'t',t:TX('trackToday')}].concat(track.map(p=>({x:pc(p.y),c:p.c,t:p.t}))).concat([{x:pc(QWIN.likely),c:'q',t:TX('trackQday')}]);
  const mk=p=>`<div class="mk ${p.c}${p.x<8?' edge-l':p.x>92?' edge-r':''}" style="left:${p.x.toFixed(1)}%"><i></i><span>${escH(p.t)}</span></div>`;
  $('planPlain').innerHTML=`<div class="plab"><span>${escH(TX('planPlainLab'))}</span><span id="planWho">${who}</span></div>`+
    `<p class="phead">${head}</p><div class="ptrack" aria-hidden="true"><div class="rail"></div>${pts.map(mk).join('')}</div>`+layerBox('planL',explain,tech);
}
function buildRace(){
  const box=$('planRace');if(!box)return;
  const fresh=newSignals(s=>s.kind==='deadline'&&s.date>=TX('newSince')).length;
  const chip=(c,lab)=>`<button class="cc" aria-pressed="${_raceSel===c}" onclick="raceSel('${escH(c)}')">${c==='all'?'':`<i>${escH(c)}</i>`}${escH(lab)}</button>`;
  let head=$('raceHead');if(!head){head=document.createElement('div');head.id='raceHead';box.prepend(head);}
  head.innerHTML=`<div class="plab"><span>${escH(TX('raceLab'))}</span></div><div class="cchips">${chip('all',TX('chipAll'))}${gantt.map(g=>chip(g.region,rgName(g.region))).join('')}`+
    `<button class="cc more" onclick="var e=$('planNew');if(e)e.scrollIntoView({behavior:'smooth',block:'center'})">${escH(fresh?fillTX('chipMore',{n:fresh}):TX('chipMoreNone'))}</button></div>`;
  // the old "All milestones vs Q-Day" chart moves into this card; its section heading goes
  const ch=$('chartGantt')&&$('chartGantt').closest('.chart');
  if(ch&&ch.parentNode!==box){box.appendChild(ch);ch.classList.add('gmerged');const sec=$('secGantt'),hd=document.querySelector('.sechead[data-target="secGantt"]');if(sec)sec.hidden=true;if(hd)hd.hidden=true;}
  drawGantt();
}
function raceSel(c){_raceSel=c;document.querySelectorAll('#planRace .cc:not(.more)').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('onclick').includes("'"+c+"'"))));drawRace();planPlain();}
let _raceRz=null;addEventListener('resize',()=>{clearTimeout(_raceRz);_raceRz=setTimeout(()=>{if(planCharted)drawGantt();},150);});


/* "In short", the end of the Clocks tab: one plain line per tab, each from the live data */
function buildInShort(){
  const box=$('inShort');if(!box)return;
  const ic={clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',trend:'<polyline points="3 7 9 13 13 9 21 17"/><polyline points="15 17 21 17 21 11"/>',plan:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',threat:'<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>'};
  const uk=gantt.find(g=>g.region==='UK')||gantt[0],xr=Math.round(crossover(model.targets.rsa.floor)),nv=(vulns||[]).length;
  const rows=[['clock',true,fillTX('isClock',{likely:escH(fmtQ(clockNow.likely)),early:escH(fmtQ(clockNow.earliest))}),'clocks'],
    isFinite(xr)?['trend',false,fillTX('isTrend',{y:xr}),'trends']:null,
    uk?['plan',false,fillTX('isPlan',{end:uk.end,plan:(uk.marks[0]||{}).y}),'plan']:null,
    nv?['threat',true,fillTX('isThreat',{n:nv}),'threats']:null].filter(Boolean);
  box.innerHTML=`<div class="plab"><span>${escH(TX('isLab'))}</span></div>`+rows.map(([k,t,txt,v])=>`<div class="isr"><div class="big${t?' thr':''}"><svg viewBox="0 0 24 24">${ic[k]}</svg></div><div class="t">${txt}</div>`+
    (v==='clocks'?'':`<button class="go" onclick="showView('${v}');scrollTo({top:0,behavior:'smooth'})">${escH(TX('tab_'+v)||v)} →</button>`)+`</div>`).join('');
}

/* ============================ TARGET TOGGLE ============================ */
function applyTargetText(yr){
  document.querySelectorAll('.seg button').forEach(b=>b.classList.remove('on'));
  ($('seg'+(tgt==='ecc'?'Ecc':'Rsa'))||{}).classList&&$('seg'+(tgt==='ecc'?'Ecc':'Rsa')).classList.add('on');
  $('tgtName').textContent=model.targets[tgt].label;
  const y=yr||Math.round(crossover(model.targets[tgt].floor));
  if(!isFinite(y)){$('tkText').textContent=TX('chartRemoved');return;}
  $('tkText').innerHTML=tgt==='ecc'
    ?(TX('eccCrossA')+y+TX('eccCrossB'))
    :(TX('rsaCrossA')+y+TX('rsaCrossB'));
}
function setTarget(t){tgt=t;if(charted)drawCollapse();else applyTargetText();syncURL();}

/* ============================ SHARE + LINK ============================ */
function shareCard(){
  try{
    const s=model.scenarios[scen],yr=Math.round(crossover(model.targets[tgt].floor))||'—',gap=((qTarget-nTarget)/864e5/365).toFixed(1);
    const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='1200' height='630'><rect width='1200' height='630' fill='#080c0e'/><rect x='0' y='0' width='1200' height='8' fill='#ff9e3d'/><text x='64' y='120' fill='#8fa1a3' font-family='monospace' font-size='26'>Q-DAY OBSERVATORY</text><text x='64' y='215' fill='#eef4f2' font-family='monospace' font-size='58' font-weight='700'>Est. Q-Day: ${fmt(s.date)}</text><text x='64' y='275' fill='#ffd08a' font-family='monospace' font-size='30'>${s.label} scenario</text><text x='64' y='380' fill='#46d4c4' font-family='monospace' font-size='40' font-weight='700'>Headroom vs ${new Date(NCSC_DEADLINE).getUTCFullYear()}: ${gap>=0?'+':''}${gap} yr</text><text x='64' y='445' fill='#a6efe6' font-family='monospace' font-size='28'>Chart crossover (${model.targets[tgt].label}): ~${yr}</text><text x='64' y='555' fill='#5d6e70' font-family='monospace' font-size='22'>Built from verified public sources - estimates, not predictions - views are the author's own</text></svg>`;
    const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'})),img=new Image();
    img.onload=()=>{try{const cv=document.createElement('canvas');cv.width=1200;cv.height=630;cv.getContext('2d').drawImage(img,0,0);cv.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='qday-snapshot.png';a.click();URL.revokeObjectURL(url);});}catch(e){}};
    img.src=url;
  }catch(e){}
}
function copyLink(){syncURL();try{navigator.clipboard.writeText(location.href).then(()=>{const l=$('copyLbl');l.textContent='Copied!';setTimeout(()=>l.textContent='Copy link',1600);},()=>{});}catch(e){}}

/* ============================ WELCOME ============================ */
function showWelcome(){$('welcome').classList.add('open');}
/* ---- conference intro loop (0.5x, hold-and-fade repeat) ---- */
let _introRepeat=true,_introHoldT=null;
const INTRO_HOLD_MS=4000,INTRO_RATE=0.5;
function _introApplyRate(){const v=$('introVid');try{v.playbackRate=INTRO_RATE;}catch(e){}}
function openIntro(){const ov=$('introOv'),v=$('introVid');ov.hidden=false;document.body.style.overflow='hidden';
  const err=()=>{$('introErr').hidden=false;};
  v.addEventListener('error',err);const s=$('introSrc');if(s)s.addEventListener('error',err);
  v.addEventListener('loadedmetadata',_introApplyRate);
  v.addEventListener('ended',_introEnded);
  try{v.load();const p=v.play();if(p&&p.catch)p.catch(()=>{});}catch(e){err();}}
function _introEnded(){const v=$('introVid');if(!_introRepeat)return;
  clearTimeout(_introHoldT);
  _introHoldT=setTimeout(()=>{v.classList.add('fadeout');
    setTimeout(()=>{try{v.currentTime=0;_introApplyRate();const p=v.play();if(p&&p.catch)p.catch(()=>{});}catch(e){}
      setTimeout(()=>v.classList.remove('fadeout'),60);
    },700);
  },INTRO_HOLD_MS);}
function introToggleRepeat(){_introRepeat=!_introRepeat;const b=$('introRep');b.setAttribute('aria-pressed',String(_introRepeat));b.textContent='\u27F3 Repeat: '+(_introRepeat?'on':'off');if(!_introRepeat)clearTimeout(_introHoldT);}
function closeIntro(){const ov=$('introOv'),v=$('introVid');clearTimeout(_introHoldT);
  try{v.pause();v.classList.remove('fadeout');}catch(e){}
  try{if(document.fullscreenElement)document.exitFullscreen();}catch(e){}
  ov.hidden=true;document.body.style.overflow='';}

function showDemo(){if(window.startDemo)return startDemo();$('wvidBtn').hidden=true;$('wvidWrap').hidden=false;const v=$('wvid');
  const err=()=>{$('wvidErr').hidden=false;};
  v.addEventListener('error',err);const s=$('wvidSrc');if(s)s.addEventListener('error',err);
  try{v.load();const p=v.play();if(p&&p.catch)p.catch(()=>{});}catch(e){err();}}
function closeWelcome(){$('welcome').classList.remove('open');try{localStorage.setItem('qday_welcomed','1');}catch(e){}setTimeout(()=>playClock(),120);const v=$('wvid');if(v&&!v.paused){try{v.pause();}catch(e){}}}
const vendOff={};
vendors.forEach(v=>{v.score=v.s.reduce((a,b)=>a+b,0);v.tier=v.score>=75?'Leading':v.score>=50?'Advancing':v.score>=30?'Emerging':'Lagging';});
// The drawer's sections live in data/text.json (no figures in code); {{name}} takes a live value
const PV={checked:()=>CHECKED,
  glossary:()=>glossaryTerms.map(t=>`<div class="gl"><b>${t[0]}</b><span>${t[1]}</span></div>`).join(''),
  vendorCount:()=>vendors.length,
  scenarioRows:()=>Object.values(model.scenarios).map(s=>`<tr><td><b>${s.label}</b></td><td>${fmt(s.date)}</td><td>${s.text}</td></tr>`).join(''),
  sourceChecks:()=>chkSummary(),
  sourceList:()=>model.sources.map(s=>`<p><a href="${s.u}" target="_blank" rel="noopener">${s.t} \u2197</a><br><span style="color:var(--faint)">${s.d}</span></p>`).join('')};
const fillT=h=>String(h).replace(/\{\{(\w+)\}\}/g,(m,k)=>PV[k]?PV[k]():m);
const panes=Object.fromEntries(Object.keys(TEXT.panes).map(k=>[k,()=>fillT(TEXT.panes[k].html)]));
// "How this works" (the weekly run, sources, AI-written parts) heads the methodology pane, with a link in the menu
if(panes.methodology&&TX('howItWorks')){const m=panes.methodology,mn=panes.menu;panes.methodology=()=>`<div class="ai5 howit">${TX('howItWorks')}</div>`+m();
  if(mn)panes.menu=()=>mn().replace('<div class="menu">',`<div class="menu"><a class="ai5" href="#" onclick="open_('methodology');return false;">${escH(TX('howItWorksLink'))} ↗</a>`);}
function open_(k){$('paneBody').innerHTML=(panes[k]||panes.sources)();$('drawer').classList.add('open');document.body.style.overflow='hidden';}
function close_(){$('drawer').classList.remove('open');document.body.style.overflow='';}
function toggleHmenu(e){if(e){e.stopPropagation();}const m=$('hmenu'),b=$('menuBtn');const willOpen=m.hidden;m.hidden=!willOpen;b.setAttribute('aria-expanded',willOpen?'true':'false');}
function hmenuAct(a){const m=$('hmenu'),b=$('menuBtn');m.hidden=true;b.setAttribute('aria-expanded','false');if(a==='tour'){showWelcome();}else if(a==='intro'){openIntro();}else if(a==='share')shareCard();else if(a==='copy')copyLink();else if(a==='gloss')open_('glossary');else if(a==='applog')open_('applog');else if(a==='author')open_('author');else if(a==='ref')open_('menu');else if(a==='how')open_('methodology');}
document.addEventListener('click',e=>{const m=$('hmenu');if(!m||m.hidden)return;if(!e.target.closest('#hmenu')&&!e.target.closest('#menuBtn')){m.hidden=true;$('menuBtn').setAttribute('aria-expanded','false');}});
document.addEventListener('click',e=>{if(Date.now()-_coAt<450)return;['ganttInfo','sizeInfo'].forEach(id=>{const b=$(id);if(b&&!b.hidden&&!e.target.closest('#'+id))b.hidden=true;});});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const m=$('hmenu');if(m&&!m.hidden){m.hidden=true;$('menuBtn').setAttribute('aria-expanded','false');}const w=$('welcome');if(w&&w.classList.contains('open'))closeWelcome();const io=$('introOv');if(io&&!io.hidden)closeIntro();exitFS();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){close_();}});
document.addEventListener('pointerdown',e=>{if(!(e.target.classList&&e.target.classList.contains('pt')))hideTip();});
addEventListener('scroll',hideTip,true);

/* ============================ INIT ============================ */
const _tab=readURL();paintTheme();

/* ---- Learn tab ---- */
let learnCharted=false,_rsaN=null,_eccPts=null,_eccK=1;
function rsaSet(n){_rsaN=n;const o=$('rsaOut'),b=$('rsaBtn');b.hidden=false;b.disabled=false;
  if(n===0)o.innerHTML=TX('rsaRealN');
  else o.innerHTML='N = '+n.toLocaleString('en-GB')+'. Two secret primes multiply to make it \u2014 which two?';}
function rsaFactor(){const o=$('rsaOut');if(_rsaN===null)return;
  if(_rsaN===15)o.innerHTML='<b>15 = 3 \u00d7 5</b> \u2014 instant. Small numbers give the game away, which is why real keys are enormous.';
  else if(_rsaN===3233)o.innerHTML=TX('rsaSmallN');
  else o.innerHTML='<b>Classical:</b> longer than the age of the universe (the open record is RSA-250, 829 bits, after months of supercomputing).<br><b>Quantum (Shor):</b> polynomial time \u2014 hours-to-days on a future fault-tolerant machine. <span style="opacity:.75">That asymmetry is the entire Q-Day problem.</span>';}
function eccCurveY(x){const v=x*x*x-3*x+3;return v>=0?Math.sqrt(v):null;}
function eccAdd(P,Q){const a=-3;let l;
  if(P[0]===Q[0]&&P[1]===Q[1])l=(3*P[0]*P[0]+a)/(2*P[1]);else l=(Q[1]-P[1])/(Q[0]-P[0]);
  const x3=l*l-P[0]-Q[0];return [x3,l*(P[0]-x3)-P[1]];}
function eccProject(p){const X0=-3,X1=4,Y0=-6,Y1=6,W=540,H=300,L=20,R=20,T=16,B=24;
  return [L+(p[0]-X0)/(X1-X0)*(W-L-R), T+(Y1-p[1])/(Y1-Y0)*(H-T-B)];}
function drawEcc(){const svg=$('eccSvg');if(!svg)return;svg.innerHTML='';
  const ink=cssvar('--ink')||'#e8f1ef',mut=cssvar('--muted')||'#8fa8a3';
  const W=540,H=300;
  svg.appendChild(el('rect',{x:0,y:0,width:W,height:H,fill:'none'}));
  ['pos','neg'].forEach(sgn=>{let d='';for(let x=-2.104;x<=4;x+=0.02){const y=eccCurveY(x);if(y===null){d='';continue;}
    const p=eccProject([x,sgn==='pos'?y:-y]);d+=(d?' L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1);}
    svg.appendChild(el('path',{d:d,fill:'none',stroke:'#46d4c4',opacity:.85,'stroke-width':1.6}));});
  svg.appendChild(el('text',{x:26,y:26,fill:mut,'font-family':'monospace','font-size':9},'y\u00b2 = x\u00b3 \u2212 3x + 3'));
  if(!_eccPts){const x0=-0.5,y0=eccCurveY(x0);_eccPts=[[x0,y0]];_eccK=1;}
  const base=_eccPts[0];
  _eccPts.forEach((pt,i)=>{const pp=eccProject(pt);
    if(i>0){const prev=eccProject(_eccPts[i-1]);
      svg.appendChild(el('line',{x1:prev[0],y1:prev[1],x2:pp[0],y2:pp[1],stroke:'#ff9e3d',opacity:.45,'stroke-width':1,'stroke-dasharray':'3 3'}));}
    svg.appendChild(el('circle',{cx:pp[0],cy:pp[1],r:i===_eccPts.length-1?6:4,fill:i===0?'#46d4c4':(i===_eccPts.length-1?'#ff9e3d':'#8fa8a3')}));
    svg.appendChild(el('text',{x:pp[0],y:pp[1]-9,fill:i===0?'#46d4c4':'#ff9e3d','font-family':'monospace','font-size':8.5,'font-weight':700,'text-anchor':'middle'},i===0?'P':(i+1)+'P'));});
}
function eccStep(){if(!_eccPts)drawEcc();
  const last=_eccPts[_eccPts.length-1],base=_eccPts[0];
  let nxt;try{nxt=(_eccPts.length===1)?eccAdd(base,base):eccAdd(last,base);}catch(e){nxt=null;}
  if(!nxt||!isFinite(nxt[0])||Math.abs(nxt[0])>4||Math.abs(nxt[1])>6){
    $('eccOut').innerHTML='\u2026 the point leaves the picture and keeps hopping. After k hops it looks <b>random</b> \u2014 recovering k is the hard problem. Reset to replay.';return;}
  _eccPts.push(nxt);_eccK++;drawEcc();
  $('eccOut').innerHTML='k = '+_eccK+' \u00b7 public point '+_eccK+'P \u2014 could you tell k just from where it landed?';}
function eccReset(){_eccPts=null;_eccK=1;drawEcc();$('eccOut').textContent='k = 1 \u00b7 public point P';}
function buildSizeBars(){const el2=$('sizeBars');if(!el2)return;
  const rows=[['ECDSA P-256 signature',64,'#46d4c4'],[TX('sizeRsaSig'),256,'#46d4c4'],['ML-KEM-768 public key',1184,'#ff9e3d'],['ML-DSA-65 signature',3309,'#ff9e3d'],['SLH-DSA-128s signature',7856,'#ff5a5f']];
  const max=Math.log10(7856);
  el2.innerHTML=rows.map(r=>{const w=Math.max(6,Math.log10(r[1])/max*100);
    return `<div class="sbrow"><span class="sblab">${r[0]}</span><span class="sbtrack"><i style="width:${w.toFixed(1)}%;background:${r[2]}"></i></span><span class="sbval">${r[1].toLocaleString('en-GB')} B</span></div>`;}).join('')
    +TX('sizesFoot');}
let _mgSel=null;
function drawMgmt(){const svg=$('mgmtSvg');if(!svg)return;svg.innerHTML='';
  const W=540,H=380,LX=118,RX=402,T=34,B=16;
  const ink=cssvar('--ink')||'#e8f1ef',mut=cssvar('--muted')||'#8fa8a3';
  svg.appendChild(el('text',{x:LX,y:16,fill:mut,'font-family':'monospace','font-size':7.5,'text-anchor':'middle',style:'letter-spacing:.14em;pointer-events:none'},'FRAMEWORKS'));
  svg.appendChild(el('text',{x:RX,y:16,fill:mut,'font-family':'monospace','font-size':7.5,'text-anchor':'middle',style:'letter-spacing:.14em;pointer-events:none'},'SHARED PRACTICES'));
  const fy=i=>T+24+i*(H-T-B-48)/(mgFw.length-1);
  const py2=i=>T+10+i*(H-T-B-20)/(mgPr.length-1);
  // ribbons
  mgPr.forEach((p,pi)=>p.f.forEach(fi=>{
    const y1=fy(fi),y2=py2(pi);
    const dim=_mgSel&&!((_mgSel.t==='p'&&_mgSel.i===pi)||(_mgSel.t==='f'&&_mgSel.i===fi));
    svg.appendChild(el('path',{d:'M'+(LX+52)+' '+y1+' C 270 '+y1+', 270 '+y2+', '+(RX-58)+' '+y2,fill:'none',stroke:mgFw[fi].c,'stroke-width':dim?1:2.2,opacity:dim?0.08:0.5,style:'pointer-events:none'}));}));
  // framework nodes
  mgFw.forEach((f,i)=>{const y=fy(i);
    const dim=_mgSel&&_mgSel.t==='f'&&_mgSel.i!==i;
    const g=el('rect',{x:LX-96,y:y-11,width:148,height:22,rx:11,fill:cssvar('--solid')||'#0d1417',stroke:f.c,'stroke-width':1.4,opacity:dim?.35:1});
    g.style.cursor='pointer';g.setAttribute('tabindex','0');
    const show=()=>{_mgSel={t:'f',i:i};drawMgmt();
      const pr=mgPr.filter(p=>p.f.includes(i)).map(p=>p.n).join(' \u00b7 ');
      $('mgmtOut').innerHTML='<b style="color:'+f.c+'">'+f.n+'</b> \u2014 '+f.d+chkMini(f,'d')+'<br><span style="opacity:.8">Demands: '+pr+'.</span> <a class="srclink" href="'+f.u+'" target="_blank" rel="noopener">'+f.s+' \u2197</a>';};
    tapOpen(g,show);g.addEventListener('mouseenter',show);kbd(g,f.n,show);
    svg.appendChild(g);
    svg.appendChild(el('text',{x:LX-22,y:y+2.8,fill:dim?mut:f.c,'font-family':'monospace','font-size':7.4,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},f.n));});
  // practice nodes sized by commonality
  mgPr.forEach((p,pi)=>{const y=py2(pi),k=p.f.length,r=6+k*2.4;
    const dim=_mgSel&&_mgSel.t==='p'&&_mgSel.i!==pi;
    svg.appendChild(el('circle',{cx:RX-40,cy:y,r:r+3,fill:'#46d4c4',opacity:dim?.03:.09,style:'pointer-events:none'}));
    const c=el('circle',{cx:RX-40,cy:y,r:r,fill:cssvar('--solid')||'#0d1417',stroke:'#46d4c4','stroke-width':1.5,opacity:dim?.35:1});
    c.style.cursor='pointer';c.setAttribute('tabindex','0');
    const show=()=>{_mgSel={t:'p',i:pi};drawMgmt();
      const fws=p.f.map(fi=>'<a class="srclink" href="'+mgFw[fi].u+'" target="_blank" rel="noopener" style="color:'+mgFw[fi].c+'">'+mgFw[fi].n+' \u2197</a>').join(' ');
      $('mgmtOut').innerHTML='<b>'+p.n+'</b> \u2014 required by <b>'+p.f.length+' of '+mgFw.length+'</b> frameworks here: '+fws;};
    tapOpen(c,show);c.addEventListener('mouseenter',show);kbd(c,p.n,show);
    svg.appendChild(c);
    svg.appendChild(el('text',{x:RX-40,y:y+2.6,fill:dim?mut:'#46d4c4','font-family':'monospace','font-size':7.2,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},k));
    svg.appendChild(el('text',{x:RX-22,y:y+2.6,fill:dim?mut:ink,'font-family':'monospace','font-size':7,'text-anchor':'start',style:'pointer-events:none'},p.n.length>24?p.n.slice(0,23)+'\u2026':p.n));});
}
function jToggle(btn){const open=btn.getAttribute('aria-expanded')==='true';
  if(open){toggle(btn);return;}
  document.querySelectorAll('.jstep[aria-expanded="true"]').forEach(b=>{if(b!==btn)toggle(b);});
  toggle(btn);
  setTimeout(()=>{try{btn.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}},70);}
function jNext(n){const b=document.querySelector('.jstep[data-target="ls'+n+'"]');if(!b)return;
  if(b.getAttribute('aria-expanded')!=='true')jToggle(b);
  else setTimeout(()=>{try{b.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}},60);}
function drawOrgs(){const svg=$('chartOrgs');if(!svg)return;svg.innerHTML='';
  const W=540,H=380,L=44,R=14,T=22,B=46;
  const light=document.documentElement.getAttribute('data-theme')==='light';
  const ink=cssvar('--ink')||'#e8f1ef',mut=cssvar('--muted')||'#8fa8a3',solid=cssvar('--solid')||'#0d1417';
  const y=v=>T+(100-v)/100*(H-T-B);
  [[65,'ACTIVE'],[40,'MOVING'],[20,'EARLY'],[0,'QUIET']].forEach(([v,l],bi)=>{
    const top=bi===0?y(100):y([100,65,40,20][bi]);const bot=y([65,40,20,0][bi]);
    svg.appendChild(el('rect',{x:L,y:top,width:W-L-R,height:bot-top,fill:ink,opacity:bi%2?0.015:0.035,style:'pointer-events:none'}));
    const my=(top+bot)/2;
    svg.appendChild(el('text',{x:29,y:my,fill:mut,'font-family':'monospace','font-size':6.8,'text-anchor':'middle',transform:'rotate(-90 29 '+my+')',style:'pointer-events:none;letter-spacing:.14em'},l));});
  [0,20,40,65,100].forEach(v=>{svg.appendChild(el('line',{x1:L,y1:y(v),x2:W-R,y2:y(v),stroke:mut,opacity:.14}));
    svg.appendChild(el('text',{x:L-6,y:y(v)+3,fill:mut,'font-family':'monospace','font-size':7,'text-anchor':'end'},v));});
  const secKeys=Object.keys(orgSectors).map(k=>({k:k,avg:orgs.filter(o=>o.sec===k).reduce((s,o)=>s+o.score,0)/orgs.filter(o=>o.sec===k).length})).sort((a,b)=>a.avg-b.avg).map(o=>o.k);
  const colW=(W-L-R)/secKeys.length;
  secKeys.forEach((k,ci)=>{const cx=L+colW*(ci+0.5);
    if(ci>0)svg.appendChild(el('line',{x1:L+colW*ci,y1:T,x2:L+colW*ci,y2:H-B,stroke:mut,opacity:.08}));
    const lb=orgSectors[k].label.toUpperCase();let l1=lb,l2='';
    if(lb.indexOf(' & ')>=0){const p=lb.split(' & ');l1=p[0];l2='& '+p.slice(1).join(' & ');}
    svg.appendChild(el('text',{x:cx,y:H-B+14,fill:orgSectors[k].color,'font-family':'monospace','font-size':6.6,'text-anchor':'middle',style:'pointer-events:none;letter-spacing:.04em'},l1));
    if(l2)svg.appendChild(el('text',{x:cx,y:H-B+23,fill:orgSectors[k].color,'font-family':'monospace','font-size':6.6,'text-anchor':'middle',style:'pointer-events:none;letter-spacing:.04em'},l2));
    const members=orgs.filter(o=>o.sec===k).sort((a,b)=>b.score-a.score);
    members.forEach((o,i)=>{const jx=members.length>1?(i-(members.length-1)/2)*Math.min(20,colW/(members.length)):0;
      const px2=cx+jx,py3=y(o.score),col=orgSectors[k].color;
      svg.appendChild(el('circle',{cx:px2,cy:py3,r:9,fill:col,opacity:.12,style:'pointer-events:none'}));
      const c=el('circle',{cx:px2,cy:py3,r:6,fill:solid,stroke:col,'stroke-width':1.6});
      c.style.cursor='pointer';c.setAttribute('tabindex','0');
      const label=o.n.length>17?o.n.slice(0,16)+'\u2026':o.n;
      const show=()=>showOrgInfo(o.n);
      tapOpen(c,show);kbd(c,o.n+', readiness '+o.score,show);
      svg.appendChild(c);
      svg.appendChild(el('text',{x:px2,y:py3-10,fill:ink,'font-family':'monospace','font-size':6.2,'text-anchor':'middle',style:'pointer-events:none'},label));
      svg.appendChild(el('text',{x:px2,y:py3+2.4,fill:col,'font-family':'monospace','font-size':5.6,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},o.score));});});
}
function showOrgInfo(name){const o=orgs.find(x=>x.n===name);if(!o)return;const box=$('orgInfo');const col=orgSectors[o.sec].color;
  box.innerHTML='<button class="cox" onclick="closeCallout(\'orgInfo\')" aria-label="Close">\u00d7</button>'
   +'<b style="color:'+col+'">'+o.n+'</b> <span class="vconf">'+orgSectors[o.sec].label+' \u00b7 readiness '+o.score+'/100 \u00b7 confidence: '+o.conf+'</span>'
   +(()=>{const orig='<p style="margin:8px 0 6px">'+o.what+'</p>'+chk('orgs.json','['+orgs.indexOf(o)+'].what');return readyBlock('org',o.n,orig)||orig;})()
   +'<p style="margin:6px 0;color:var(--muted);font-size:11px;line-height:1.6"><b>Why this score:</b> '+o.why+'</p>'
   +'<div class="vevd">'+o.ev.map(e=>'<a class="srclink" href="'+e[1]+'" target="_blank" rel="noopener">'+e[0]+' \u2197</a>').join('')+'</div>'
   +verdictBlock('org',o.n)
   +TX('orgFoot');
  box.hidden=false;window._coAt=Date.now();
  const iw=(typeof innerWidth==='number')?innerWidth:1200;
  if(iw<980)box.scrollIntoView({behavior:'smooth',block:'nearest'});else placeCallout(box,$('chartOrgs'));}
function _star(svg,x,y,r,fill){svg.appendChild(el('circle',{cx:x,cy:y,r:r+3.5,fill:fill,opacity:.13,style:'pointer-events:none'}));svg.appendChild(el('circle',{cx:x,cy:y,r:r+1.5,fill:fill,opacity:.2,style:'pointer-events:none'}));const c=el('circle',{cx:x,cy:y,r:r,fill:fill});return c;}
function drawConst(){const svg=$('constSvg');if(!svg)return;svg.innerHTML='';
  const W=540,H=360,cx=270,cy=182;
  const mut=cssvar('--muted')||'#8fa8a3',ink=cssvar('--ink')||'#e8f1ef';
  const rr=n=>{const x=Math.sin(n*91.7+47.3)*24634.62;return x-Math.floor(x);};
  for(let i=0;i<90;i++){svg.appendChild(el('circle',{cx:rr(i)*W,cy:rr(i+900)*H,r:rr(i+300)*0.9+0.25,fill:ink,opacity:0.10+rr(i+600)*0.16,style:'pointer-events:none'}));}
  [78,132].forEach(R=>svg.appendChild(el('circle',{cx:cx,cy:cy,r:R,fill:'none',stroke:mut,opacity:.16,'stroke-dasharray':'2 5'})));
  const std=constData.filter(d=>d.g==='std'),gov=constData.filter(d=>d.g==='gov');
  const place=(arr,R,a0)=>arr.map((d,i)=>{const a=a0+i*(Math.PI*2/arr.length);return{d:d,x:cx+R*Math.cos(a),y:cy+R*Math.sin(a)};});
  const nodes=place(std,78,-Math.PI/2).concat(place(gov,132,-Math.PI/2+0.31));
  nodes.forEach(nd=>svg.appendChild(el('line',{x1:cx,y1:cy,x2:nd.x,y2:nd.y,stroke:nd.d.g==='std'?'#46d4c4':'#ff9e3d',opacity:.13,style:'pointer-events:none'})));
  const core=_star(svg,cx,cy,7,'#46d4c4');svg.appendChild(core);
  svg.appendChild(el('text',{x:cx,y:cy+21,fill:ink,'font-family':'monospace','font-size':7.5,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},'MANAGED CRYPTOGRAPHY'));
  nodes.forEach((nd,i)=>{const col=nd.d.g==='std'?'#46d4c4':'#ff9e3d';
    const c=_star(svg,nd.x,nd.y,4.6,col);c.style.cursor='pointer';c.setAttribute('tabindex','0');
    const show=()=>{$('constOut').innerHTML='<b style="color:'+col+'">'+nd.d.n+'</b> \u2014 '+nd.d.d+chkMini(nd.d,'d')+' <a class="srclink" href="'+nd.d.u+'" target="_blank" rel="noopener">'+nd.d.s+' \u2197</a>';};
    tapOpen(c,show);c.addEventListener('mouseenter',show);kbd(c,nd.d.n,show);
    svg.appendChild(c);
    const above=nd.y<cy;
    svg.appendChild(el('text',{x:nd.x,y:above?nd.y-9:nd.y+14,fill:col,'font-family':'monospace','font-size':6.4,'text-anchor':'middle',style:'pointer-events:none'},nd.d.n.length>20?nd.d.n.slice(0,19)+'\u2026':nd.d.n));});
}
function drawCycle(){const svg=$('cycleSvg');if(!svg)return;svg.innerHTML='';
  const W=540,H=340,cx=270,cy=168,R=104;
  const mut=cssvar('--muted')||'#8fa8a3',ink=cssvar('--ink')||'#e8f1ef';
  const cols=['#46d4c4','#7ee081','#ff9e3d','#ff8a3d','#c274ff','#ff7ab8'];
  svg.appendChild(el('circle',{cx:cx,cy:cy,r:R,fill:'none',stroke:mut,opacity:.22}));
  const N=cycleData.length;
  cycleData.forEach((st,i)=>{const a=-Math.PI/2+i*(Math.PI*2/N),a2=-Math.PI/2+(i+0.68)*(Math.PI*2/N);
    const x=cx+R*Math.cos(a),y=cy+R*Math.sin(a);
    const ax=cx+R*Math.cos(a2),ay=cy+R*Math.sin(a2);
    const t=a2+Math.PI/2;
    svg.appendChild(el('path',{d:'M'+(ax-4*Math.cos(t)).toFixed(1)+' '+(ay-4*Math.sin(t)).toFixed(1)+' L'+(ax+4*Math.cos(t)).toFixed(1)+' '+(ay+4*Math.sin(t)).toFixed(1)+' L'+(ax+7*Math.cos(a2+Math.PI/2+0.35)).toFixed(1)+' '+(ay+7*Math.sin(a2+Math.PI/2+0.35)).toFixed(1)+' Z',fill:mut,opacity:.5,style:'pointer-events:none'}));
    const g=el('circle',{cx:x,cy:y,r:17,fill:cssvar('--solid')||'#0d1417',stroke:cols[i],'stroke-width':1.6});
    g.style.cursor='pointer';g.setAttribute('tabindex','0');
    const show=()=>{$('cycleOut').innerHTML='<b style="color:'+cols[i]+'">'+(i+1)+' \u00b7 '+st.n+'</b> \u2014 '+st.d+chkMini(st,'d')+' <a class="srclink" href="'+st.u+'" target="_blank" rel="noopener">'+st.s+' \u2197</a>';};
    tapOpen(g,show);g.addEventListener('mouseenter',show);kbd(g,st.n,show);
    svg.appendChild(el('circle',{cx:x,cy:y,r:21,fill:cols[i],opacity:.10,style:'pointer-events:none'}));
    svg.appendChild(g);
    svg.appendChild(el('text',{x:x,y:y+2.6,fill:cols[i],'font-family':'monospace','font-size':8,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},i+1));
    const lx=cx+(R+34)*Math.cos(a),ly=cy+(R+34)*Math.sin(a);
    svg.appendChild(el('text',{x:lx,y:ly+2.5,fill:ink,'font-family':'monospace','font-size':8.2,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},st.n.toUpperCase()));});
  svg.appendChild(el('text',{x:cx,y:cy-3,fill:mut,'font-family':'monospace','font-size':7.2,'text-anchor':'middle',style:'pointer-events:none'},'CRYPTO-AGILITY'));
  svg.appendChild(el('text',{x:cx,y:cy+8,fill:mut,'font-family':'monospace','font-size':7.2,'text-anchor':'middle',style:'pointer-events:none'},'= go round again'));
}

cleanAutoGantt();mergeNewVulns();mergeNewAttacks();buildTakeaways();buildMotion();buildScenario();buildStack();buildNodes();buildRegs();buildChangelog();buildInShort();buildCatFilter();buildVulns();buildAttacks();buildVendFilter();loadAns();
document.querySelectorAll('[data-checked]').forEach(x=>x.textContent=CHECKED);
// Every date on the page reads "8 Jan 2034" or "Jan 2034", whoever wrote it (quotes and source titles stay exact)
niceDates(document.body);
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType===1)niceDates(n);else if(n.nodeType===3&&n.parentElement)niceDates(n.parentElement);}}).observe(document.body,{childList:true,subtree:true});
// The version and the weekly run's last date, at the foot of every tab; "How this works" in the menu
function setFooters(last){const v=TX('appVersion'),d=last?fmt(last):'';
  document.querySelectorAll('.verfoot').forEach(x=>x.textContent=fillTX(d?'footVersion':'footVersionNoRun',{v,d}));}
setFooters(null);
/* What each tab rests on (5.8.0): its claims in data/claims.json, counted by status, said plainly at the foot of the tab.
   Which data files feed which tab is listed here; the words are in data/text.json (rests*). */
const RESTS={clocks:['evidence/items.json','gri-curve.json'],trends:['evidence/items.json','collapse.json','outlook.json','gri-curve.json'],
  stack:['model.json:components'],plan:['gantt.json','deadlines.json','sizes.json','mg-fw.json','model.json:targets','model.json:ncsc','model.json:regulations'],
  threats:['vulns.json','vulns-new.json','attacks.json','ransom-volume.json'],vendors:['vendors.json','orgs.json','readiness.json'],
  learn:['const-data.json','cycle-data.json','rec-topics.json']};
function restsOn(){const all=(window.claims&&claims.claims)||[];if(!all.length)return;
  Object.entries(RESTS).forEach(([tab,files])=>{const v=$('view-'+tab);if(!v||v.querySelector(':scope>.restson'))return;
    const mine=all.filter(c=>files.some(f=>{const[file,key]=f.split(':');const[cf,cp]=c.id.split(':');return cf===file&&(!key||String(cp).startsWith(key));}));if(!mine.length)return;
    const n={ok:0,part:0,judge:0,gone:0,open:0};mine.forEach(c=>{const s=c.status;n[s==='confirmed'?'ok':s==='partial'?'part':s==='assessment'?'judge':s==='withdrawn'?'gone':'open']++;});
    const shown=mine.length-n.gone,pc=k=>Math.round(100*n[k]/Math.max(1,shown));
    const parts=[['ok','restsOk'],['part','restsPart'],['judge','restsJudge'],['open','restsOpen']].filter(([k])=>n[k]).map(([k,t])=>fillTX(t,{n:n[k],p:pc(k)}));
    const p=document.createElement('p');p.className='restson'+(pc('judge')+pc('part')>50?' weak':'');
    p.innerHTML=`<b>${escH(fillTX('restsHead',{t:shown}))}</b> ${escH(parts.join(' · '))}${n.gone?' · '+escH(fillTX('restsGone',{n:n.gone})):''}. ${escH(TX(tab==='clocks'?'restsClock':tab==='vendors'?'restsVend':'restsTail'))}`;
    v.appendChild(p);});}
restsOn();
fetch((document.documentElement.dataset.data||'data/')+'run.json',{cache:'no-cache'}).then(r=>r.json()).then(j=>{const r=(j.runs||[])[0];if(r&&r.date)setFooters(r.date);}).catch(()=>{});
if($('howMenuLbl'))$('howMenuLbl').textContent=TX('howItWorksLink');
if(panes.applog&&TX('applogVersion')){const al=panes.applog;panes.applog=()=>al().replace('<div class="chglist">',fillTX('applogVersion',{v:TX('appVersion'),d:TX('appVersionDate')})+'<div class="chglist">');}
[['wLine','wLine'],['wFine','wFine'],['qtlHead','tlHead'],['qReplay','tlReplay'],['moscaCta','moscaCta']].forEach(([i,k])=>{const e=$(i);if(e)e.textContent=TX(k);});
{const ul=document.querySelector('#welcome ul');if(ul&&TX('tourMosca')){const li=document.createElement('li');li.className='ai5';li.innerHTML=TX('tourMosca');ul.insertBefore(li,ul.children[1]||null);}}
// 5.9.3: until the reader moves it, Y is the time left to the NCSC deadline, the assumption the Clocks headroom makes
function yToDeadline(){return Math.min(15,Math.max(1,Math.round((nTarget-Date.now())/864e5/365.25)));}
if(!moscaSet()&&$('mY'))$('mY').value=yToDeadline();
applyTargetText();setScenario(scen);mosca();
tick();setInterval(tick,1000);
requestAnimationFrame(fitDigits);addEventListener('resize',fitDigits);addEventListener('resize',()=>{try{const w=innerWidth>=1200;if(_wideT!==null&&w!==_wideT&&threatsCharted)drawVulnCluster();_wideT=w;}catch(e){}});addEventListener('orientationchange',()=>setTimeout(fitDigits,80));
setInterval(()=>document.querySelectorAll('.node .days').forEach(x=>{const i=+x.dataset.i;x.textContent=daysTo(model.ncsc[i].date).toLocaleString('en-GB')+' days left';}),6e4);
if(_tab&&document.getElementById('view-'+_tab))showView(_tab);
_navReady=true;
try{if(!localStorage.getItem('qday_welcomed'))showWelcome();else if(curView()==='clocks')setTimeout(()=>playClock(),300);}catch(e){showWelcome();}   // first visit only (Stuart, 4 Dec 2026); the ⋮ menu brings it back
