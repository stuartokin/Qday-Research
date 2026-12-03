let catOff={},threatsCharted=false;const atkOff={crypto:false,hndl:false,ransom:true};
let volOff=true;
const VOL_PER_DOT=50;
let planCharted=false;

/* ============================ HELPERS ============================ */
const $=id=>document.getElementById(id);
const fmt=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const daysTo=d=>Math.max(0,Math.ceil((new Date(d)-new Date())/864e5));
const cssvar=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const nowYear=()=>new Date().getFullYear();
/* ============================ THE CLOCK (from data/clock.json) ============================
   Nothing about Q-Day is typed into the code. The scenarios are the latest position in the clock's history:
   positions[0] is the original (v3.5); the weekly run adds a position each Monday (scripts/clock.mjs). */
const clockNow=clock.positions[clock.positions.length-1],clockFirst=clock.positions[0];
const AXES={fast:'earliest',weighted:'likely',cautious:'latest'};
model.scenarios=Object.fromEntries(Object.entries(AXES).map(([k,a])=>[k,{label:clockNow.labels[k],year:+clockNow[a].slice(0,4),date:clockNow[a]+'-01T00:00:00Z',text:clockNow.text[k]}]));
const escH=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https:\/\//.test(String(u||''))?escH(u):'#';
function monthsBetween(a,b){const[ay,am]=a.split('-').map(Number),[by,bm]=b.split('-').map(Number);return(by-ay)*12+(bm-am);}
function fmtYM(s){const[y,m]=s.split('-');return new Date(Date.UTC(+y,+m-1,1)).toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});}
const DIR={closer:'Closer',further:'Further',none:'No change',disputed:'AIs disagree'};
// Source checks (data/claims.json, scripts/sources-check.mjs): a badge per claim, the checked quote when there is one
const CLAIMS=new Map(((window.claims&&claims.claims)||[]).map(c=>[c.id,c]));
const CHK={confirmed:['✓','ok'],partial:['◐','part']};
function chk(file,path){const c=CLAIMS.get(file+':'+path);if(!c||c.kind!=='fact')return'';
  const [ic,cl]=CHK[c.status]||['○','no'];const lab=(claims.labels&&claims.labels[c.status])||c.status;
  const s=c.sources.find(x=>x.status===c.status&&x.quote);
  const q=s?` <q>${escH(s.quote)}</q> <a href="${safeUrl(s.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${escH(s.title||'source')} ↗</a>`:'';
  const when=(c.sources.find(x=>x.checked)||{}).checked;
  return `<div class="chk chk-${cl}" title="${escH(lab)}"><b>${ic} ${escH(lab)}</b>${when?` <small>checked ${fmt(when)}</small>`:''}${q}${s&&s.note?` <small>${escH(s.note)}</small>`:''}</div>`;}
function chkSummary(){if(!window.claims||!claims.counts)return'';const n=claims.counts,L=claims.labels||{};
  const facts=Object.entries(n).filter(([k])=>k!=='assessment').reduce((a,[,v])=>a+v,0);
  return `<div class="chksum"><h3>How the sources are checked</h3><p>Every factual claim in this page's data is listed with its source. Each week a script (no AI) reads every source and checks that the quoted words and the claim's figures are in it, word for word. Where a claim had no quote, an AI looks for supporting words in the source; the script checks those too, and nothing is shown as checked unless it passes. Scores and ratings are the site's own assessment, shown as opinion.</p><p><b>${facts}</b> factual claims:</p><ul>${Object.entries(n).filter(([k,v])=>v&&k!=='assessment').map(([k,v])=>`<li>${escH(L[k]||k)}: <b>${v}</b></li>`).join('')}</ul></div>`;}
function signalRow(g){return `<div class="sigrow"><span class="sigdir sig-${escH(g.direction)}">${escH(DIR[g.direction]||g.direction)}</span><time>${fmt(g.date)}</time><span><b>${escH(g.title)}</b> ${escH(g.summary||'')} <a class="srclink" href="${safeUrl(g.source&&g.source.url)}" target="_blank" rel="noopener">${escH((g.source&&(g.source.publisher||g.source.title))||'source')} ↗</a><em class="siglab">${escH(g.label||'')}</em></span></div>`;}
function buildMotion(){
  const box=$('motion');if(!box)return;
  const P=clock.positions,d=monthsBetween(clockFirst.likely,clockNow.likely);
  const moved=d===0?'the same as the original':`${Math.abs(d)} month${Math.abs(d)===1?'':'s'} ${d<0?'earlier':'later'} than the original`;
  let h=`<div class="mhead"><span class="mlab">${d<0?'↙ Closer':d>0?'↗ Further':'Motion'}</span> Most likely Q-Day <b>${fmtYM(clockNow.likely)}</b>, ${moved} (${escH(clockFirst.by)}, ${fmt(clockFirst.date)}).</div>`;
  h+=`<div class="mtrail" aria-label="How the most likely date has moved">${P.filter((p,i)=>i===0||i===P.length-1||p.likely!==P[i-1].likely).map(p=>`<span class="mstep${p.kind==='original'?' orig':''}"><small>${fmt(p.date)}</small>${fmtYM(p.likely)}</span>`).join('<span class="marr" aria-hidden="true">→</span>')}</div>`;
  if(P.length===1){
    h+=`<p class="mnote">This is the original estimate. From the first weekly run it is recalculated every Monday from new evidence and the opinions of two AIs; each move shows here with the evidence behind it.</p>`;
  }else{
    h+=`<div class="mops"><div class="mwarn">⚠ ${escH(clock.label)} · ${fmt(clockNow.date)}</div>`+
      (clockNow.opinions||[]).map(o=>`<div class="mop"><b>${escH(o.model)}</b> <span>earliest ${fmtYM(o.earliest)} · most likely ${fmtYM(o.likely)} · latest ${fmtYM(o.latest)}</span><p>${escH(o.reasoning)}</p></div>`).join('')+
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
function crossover(floor){const road=collapse.builtRoadmap,log=Math.log10;const a=road[road.length-2],b=road[road.length-1];const m=(log(b.y)-log(a.y))/(b.x-a.x);return b.x+(log(floor)-log(b.y))/m;}
const linkIcon='<svg class="ic" viewBox="0 0 24 24"><path d="M10 13a5 5 0 007 0l2-2a5 5 0 00-7-7l-1 1"/><path d="M14 11a5 5 0 00-7 0l-2 2a5 5 0 007 7l1-1"/></svg>';

/* ============================ NAV + URL STATE ============================ */
let charted=false;let vendCharted=false;let _wideT=null;
function showView(v,fromPop){
  document.querySelectorAll('.view').forEach(s=>s.classList.toggle('active',s.id==='view-'+v));
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.v===v));
  if(v==='trends'&&!charted){drawCollapse();drawOutlook();charted=true;}
  if(v==='threats'&&!threatsCharted){drawVulnCluster();threatsCharted=true;}
  if(v==='plan'&&!planCharted){drawSizes();drawGantt();planCharted=true;}
  if(v==='vendors'&&!vendCharted){drawVendors();drawOrgs();vendCharted=true;}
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
  $('q_d').textContent=q.d;$('q_h').textContent=String(q.h).padStart(2,'0');$('q_m').textContent=String(q.m).padStart(2,'0');$('q_s').textContent=String(q.s).padStart(2,'0');
  $('n_d').textContent=n.d;$('n_h').textContent=String(n.h).padStart(2,'0');$('n_m').textContent=String(n.m).padStart(2,'0');$('n_s').textContent=String(n.s).padStart(2,'0');
  const len=Math.max(String(q.d).length,String(n.d).length);if(len!==lastLen){lastLen=len;fitDigits();}
  if(q.d!==lastDay){lastDay=q.d;$('srCountdown').textContent='Estimated Q-Day '+fmt(qTarget)+', about '+q.d.toLocaleString('en-GB')+' days away. NCSC deadline '+n.d.toLocaleString('en-GB')+' days away.';}
}
function setBuffer(){
  const gap=Math.round((qTarget-nTarget)/864e5),b=$('buffer');
  if(gap>=0){b.className='buffer pos';$('bufVal').textContent='+'+(gap/365).toFixed(1)+' yr';$('bufNote').textContent='Q-Day after the 2035 deadline — if 2035 is met.';}
  else{b.className='buffer neg';$('bufVal').textContent=(gap/365).toFixed(1)+' yr';$('bufNote').textContent='Q-Day BEFORE migration completes.';}
}

/* ============================ SCENARIO + MOSCA ============================ */
function buildScenario(){$('scenario').innerHTML=Object.entries(model.scenarios).map(([k,s])=>`<button class="sbtn" data-k="${k}" onclick="setScenario('${k}')">${s.label}</button>`).join('');}
function setScenario(k){
  scen=k;qTarget=new Date(model.scenarios[k].date);
  document.querySelectorAll('.sbtn').forEach(b=>b.classList.toggle('on',b.dataset.k===k));
  $('qScenarioLabel').textContent=model.scenarios[k].label;
  $('qDate').textContent=fmt(qTarget);$('scenText').textContent=model.scenarios[k].text;
  const zc=$('zChip');if(zc){const Z=model.scenarios[k].year-nowYear();zc.innerHTML='Z &#8776; <b>'+Z+' years</b> &#8212; this scenario puts Q-Day at <b>'+model.scenarios[k].year+'</b>';}
  setBuffer();tick();mosca();syncURL();
}
function mosca(){
  const X=+$('mX').value,Y=+$('mY').value,Z=model.scenarios[scen].year-nowYear();
  $('xOut').textContent=X+'y';$('yOut').textContent=Y+'y';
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
function saveAns(){try{sessionStorage.setItem('qday_assess',JSON.stringify(aAns));}catch(e){}}
function loadAns(){try{const s=sessionStorage.getItem('qday_assess');if(s){const o=JSON.parse(s);['exec','tech','auditor'].forEach(k=>{if(o&&o[k])aAns[k]=o[k];});}}catch(e){}}
function segId(k){return 'seg'+k[0].toUpperCase()+k.slice(1);}
function setAssess(m){aMode=m;['exec','tech','auditor'].forEach(k=>$(segId(k)).classList.toggle('on',k===m));$('aNote').textContent=aNotes[m];const pk=$('aPick');if(pk)pk.hidden=true;const s2=$('aStep2');if(s2)s2.hidden=false;buildAssess();scoreAssess();}
function buildAssess(){
  $('assessQs').innerHTML=assess[aMode].map((q,i)=>{const cur=aAns[aMode][i];const rec=recTopics[recMap[aMode][i]];const recHtml=rec?`<button class="reccall" aria-expanded="false" onclick="toggleRec(this)"><svg class="ic" viewBox="0 0 24 24"><path d="M4 5a2 2 0 012-2h10a2 2 0 012 2v14l-7-3-7 3z"/></svg>NCSC &amp; international guidance<svg class="ic chev" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></button><div class="recbody" hidden><p>${rec.t}</p><div class="reclinks">${rec.l.map(x=>`<a class="srclink" href="${x[1]}" target="_blank" rel="noopener">${linkIcon}${x[0]} ↗</a>`).join('')}</div></div>`:'';return `<div class="aq"><div class="qt"><span class="qn">${i+1}</span><span>${q.q}</span></div><div class="aopts">${q.o.map((o,j)=>`<button class="aopt${cur&&cur.j===j?' on':''}" onclick="pickAns(${i},${j},${o[1]})">${o[0]}</button>`).join('')}</div><div class="qwrow"><span class="qwlab">weight · ${q.dim==='shelf'?'sets X':q.dim==='ag'?'drives Y':'maturity only'}</span><input id="qwIn_${i}" type="range" min="0" max="200" value="${Math.round(qw(i)*100)}" oninput="setQW(${i},this.value)" aria-label="Weight of this question"><output id="qwOut_${i}">${fmtW(qw(i))}</output><button class="qwi" onclick="toggleQwExp(${i})" aria-label="Why this default weight" title="Why this default?">ⓘ</button><button class="qwi" onclick="resetQW1(${i})" aria-label="Reset this weight to its default" title="Reset to default">↺</button></div><div class="qwexp" id="qwExp_${i}" hidden>Default ${fmtW(q.dw||1)} — ${q.wr||''}</div>${recHtml}</div>`;}).join('');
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
  $('stack').innerHTML=model.components.map(c=>`<div class="comp" role="button" tabindex="0" aria-expanded="false" onclick="toggleCard(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleCard(this)}"><div class="ctop"><b>${c.name}</b><span class="pct">${c.pct}%</span></div><div class="met">${c.metric}</div><div class="track"><i style="width:${c.pct}%"></i></div><div class="more-btn">Tap for how it works, plain terms &amp; source<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg></div><div class="comp-more"><div class="lbl">Plain terms</div><div class="novice">${c.novice}</div><div class="lbl two">How it works <span class="badge ${c.conf}">${c.conf}</span></div><div class="detail">${c.detail}</div>${chk('model.json',`components[${model.components.indexOf(c)}].detail`)}<a class="srclink" href="${c.href}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${linkIcon}${c.srcLabel} ↗</a></div></div>`).join('');
  const pcts=model.components.map(c=>c.pct),sum=pcts.reduce((a,b)=>a+b,0),score=Math.round(sum/pcts.length);
  $('score').textContent=score+'%';$('ring').style.setProperty('--p',score);
  $('scoreCalc').innerHTML='The simple, unweighted mean of the six readiness values below \u2014 ('+pcts.join(' + ')+') \u00f7 '+pcts.length+' \u2248 '+score+'%. It is a rough orientation aid, not a measurement: a low score on any single long-pole (logical qubits, physical scale, depth) gates the whole attack, so the true picture is closer to the weakest links than to the average.';
}
function buildNodes(){$('nodes').innerHTML=model.ncsc.map((n,i)=>`<div class="node"><div class="yr">${n.year}</div><div class="ttl">${n.title}</div><div class="days" data-i="${i}">${daysTo(n.date).toLocaleString('en-GB')} days left</div><div class="act">${n.info}</div><div class="novice">${n.novice}</div><a class="srclink" href="${n.href}" target="_blank" rel="noopener">${linkIcon}${n.srcLabel} ↗</a></div>`).join('');}
function buildRegs(){$('regs').innerHTML=model.regulations.map(r=>`<div class="regcard"><div class="rtop"><span class="flag">${r.region}</span><span class="rbody">${r.body}</span></div>${r.milestones.map(m=>`<div class="milestone"><b>${m[0]}</b><span>${m[1]}</span></div>`).join('')}${r.href?`<a class="srclink" href="${r.href}" target="_blank" rel="noopener">${linkIcon}${r.srcLabel} ↗</a>`:`<div class="rsrc">${r.srcLabel}</div>`}</div>`).join('');}
function buildChangelog(){$('changelog').innerHTML=model.changelog.map(c=>`<div class="logitem"><time>${c.d}</time><span>${c.t} <a class="srclink" href="${c.u}" target="_blank" rel="noopener">${c.s} ↗</a></span></div>`).join('');}

/* ============================ THREATS ============================ */
function sevClass(c){return c>=9?'sevpill-crit':c>=7?'sevpill-high':'sevpill-med';}
function cardTog(el){const next=el.getAttribute('aria-expanded')==='true'?'false':'true';const top=el.offsetTop,par=el.parentElement;[...par.children].filter(k=>k.hasAttribute('aria-expanded')&&Math.abs(k.offsetTop-top)<2).forEach(k=>k.setAttribute('aria-expanded',next));}
function cardKey(e,el){if(e.key==='Enter'||e.key===' '){e.preventDefault();cardTog(el);}}
function buildCatFilter(){$('catFilter').innerHTML=Object.entries(catMeta).map(([k,m])=>`<button class="catchip" data-c="${k}" aria-pressed="true" title="Tap to show/hide" onclick="toggleCat('${k}')"><span class="dot" style="background:${m.color}"></span>${m.label}</button>`).join('')+Object.entries(akMeta).map(([k,m])=>`<button class="catchip${atkOff[k]?' off':''}" data-c="atk_${k}" aria-pressed="${!atkOff[k]}" title="Tap to show/hide" onclick="toggleCat('atk_${k}')"><span class="dot dia" style="background:${m.color}"></span>${m.label}</button>`).join('')
  +`<button class="catchip${volOff?' off':''}" data-c="vol" aria-pressed="${!volOff}" title="Illustrative annual-volume layer" onclick="toggleCat('vol')"><span class="dot" style="background:#ff8a3d;width:5px;height:5px"></span>Attack volume (annual)</button>`;}
function toggleCat(k){let off;if(k==='vol'){volOff=!volOff;off=volOff;const b=document.querySelector('.catchip[data-c="vol"]');if(b){b.classList.toggle('off',off);b.setAttribute('aria-pressed',String(!off));}drawVulnCluster();return;}if(k.indexOf('atk_')===0){const kk=k.slice(4);atkOff[kk]=!atkOff[kk];off=atkOff[kk];buildAttacks();}else{catOff[k]=!catOff[k];off=catOff[k];buildVulns();}const b=document.querySelector('.catchip[data-c="'+k+'"]');if(b){b.classList.toggle('off',off);b.setAttribute('aria-pressed',String(!off));}drawVulnCluster();}
function drawVulnCluster(){
  const svg=$('chartVuln');if(!svg)return;svg.innerHTML='';
  const W=540,H=340,L=42,R=18,T=18,B=52;
  const _minY=Math.min.apply(null,vulns.map(v=>v.year).concat(attacks.map(a=>a.year)));
  const _maxY=Math.max.apply(null,vulns.map(v=>v.year).concat(attacks.map(a=>a.year)));
  const x0=_minY-1,x1=Math.max(2025,_maxY),y0=3,y1=10.6;
  const wide=(typeof innerWidth==='number')&&innerWidth>=1200;_wideT=wide;
  const ink=cssvar('--ink')||'#e8f1ef';
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R),py=v=>T+(y1-v)/(y1-y0)*(H-T-B);
  const cF=cssvar('--faint'),bg=cssvar('--bg'),alert=cssvar('--alert');
  for(let v=4;v<=10;v++){const y=py(v);svg.appendChild(el('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'rgba(160,200,195,.08)','stroke-width':1}));svg.appendChild(el('text',{x:L-6,y:y+3.5,'text-anchor':'end',fill:cF,'font-family':'monospace','font-size':9},v));}
  (function(){const t0=x0+((x0%2)?1:0),a=[];for(let t=t0;t<=x1-1;t+=2)a.push(t);return a;})().forEach(t=>svg.appendChild(el('text',{x:px(t),y:H-B+18,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':9},t)));
  svg.appendChild(el('text',{x:L-34,y:T-5,fill:cF,'font-family':'monospace','font-size':9},'severity'));
  // vulnerabilities: circles sized by CVSS
  const byYear={};vulns.forEach(v=>{(byYear[v.year]=byYear[v.year]||[]).push(v);});
  vulns.forEach(v=>{
    if(catOff[v.cat])return;
    const grp=byYear[v.year],idx=grp.indexOf(v),n=grp.length,jx=(n>1?(idx-(n-1)/2)*8:0);
    const cx=px(v.year)+jx,cy=py(v.cvss),col=catMeta[v.cat].color,r=Math.max(3,3+(v.cvss-5)*0.9);
    svg.appendChild(el('circle',{cx,cy,r:r+4,fill:col,opacity:.13}));
    const c=el('circle',{cx,cy,r,fill:col,stroke:bg,'stroke-width':1.5,class:'pt',style:'cursor:pointer;pointer-events:all'});
    let tip='<b>'+v.name+'</b><br>'+v.cve+' \u00b7 '+v.year+'<br>CVSS '+v.cvss+(v.cvssNote?'*':'')+' \u00b7 '+catMeta[v.cat].label;
    if(wide)tip+='<br><span style="opacity:.85">'+v.affects+'</span><br><span style="opacity:.6">double-tap \u2192 full card</span>';
    c.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});c.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});c.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hideTip();});tapOpen(c,e=>showTip(svg,e,tip),e=>{hideTip();focusThreatCard('v',v.cve);});
    kbd(c,v.name+', '+v.cve+', CVSS '+v.cvss,e=>showTip(svg,e,tip));c.addEventListener('blur',hideTip);
    svg.appendChild(c);
    if(wide)svg.appendChild(el('text',{x:cx,y:cy-r-4,fill:ink,'font-family':'monospace','font-size':6.8,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},v.name.length>15?v.name.slice(0,14)+'\u2026':v.name));
  });
  // attacks: diamonds sized by impact
  if(!volOff){
    const rr=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
    Object.entries(ransomVolume).forEach(([yr,count])=>{
      const n=Math.round(count/VOL_PER_DOT),xc=px(+yr);
      for(let i=0;i<n;i++){
        const dx=(rr(+yr*97+i)-0.5)*14, dy=T+6+rr(+yr*13+i*7)*(H-T-B-12);
        svg.appendChild(el('circle',{cx:xc+dx,cy:dy,r:1.1,fill:'#ff8a3d',opacity:.45,style:'pointer-events:none'}));
      }
      const lab=count>=1000?(count/1000).toFixed(1).replace(/\.0$/,'')+'k':''+count;
      const lw=lab.length*4.2+6;
      svg.appendChild(el('rect',{x:xc-lw/2,y:T-11.5,width:lw,height:9,rx:4.5,fill:cssvar('--solid')||'#0d1417',opacity:.92,style:'pointer-events:none'}));
      svg.appendChild(el('text',{x:xc,y:T-4.5,fill:'#ff8a3d','font-family':'monospace','font-size':6.4,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},lab));
    });
  }
  {
    const byYa={};attacks.forEach(a=>{(byYa[a.year]=byYa[a.year]||[]).push(a);});
    attacks.forEach(a=>{
      if(atkOff[a.akind])return;
      const grp=byYa[a.year],idx=grp.indexOf(a),n=grp.length,jx=(n>1?(idx-(n-1)/2)*10:0)+6;
      const cx=px(a.year)+jx,cy=py(a.impactScore),s=Math.max(4,4+(a.impactScore-6)*1.3);
      const dia=(S)=>`${cx} ${cy-S} ${cx+S} ${cy} ${cx} ${cy+S} ${cx-S} ${cy}`;
      const akc=akMeta[a.akind].color;svg.appendChild(el('polygon',{points:dia(s+4),fill:akc,opacity:.14}));
      const d=el('polygon',{points:dia(s),fill:akc,stroke:bg,'stroke-width':1.5,class:'pt',style:'cursor:pointer;pointer-events:all'});
      let tip='<b>'+a.name+'</b><br>'+a.year+' \u00b7 '+a.attribution+'<br>impact '+a.impactScore.toFixed(1)+'/10 (editorial)';
      if(wide)tip+='<br><span style="opacity:.85">'+a.brand+'</span><br><span style="opacity:.6">double-tap \u2192 full card</span>';
      d.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});d.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});d.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hideTip();});tapOpen(d,e=>showTip(svg,e,tip),e=>{hideTip();focusThreatCard('a',a.name);});
      kbd(d,a.name+', '+a.year+', impact '+a.impactScore.toFixed(1),e=>showTip(svg,e,tip));d.addEventListener('blur',hideTip);
      svg.appendChild(d);
      if(wide)svg.appendChild(el('text',{x:cx,y:(idx%2?cy+s+11:cy-s-6),fill:akc,'font-family':'monospace','font-size':6.8,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},a.name.length>15?a.name.slice(0,14)+'\u2026':a.name));
    });
  }
}
function buildVulns(){
  $('vulnList').innerHTML=vulns.filter(v=>!catOff[v.cat]).map(v=>{const col=catMeta[v.cat].color;return `<div class="vuln" role="button" tabindex="0" aria-expanded="false" data-k="${v.cve}" style="border-left-color:${col}" onclick="cardTog(this)" onkeydown="cardKey(event,this)"><div class="vtop"><span class="vname">${v.name}</span><span class="sev ${sevClass(v.cvss)}">${v.cvss}</span></div><div class="cve">${v.cve} · ${v.year}</div><div class="cat" style="color:${col}">${catMeta[v.cat].label}</div><div class="more-btn">Tap for detail &amp; source<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg></div><div class="vmore"><div class="vaff">Affects: ${v.affects}</div>${chk('vulns.json',`[${vulns.indexOf(v)}].affects`)}<div class="vdesc2">${v.desc}</div>${chk('vulns.json',`[${vulns.indexOf(v)}].desc`)}<div class="vfix"><span class="fixlbl">✓ Fix / mitigation</span>${v.fix}</div><a class="srclink" href="${v.url}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${linkIcon}${v.src} ↗</a>${v.cvssNote?`<div class="vhint">${v.cvssNote}</div>`:''}<button class="backg" onclick="backToGraph(event)">↑ Back to graph</button></div></div>`;}).join('');
}
function buildAttacks(){
  $('attackList').innerHTML=attacks.filter(a=>!atkOff[a.akind]).map(a=>`<div class="atk" role="button" tabindex="0" aria-expanded="false" data-k="${a.name}" onclick="cardTog(this)" onkeydown="cardKey(event,this)"><div class="atop"><span class="aname">${a.name}</span><span class="ayear">${a.year}</span></div><span class="atype">${a.type}</span><div class="arow"><b>Target:</b> ${a.brand}</div><div class="arow"><b>Attribution:</b> ${a.attribution}</div><div class="more-btn">Tap for method, impact &amp; source<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg></div><div class="amore"><div class="arow"><b>Method:</b> ${a.method}</div>${chk('attacks.json',`[${attacks.indexOf(a)}].method`)}<div class="arow"><b>Impact:</b> ${a.impact}</div>${chk('attacks.json',`[${attacks.indexOf(a)}].impact`)}<div class="arow prevent"><b>✓ Prevented by:</b> ${a.prevented}</div><a class="srclink" href="${a.url}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${linkIcon}${a.src} ↗</a><button class="backg" onclick="backToGraph(event)">↑ Back to graph</button></div></div>`).join('');
}
function drawSizes(){
  const svg=$('chartSizes');if(!svg)return;svg.innerHTML='';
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
  box.innerHTML=`<button class="cox" onclick="closeCallout('sizeInfo')" aria-label="Close">×</button><div class="siname">${d.name} <span class="sistd ${d.pqc?'pq':'cl'}">${d.std}</span> <span class="sibytes">${(d.approx?'~':'')+d.bytes.toLocaleString('en-GB')} bytes</span></div><div class="silbl">What it is</div><div class="sitext">${d.what}</div><div class="silbl">In plain terms</div><div class="sitext">${d.lay}</div><a class="srclink" href="${d.url}" target="_blank" rel="noopener" style="margin-top:10px">${linkIcon}NIST PQC (FIPS 203/204/205) ↗</a>`;
  box.hidden=false;_coAt=Date.now();placeCallout(box,e);
}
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
function showVendInfo(name){
  const v=vendors.find(x=>x.n===name);if(!v)return;const box=$('vendInfo');if(!box)return;
  const col=vendSectors[v.sec].color;
  const bars=v.s.map((sc,i)=>`<div class="vsrow"><span class="vslbl">${sublabels[i]}</span><span class="vsbar"><i style="width:${Math.round(sc/submax[i]*100)}%;background:${col}"></i></span><span class="vsval">${sc}</span></div>`).join('');
  const evd=v.ev.map(e=>`<a class="srclink" href="${e[1]}" target="_blank" rel="noopener">${linkIcon}${e[0]} \u2197</a>`).join('');
  box.innerHTML=`<button class="cox" onclick="closeCallout('vendInfo')" aria-label="Close">\u00d7</button>
  <div class="siname">${v.n} <span class="sistd" style="border-color:${col};color:${col}">${vendSectors[v.sec].label}</span> <span class="sibytes">${v.score}/100 \u00b7 ${v.tier}</span></div>
  <div class="vsub">${bars}</div>
  <div class="silbl">Rationale (AI analysis \u2014 unverified)</div><div class="sitext">${v.why}</div>
  <div class="silbl">Products in scope</div><div class="sitext">${v.prod}</div>${chk('vendors.json',`[${vendors.indexOf(v)}].prod`)}
  <div class="silbl">Cryptographic situation</div><div class="sitext">${v.crypto}</div>${chk('vendors.json',`[${vendors.indexOf(v)}].crypto`)}
  <div class="silbl">Evidence \u00b7 confidence: ${v.conf}</div><div class="vevd">${evd}</div>
  <div class="vfoot">AI-scored from the linked public sources, Jul 2026 \u00b7 not independently verified \u00b7 not procurement advice \u00b7 methodology under \u24D8</div>`;
  box.hidden=false;try{box.scrollIntoView({behavior:'smooth',block:'nearest'});}catch(e){}
}
function vendorCSV(){
  const esc=s=>'"'+String(s).replace(/"/g,'""')+'"';
  const head=['Vendor','Sector','Score','Tier','Confidence','PQC adoption /30','Guidance /20','Hygiene /20','Research /15','Ecosystem /15','Rationale','Products','Crypto situation','Evidence URLs'];
  const rows=vendors.map(v=>[v.n,vendSectors[v.sec].label,v.score,v.tier,v.conf,v.s[0],v.s[1],v.s[2],v.s[3],v.s[4],v.why,v.prod,v.crypto,v.ev.map(e=>e[1]).join(' ')].map(esc).join(','));
  const csv='\uFEFF'+head.map(esc).join(',')+'\n'+rows.join('\n')+'\n"AI analysis, Jul 2026 - NOT independently verified. Not procurement advice."';
  try{const b=new Blob([csv],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='qday-vendor-crypto-analysis.csv';document.body.appendChild(a);a.click();a.remove();}catch(e){}
}
function drawGantt(){
  const svg=$('chartGantt');if(!svg)return;svg.innerHTML='';
  const W=540,L=66,R=16,T=16,B=30,rowH=34,x0=2024,x1=2042;
  const H=T+B+gantt.length*rowH;svg.setAttribute('viewBox','0 0 '+W+' '+H);
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R);
  const cF=cssvar('--faint'),cD=cssvar('--defence'),cD2=cssvar('--defence-2'),cT=cssvar('--threat'),cT2=cssvar('--threat-2'),cInk=cssvar('--ink'),bg=cssvar('--bg');
  // Q-Day window band 2036-2041
  svg.appendChild(el('rect',{x:px(2036),y:T,width:px(2041)-px(2036),height:H-T-B,fill:'rgba(255,158,61,.10)',stroke:'rgba(255,158,61,.3)','stroke-width':1,style:'pointer-events:none'}));
  svg.appendChild(el('text',{x:(px(2036)+px(2041))/2,y:H-B+16,'text-anchor':'middle',fill:cT2,'font-family':'monospace','font-size':8.5},'Q-Day'));
  // today line
  svg.appendChild(el('line',{x1:px(2026),y1:T,x2:px(2026),y2:H-B,stroke:cD2,'stroke-width':1,'stroke-dasharray':'3 3',opacity:.6}));
  svg.appendChild(el('text',{x:px(2026),y:T-4,'text-anchor':'middle',fill:cD2,'font-family':'monospace','font-size':8},'now'));
  [2024,2028,2032,2036,2040].forEach(t=>svg.appendChild(el('text',{x:px(t),y:H-B+16,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':9},t)));
  gantt.forEach((g,i)=>{
    const y=T+i*rowH+rowH/2;
    svg.appendChild(el('text',{x:L-8,y:y-1,'text-anchor':'end',fill:cInk,'font-family':'monospace','font-size':10,'font-weight':700},g.region));
    svg.appendChild(el('text',{x:L-8,y:y+9,'text-anchor':'end',fill:cF,'font-family':'monospace','font-size':7.5},g.body.length>16?g.body.slice(0,15)+'…':g.body));
    svg.appendChild(el('rect',{x:px(g.start),y:y-4,width:Math.max(3,px(g.end)-px(g.start)),height:8,rx:4,fill:cD,opacity:.32}));
    g.marks.forEach(m=>{
      const cx=px(m.y);
      const tip='<b>'+g.region+' · '+m.y+'</b><br>'+m.l+'<br><span style="opacity:.7">tap for detail</span>';
      const halo=el('circle',{cx,cy:y,r:13,fill:'transparent',style:'cursor:pointer;pointer-events:all'});
      const dot=el('circle',{cx,cy:y,r:5,fill:cT,stroke:bg,'stroke-width':1.4,style:'cursor:pointer;pointer-events:all'});
      [halo,dot].forEach(t=>{
        t.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});
        t.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,tip);});
        t.addEventListener('pointerleave',hideTip);
        tapOpen(t,e=>{hideTip();showGanttInfo(g,m,e);});
      });
      kbd(dot,g.region+' '+m.y+': '+m.l+' — open detail',e=>{hideTip();showGanttInfo(g,m,e);});
      svg.appendChild(halo);svg.appendChild(dot);
    });
    svg.appendChild(el('text',{x:px(g.end)+7,y:y+3,fill:cT2,'font-family':'monospace','font-size':8.5,'font-weight':700},g.marks[g.marks.length-1].y));
  });
}
let _coAt=0;
function showGanttInfo(g,m,e){
  const box=$('ganttInfo');if(!box)return;
  const link=g.url?`<a class="srclink" href="${g.url}" target="_blank" rel="noopener" style="margin-top:9px">${linkIcon}${g.region} source ↗</a>`:'<div class="vhint" style="margin-top:8px">No public link for this row — see Methodology &amp; sources.</div>';
  box.innerHTML=`<button class="cox" onclick="closeCallout('ganttInfo')" aria-label="Close">×</button><div class="siname">${g.region} · ${m.y} <span class="sistd pq">${g.body}</span></div><div class="silbl">${m.l}</div><div class="sitext">${m.d}</div>${link}`;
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
  const list=$(kind==='v'?'vulnList':'attackList');if(!list)return;
  const card=[...list.children].find(c=>c.dataset&&c.dataset.k===key);if(!card)return;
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
  const svg=$('chartCollapse');svg.innerHTML='';
  const W=540,H=330,L=46,R=24,T=22,B=46,yBot=0,yTop=9,log=Math.log10;
  const floor=model.targets[tgt].floor;
  const req=collapse.required.slice();if(tgt==='ecc')req.push({x:2026,y:5e5,ev:'Google 2026: ECC-256 ~500k physical (~1,200 logical)'});
  const rep=collapse.builtReported,road=collapse.builtRoadmap,vend=collapse.vendors;
  const xstar=crossover(floor),ystar=floor,yr=Math.round(xstar);
  const x0=2012,x1=Math.max(2044,Math.ceil(xstar)+3);
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R),py=ly=>T+(yTop-ly)/(yTop-yBot)*(H-T-B);
  const cT=cssvar('--threat'),cT2=cssvar('--threat-2'),cD=cssvar('--defence'),cD2=cssvar('--defence-2'),cInk=cssvar('--ink'),cF=cssvar('--faint');
  const optY=Math.min(...vend.map(v=>v.y)),conY=Math.max(...vend.map(v=>v.y));
  // scenario window band
  svg.appendChild(el('rect',{x:px(2036),y:T,width:px(2041)-px(2036),height:H-T-B,fill:'rgba(255,158,61,.08)',stroke:'rgba(255,158,61,.25)','stroke-width':1}));
  svg.appendChild(el('text',{x:(px(2036)+px(2041))/2,y:T-7,'text-anchor':'middle',fill:cT2,'font-family':'monospace','font-size':9.5,'font-weight':600},'scenario window'));
  // gridlines
  const lab={0:'1',3:'1K',6:'1M',9:'1B'};
  for(let ex=yBot;ex<=yTop;ex++){const y=py(ex);svg.appendChild(el('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'rgba(160,200,195,.09)','stroke-width':1}));if(lab[ex]!=null)svg.appendChild(el('text',{x:L-7,y:y+3.5,'text-anchor':'end',fill:cF,'font-family':'monospace','font-size':10},lab[ex]));}
  [2015,2020,2025,2030,2035,2040].filter(t=>t<=x1).forEach(t=>svg.appendChild(el('text',{x:px(t),y:H-B+19,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':10},t)));
  function poly(pts,color,dashed){let d='';pts.forEach((p,i)=>{d+=(i?'L':'M')+px(p.x)+' '+py(log(p.y))+' ';});const at={d,fill:'none',stroke:color,'stroke-width':2.3,'stroke-linejoin':'round','stroke-linecap':'round'};if(dashed)at['stroke-dasharray']='5 4';svg.appendChild(el('path',at));}
  // required descent + floor
  poly(req,cT,false);
  svg.appendChild(el('line',{x1:px(req[req.length-1].x),y1:py(log(floor)),x2:px(x1),y2:py(log(floor)),stroke:cT,'stroke-width':2,'stroke-dasharray':'5 4',opacity:.8}));
  svg.appendChild(el('text',{x:px(x1)-2,y:py(log(floor))-6,'text-anchor':'end',fill:cT2,'font-family':'monospace','font-size':9.5},floor>=1e6?'~1M floor':'~500k floor'));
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
  req.forEach(p=>addPt(svg,px(p.x),py(log(p.y)),3.2,cT,'<b>'+p.x+'</b><br>'+p.ev));
  rep.forEach(p=>addPt(svg,px(p.x),py(log(p.y)),2.9,cD,'<b>'+p.x+'</b><br>'+p.ev));
  road.slice(1).forEach(p=>addPt(svg,px(p.x),py(log(p.y)),2.9,cD,'<b>'+p.x+'</b><br>'+p.ev));
  // labels
  svg.appendChild(el('text',{x:px(req[0].x)+3,y:py(log(req[0].y))-8,fill:cT2,'font-family':'monospace','font-size':10,'font-weight':600},'required'));
  svg.appendChild(el('text',{x:px(rep[0].x)+3,y:py(log(rep[0].y))+14,fill:cD2,'font-family':'monospace','font-size':10,'font-weight':600},'built'));
  applyTargetText(yr);
}
function drawOutlook(){
  const svg=$('chartOutlook');svg.innerHTML='';
  const W=540,H=330,L=44,R=20,T=20,B=54,x0=2022,x1=2045;
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R),py=v=>T+(100-v)/100*(H-T-B);
  const cT=cssvar('--threat'),cT2=cssvar('--threat-2'),cD=cssvar('--defence'),cD2=cssvar('--defence-2'),cInk=cssvar('--ink'),cF=cssvar('--faint');
  for(let v=0;v<=100;v+=25){const y=py(v);svg.appendChild(el('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'rgba(160,200,195,.09)','stroke-width':1}));svg.appendChild(el('text',{x:L-8,y:y+3.5,'text-anchor':'end',fill:cF,'font-family':'monospace','font-size':10},v+'%'));}
  [2025,2030,2035,2040,2044].forEach(t=>svg.appendChild(el('text',{x:px(t),y:H-B+19,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':10},t)));
  // 10-yr range bars
  outlook.forEach(o=>{const cx=px(+o.yr),yt=py(o.hi),h=py(o.lo)-py(o.hi);svg.appendChild(el('rect',{x:cx-9,y:yt,width:18,height:h,rx:4,fill:cT}));svg.appendChild(el('text',{x:cx,y:yt-6,'text-anchor':'middle',fill:cInk,'font-family':'monospace','font-size':10,'font-weight':600},o.lo+'\u2013'+o.hi));svg.appendChild(el('text',{x:cx,y:H-B+33,'text-anchor':'middle',fill:cF,'font-family':'monospace','font-size':9},o.yr));});
  // cumulative curve
  let d='';griCurve.forEach((g,i)=>{d+=(i?'L':'M')+px(g.y)+' '+py(g.p)+' ';});
  svg.appendChild(el('path',{d,fill:'none',stroke:cD,'stroke-width':2.3,'stroke-linejoin':'round'}));
  svg.appendChild(el('line',{x1:L,y1:py(50),x2:W-R,y2:py(50),stroke:cD2,'stroke-width':1,'stroke-dasharray':'2 4',opacity:.5}));
  griCurve.forEach(g=>{addPt(svg,px(g.y),py(g.p),3.2,cD2,'<b>'+g.p+'% by '+g.y+'</b><br>GRI 2024 survey: cumulative P(CRQC)');svg.appendChild(el('text',{x:px(g.y),y:py(g.p)-9,'text-anchor':'middle',fill:cD2,'font-family':'monospace','font-size':9},g.p+'%'));});
}

/* ============================ TARGET TOGGLE ============================ */
function applyTargetText(yr){
  document.querySelectorAll('.seg button').forEach(b=>b.classList.remove('on'));
  ($('seg'+(tgt==='ecc'?'Ecc':'Rsa'))||{}).classList&&$('seg'+(tgt==='ecc'?'Ecc':'Rsa')).classList.add('on');
  $('tgtName').textContent=model.targets[tgt].label;
  const y=yr||Math.round(crossover(model.targets[tgt].floor));
  $('tkText').innerHTML=tgt==='ecc'
    ?('ECC-256 needs ~half the qubits of RSA-2048 (~500k physical, Google 2026), so built meets required around <b>~'+y+'</b> \u2014 about a year before RSA. ECC underpins most TLS, SSH and signatures, making it the nearer practical threat. Vendors project reaching this scale as early as 2028\u20132030.')
    :('Holding the requirement at Gidney\u2019s ~1M floor and scaling IBM\u2019s roadmap (Starling ~10k in 2029, Blue Jay ~100k in 2033), the lines cross around <b>~'+y+'</b> \u2014 inside the 2036\u20132041 expert window. Vendors (PsiQuantum, IonQ, Google) project reaching ~1M as early as 2028\u20132030, so the range spans ~2028\u20132037.');
}
function setTarget(t){tgt=t;if(charted)drawCollapse();else applyTargetText();syncURL();}

/* ============================ SHARE + LINK ============================ */
function shareCard(){
  try{
    const s=model.scenarios[scen],yr=Math.round(crossover(model.targets[tgt].floor)),gap=((qTarget-nTarget)/864e5/365).toFixed(1);
    const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='1200' height='630'><rect width='1200' height='630' fill='#080c0e'/><rect x='0' y='0' width='1200' height='8' fill='#ff9e3d'/><text x='64' y='120' fill='#8fa1a3' font-family='monospace' font-size='26'>Q-DAY OBSERVATORY</text><text x='64' y='215' fill='#eef4f2' font-family='monospace' font-size='58' font-weight='700'>Est. Q-Day: ${fmt(s.date)}</text><text x='64' y='275' fill='#ffd08a' font-family='monospace' font-size='30'>${s.label} scenario</text><text x='64' y='380' fill='#46d4c4' font-family='monospace' font-size='40' font-weight='700'>Headroom vs 2035: ${gap>=0?'+':''}${gap} yr</text><text x='64' y='445' fill='#a6efe6' font-family='monospace' font-size='28'>Chart crossover (${model.targets[tgt].label}): ~${yr}</text><text x='64' y='555' fill='#5d6e70' font-family='monospace' font-size='22'>Built from verified public sources - estimates, not predictions - views are the author's own</text></svg>`;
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

function showDemo(){$('wvidBtn').hidden=true;$('wvidWrap').hidden=false;const v=$('wvid');
  const err=()=>{$('wvidErr').hidden=false;};
  v.addEventListener('error',err);const s=$('wvidSrc');if(s)s.addEventListener('error',err);
  try{v.load();const p=v.play();if(p&&p.catch)p.catch(()=>{});}catch(e){err();}}
function closeWelcome(){$('welcome').classList.remove('open');const v=$('wvid');if(v&&!v.paused){try{v.pause();}catch(e){}}}
const vendOff={};
vendors.forEach(v=>{v.score=v.s.reduce((a,b)=>a+b,0);v.tier=v.score>=75?'Leading':v.score>=50?'Advancing':v.score>=30?'Emerging':'Lagging';});
const panes={
  author:()=>`<h2>Feedback &amp; more from the author</h2><p>This observatory is a personal project \u2014 thoughts, corrections and challenge are all gratefully received.</p>
<div class="wmore" style="margin-top:14px">
  <a class="wcard" href="https://www.linkedin.com/in/stuart-okin-b37ab69" target="_blank" rel="noopener"><b>Feedback welcome \u2014 connect on LinkedIn</b><span>The best route for comments, corrections and conversation.</span></a>
  <a class="wcard" href="https://www.linkedin.com/pulse/ai-finding-zero-day-bugs-fast-stuart-okin-khv1e/" target="_blank" rel="noopener"><b>AI is finding zero-day bugs \u2014 fast</b><span>How AI-assisted research is rewriting vulnerability discovery.</span></a>
  <a class="wcard" href="https://www.linkedin.com/pulse/mapping-ai-governance-standards-stuart-okin-w8oqe/" target="_blank" rel="noopener"><b>Mapping AI governance &amp; standards</b><span>Making sense of the UK and international AI governance landscape.</span></a>
  <a class="wcard" href="https://www.linkedin.com/pulse/ai-models-learn-basics-decide-ecosystem-you-need-understand-okin-od7he" target="_blank" rel="noopener"><b>AI models \u2014 learn the basics, decide your ecosystem</b><span>Understand how to secure AI, align with standards and regulation, and plan the business change.</span></a>
</div><p style="margin-top:16px;color:var(--faint)">Written in a personal capacity; views are the author\u2019s own.</p>`,
  applog:()=>`<h2>Change log</h2><p>How this observatory has evolved. Built iteratively with AI assistance; every data addition carries its source link in situ.</p>
<div class="chglist">
<p><b>16 Jul 2026</b> \u2014 Research sweep: IBM 2026 roadmap milestones and error-correction advances (Trends, Stack); US federal implementation wave incl. the FIPS 140-2 sunset (Plan); SimpleHelp corrected to CVE-2026-48558 / CVSS 10.0, attested-TLS relay flaw, U-Boot verified-boot flaws, wolfSSL PQC-path weaknesses, and JadePuffer \u2014 the first documented autonomous LLM-run ransomware intrusion (Threats); STMicroelectronics ST54M mobile PQC silicon (Readiness); nine glossary terms; this change log.</p>
<p><b>5 Jul 2026</b> \u2014 Microsoft pulls its PQC deadline to 2029 and Cloudflare follows (Trends); SimpleHelp OIDC bypass added; LG Uplus joins end-user readiness; automation kit published alongside the app.</p>
<p><b>4 Jul 2026</b> \u2014 Tour rebuilt with demo video, author links and responsive header/footer; Mosca &amp; questionnaire UI redesign with per-question weighting, rationale and resets; Learn tab becomes an eight-step accordion journey with sticky lesson headers.</p>
<p><b>3 Jul 2026</b> \u2014 Learn tab added (RSA/ECC interactives, FIPS explainers, guidance constellation, practice cycle, key-management commonality); Executive Order 14412 lands in Plan; Mosca paper &amp; talks linked; end-user organisation readiness chart joins the renamed Readiness tab.</p>
<p><b>2 Jul 2026</b> \u2014 Threats expands to layered attacks (crypto / HNDL / ransomware) with the annual-volume visual; FortiBleed, Salt Typhoon and seventeen major ransomware incidents added; 37-vendor capability chart; acronym glossary under this menu.</p>
<p><b>Jun 2026</b> \u2014 Foundation: dual countdown clocks with scenario ranges, qubit trend intersection charts, capability stack, global deadline planner, cryptographic vulnerability landscape, Mosca self-assessment for three personas.</p>
</div><p style="margin-top:14px;color:var(--faint)">Data last checked ${CHECKED}. For sourcing standards see Methodology.</p>`,
  menu:()=>`<h2>Reference & sources</h2><p>Background, evidence, methodology and links — kept off the main screens to stay compact.</p><div class="menu"><a href="#" onclick="open_('methodology');return false;">Methodology & assumptions ↗</a><a href="#" onclick="open_('estimate');return false;">Estimate basis ↗</a><a href="#" onclick="open_('evidence');return false;">Verified evidence ↗</a><a href="#" onclick="open_('hndl');return false;">Why this matters now ↗</a><a href="#" onclick="open_('glossary');return false;">Glossary of acronyms ↗</a><a href="#" onclick="open_('applog');return false;">Change log ↗</a><a href="#" onclick="open_('sources');return false;">All sources ↗</a><a href="#" onclick="close_();window.print();return false;">Save as PDF / print ↗</a><a href="#" onclick="close_();showWelcome();return false;">Take the tour ↗</a></div><p style="margin-top:18px;color:var(--faint)">Planning anchors, not forecasts. No trackers or analytics. No policy position is expressed or implied. UK English · last checked ${CHECKED} · views are the author's own.</p>`,
  glossary:()=>`<h2>Glossary</h2><p>Every acronym used in this app, in plain terms. UK English throughout.</p><div class="gloss">${glossaryTerms.map(t=>`<div class="gl"><b>${t[0]}</b><span>${t[1]}</span></div>`).join('')}</div>`,
  vmeth:()=>`<h2>Vendor analysis — methodology</h2>
  <p><b>What this is:</b> an AI-generated comparative analysis, produced July 2026 from the public sources linked on each vendor card. It has <b>not been independently verified</b>, is a point-in-time snapshot, and is not procurement advice or a regulatory view.</p>
  <p><b>Scoring (0–100):</b> five weighted components. <b>PQC adoption (30)</b> — shipping FIPS 203/204/205 or hybrid PQC in generally available products scores highest; previews and roadmaps score partially; nothing found scores near zero. <b>Migration guidance (20)</b> — existence, currency and quality of public customer migration guidance aligned to NIST/NCSC deprecation timelines. <b>Deprecated-crypto hygiene (20)</b> — starts full and is marked down for continued reliance on deprecated algorithms/protocols in current lines, very long legacy tails, or documented cryptographic-control failures (e.g. signing-key incidents). <b>Research (15)</b> — co-authorship of the NIST standards, peer-reviewed papers, or substantial published research. <b>Ecosystem (15)</b> — open-source libraries, validated PQC hardware roots of trust, IETF/standards work and partner enablement.</p>
  <p><b>Tiers:</b> Leading ≥75 · Advancing 50–74 · Emerging 30–49 · Lagging &lt;30.</p>
  <p><b>Confidence:</b> High = scored mainly from vendor primary sources verified in this analysis; Medium = mix of primary and reputable secondary; Low = thin public evidence — several OT entries score low partly through <i>absence of evidence</i>, which is flagged on their cards.</p>
  <p><b>Limitations:</b> vendor selection (${vendors.length} major IT/OT vendors) is illustrative, not exhaustive; sub-scores involve judgement; deprecated-algorithm findings reflect public reporting, not product audits; and vendors move quickly — treat every score as a hypothesis to check against the linked evidence.</p>
  <div class="controls" style="margin-top:14px"><button class="disc" onclick="vendorCSV()"><svg class="ic" viewBox="0 0 24 24"><path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7"/><path d="M12 16V3M8 12l4 4 4-4"/></svg>Export analysis as CSV</button></div>
  <p style="margin-top:14px;color:var(--faint)">CSV includes all scores, sub-scores, rationale and evidence URLs, with the unverified-AI-analysis caveat embedded.</p>`,
  methodology:()=>`<h2>Methodology & assumptions</h2><h3>The clocks</h3><p>Q-Day scenarios are anchored to the GRI 2025 expert window (10–15 years): Aggressive 2036, Source-weighted 2038, Cautious 2041. The defence clock is the NCSC 2035 deadline. Headroom = Q-Day − 2035.</p><h3>The crossover chart</h3><p>Required qubits are held at the best published floor — Gidney 2025 (~1M for RSA-2048) and Google 2026 (~500k for ECC-256); no source projects lower, so holding flat is conservative. Built follows IBM's published roadmap (Starling ~10k / 2029; Blue Jay ~100k / 2033), extrapolated on its own 2029→2033 slope to the floor. Crossover ≈ 2037 (RSA) / ~2036 (ECC). The vendor range marks when PsiQuantum, Google, IonQ and IBM project reaching ~1M physical qubits (2028–2037); these are aspirational and historically slip.</p><h3>Readiness score</h3><p>Unweighted mean of six component percentages — an orientation aid, not a measurement.</p><h3>Mosca test</h3><p>X (data shelf-life) + Y (migration time) vs Z (years to the selected scenario's Q-Day). If X+Y &gt; Z you are already exposed. Illustrative.</p><h3>Limits</h3><p>Raw qubit counts are not a running attack; roadmaps slip; expert surveys carry wide uncertainty. Everything here is a planning aid, not a forecast, and the views are the author's own.</p>`,
  estimate:()=>`<h2>How the Q-Day clock is set</h2><p class="warn">A planning estimate for a CRQC able to threaten RSA/ECC at scale — not a claim that a named machine breaks encryption on that exact date.</p><table><tr><th>Scenario</th><th>Date</th><th>Basis</th></tr>${Object.values(model.scenarios).map(s=>`<tr><td><b>${s.label}</b></td><td>${fmt(s.date)}</td><td>${s.text}</td></tr>`).join('')}</table>`,
  evidence:()=>`<h2>Verified evidence</h2><p>Each datapoint links to its primary or peer-reviewed source.</p><table><tr><th>Area</th><th>Datapoint & source</th><th>Reading</th></tr><tr><td><b>Error correction</b></td><td>Willow: below-threshold; d=7; 0.143%/cycle; \u039b=2.14; 2.4\u00d7 break-even.<br><a href="https://www.nature.com/articles/s41586-024-08449-y" target="_blank" rel="noopener">Nature 2024 \u2197</a></td><td>Improves with code distance — not yet CRQC scale.</td></tr><tr><td><b>Gate fidelity</b></td><td>Helios: 99.9975% single, 99.921% two-qubit; Nature + Sandia.<br><a href="https://phys.org/news/2026-06-helios-quantum-tops-fidelity-qubit.html" target="_blank" rel="noopener">Nature / Sandia \u2197</a></td><td>Best-in-class gates — one layer of the stack.</td></tr><tr><td><b>Logical qubits</b></td><td>Quantinuum: 48 (Nov 2025), 94 (Mar 2026).<br><a href="https://www.quantinuum.com/blog/introducing-helios-the-most-accurate-quantum-computer-in-the-world" target="_blank" rel="noopener">Quantinuum \u2197</a></td><td>Far below the thousands cited for RSA-2048.</td></tr><tr><td><b>RSA estimate</b></td><td>Gidney 2025: <1M physical (was 20M in 2019).<br><a href="https://arxiv.org/abs/2505.15917" target="_blank" rel="noopener">Gidney 2025 \u2197</a></td><td>~3 orders above today's hardware.</td></tr><tr><td><b>ECC estimate</b></td><td>Google 2026: ECC-256 ~500k physical (~half of RSA).<br><a href="https://physicsworld.com/a/new-findings-shorten-the-road-to-cryptographically-relevant-quantum-computers/" target="_blank" rel="noopener">Physics World \u2197</a></td><td>The nearer target — underpins most TLS/SSH.</td></tr><tr><td><b>Roadmap</b></td><td>IBM Starling ~10k (2029); Blue Jay ~100k (2033).<br><a href="https://www.ibm.com/quantum/blog/large-scale-ftqc" target="_blank" rel="noopener">IBM roadmap \u2197</a></td><td>Scaling toward the ~1M requirement mid-2030s.</td></tr><tr><td><b>Standards</b></td><td>NIST FIPS 203/204/205 (Aug 2024); HQC (Mar 2025).<br><a href="https://csrc.nist.gov/projects/post-quantum-cryptography" target="_blank" rel="noopener">NIST PQC \u2197</a></td><td>The algorithms to migrate to already exist.</td></tr></table>`,
  hndl:()=>`<h2>Why the deadline is really now</h2><p class="warn">Harvest now, decrypt later (HNDL): an adversary records encrypted traffic today and waits. Once a CRQC exists, anything protected by RSA/ECC captured earlier can be decrypted retroactively.</p><h3>In practice</h3><p>For data with a long confidentiality lifetime — health records, legal and financial archives, state secrets, long-lived credentials and roots of trust — the meaningful deadline is when the data is first transmitted or stored. If it must stay secret for ten years, it needs quantum-safe protection now.</p><h3>ECC vs RSA</h3><p>ECC-256 underpins most TLS, SSH and modern signatures and needs fewer quantum resources than RSA-2048, so for many estates ECC is the nearer threat.</p>`,
  sources:()=>`<h2>Sources</h2>${chkSummary()}<p>All free to access; primary or peer-reviewed where possible.</p>${model.sources.map(s=>`<p><a href="${s.u}" target="_blank" rel="noopener">${s.t} \u2197</a><br><span style="color:var(--faint)">${s.d}</span></p>`).join('')}`
};
function open_(k){$('paneBody').innerHTML=(panes[k]||panes.sources)();$('drawer').classList.add('open');document.body.style.overflow='hidden';}
function close_(){$('drawer').classList.remove('open');document.body.style.overflow='';}
function toggleHmenu(e){if(e){e.stopPropagation();}const m=$('hmenu'),b=$('menuBtn');const willOpen=m.hidden;m.hidden=!willOpen;b.setAttribute('aria-expanded',willOpen?'true':'false');}
function hmenuAct(a){const m=$('hmenu'),b=$('menuBtn');m.hidden=true;b.setAttribute('aria-expanded','false');if(a==='tour'){showWelcome();}else if(a==='intro'){openIntro();}else if(a==='share')shareCard();else if(a==='copy')copyLink();else if(a==='gloss')open_('glossary');else if(a==='applog')open_('applog');else if(a==='author')open_('author');else if(a==='ref')open_('menu');}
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
  if(n===0)o.innerHTML='N = a 617-digit number (2,048 bits) \u2014 the real thing.';
  else o.innerHTML='N = '+n.toLocaleString('en-GB')+'. Two secret primes multiply to make it \u2014 which two?';}
function rsaFactor(){const o=$('rsaOut');if(_rsaN===null)return;
  if(_rsaN===15)o.innerHTML='<b>15 = 3 \u00d7 5</b> \u2014 instant. Small numbers give the game away, which is why real keys are enormous.';
  else if(_rsaN===3233)o.innerHTML='<b>3,233 = 53 \u00d7 61</b> \u2014 a computer finds this in microseconds; you\u2019d take a while with paper. Every extra digit multiplies the effort.';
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
  const rows=[['ECDSA P-256 signature',64,'#46d4c4'],['RSA-2048 signature',256,'#46d4c4'],['ML-KEM-768 public key',1184,'#ff9e3d'],['ML-DSA-65 signature',3309,'#ff9e3d'],['SLH-DSA-128s signature',7856,'#ff5a5f']];
  const max=Math.log10(7856);
  el2.innerHTML=rows.map(r=>{const w=Math.max(6,Math.log10(r[1])/max*100);
    return `<div class="sbrow"><span class="sblab">${r[0]}</span><span class="sbtrack"><i style="width:${w.toFixed(1)}%;background:${r[2]}"></i></span><span class="sbval">${r[1].toLocaleString('en-GB')} B</span></div>`;}).join('')
    +'<div class="minifoot" style="text-align:left;margin-top:4px">Log scale. Same job, 10\u2013120\u00d7 the bytes \u2014 the practical heart of migration pain.</div>';}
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
      $('mgmtOut').innerHTML='<b style="color:'+f.c+'">'+f.n+'</b> \u2014 '+f.d+'<br><span style="opacity:.8">Demands: '+pr+'.</span> <a class="srclink" href="'+f.u+'" target="_blank" rel="noopener">'+f.s+' \u2197</a>';};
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
   +'<p style="margin:8px 0 6px">'+o.what+'</p>'+chk('orgs.json','['+orgs.indexOf(o)+'].what')
   +'<p style="margin:6px 0;color:var(--muted);font-size:11px;line-height:1.6"><b>Why this score:</b> '+o.why+'</p>'
   +'<div class="vevd">'+o.ev.map(e=>'<a class="srclink" href="'+e[1]+'" target="_blank" rel="noopener">'+e[0]+' \u2197</a>').join('')+'</div>'
   +'<div class="vfoot">AI-scored from the linked public announcements and papers, Jul 2026 \u00b7 public signal only \u2014 absence of announcement is not absence of activity \u00b7 not independently verified</div>';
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
    const show=()=>{$('constOut').innerHTML='<b style="color:'+col+'">'+nd.d.n+'</b> \u2014 '+nd.d.d+' <a class="srclink" href="'+nd.d.u+'" target="_blank" rel="noopener">'+nd.d.s+' \u2197</a>';};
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
    const show=()=>{$('cycleOut').innerHTML='<b style="color:'+cols[i]+'">'+(i+1)+' \u00b7 '+st.n+'</b> \u2014 '+st.d+' <a class="srclink" href="'+st.u+'" target="_blank" rel="noopener">'+st.s+' \u2197</a>';};
    tapOpen(g,show);g.addEventListener('mouseenter',show);kbd(g,st.n,show);
    svg.appendChild(el('circle',{cx:x,cy:y,r:21,fill:cols[i],opacity:.10,style:'pointer-events:none'}));
    svg.appendChild(g);
    svg.appendChild(el('text',{x:x,y:y+2.6,fill:cols[i],'font-family':'monospace','font-size':8,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},i+1));
    const lx=cx+(R+34)*Math.cos(a),ly=cy+(R+34)*Math.sin(a);
    svg.appendChild(el('text',{x:lx,y:ly+2.5,fill:ink,'font-family':'monospace','font-size':8.2,'font-weight':700,'text-anchor':'middle',style:'pointer-events:none'},st.n.toUpperCase()));});
  svg.appendChild(el('text',{x:cx,y:cy-3,fill:mut,'font-family':'monospace','font-size':7.2,'text-anchor':'middle',style:'pointer-events:none'},'CRYPTO-AGILITY'));
  svg.appendChild(el('text',{x:cx,y:cy+8,fill:mut,'font-family':'monospace','font-size':7.2,'text-anchor':'middle',style:'pointer-events:none'},'= go round again'));
}

buildMotion();buildScenario();buildStack();buildNodes();buildRegs();buildChangelog();buildCatFilter();buildVulns();buildAttacks();buildVendFilter();loadAns();
document.querySelectorAll('[data-checked]').forEach(x=>x.textContent=CHECKED);
applyTargetText();setScenario(scen);mosca();
tick();setInterval(tick,1000);
requestAnimationFrame(fitDigits);addEventListener('resize',fitDigits);addEventListener('resize',()=>{try{const w=innerWidth>=1200;if(_wideT!==null&&w!==_wideT&&threatsCharted)drawVulnCluster();_wideT=w;}catch(e){}});addEventListener('orientationchange',()=>setTimeout(fitDigits,80));
setInterval(()=>document.querySelectorAll('.node .days').forEach(x=>{const i=+x.dataset.i;x.textContent=daysTo(model.ncsc[i].date).toLocaleString('en-GB')+' days left';}),6e4);
if(_tab&&document.getElementById('view-'+_tab))showView(_tab);
_navReady=true;
showWelcome();
