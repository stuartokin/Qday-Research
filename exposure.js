// "Your exposure" tab (5.1): the quick check (the Mosca test, moved here from Clocks) and a fuller check of eight
// questions with a result, a personal deadline, the reader's sector and suppliers, and five actions.
// Wording, questions, scoring and actions live in data/exposure.json. Answers stay in this browser (localStorage).
(function(){
  if(!window.exposure||!$('view-exposure'))return;
  const U=exposure.ui,Q=exposure.questions,KEY='qday_exposure';
  const ux=(k,o)=>o?String(U[k]||'').replace(/\{(\w+)\}/g,(m,x)=>o[x]!=null?o[x]:m):(U[k]||'');
  let A={},picked=[],vAll=false;
  try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');A=s.a||{};picked=s.v||[];}catch(e){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({a:A,v:picked}));}catch(e){}};

  // ---- the page around the checks
  $('expTitle').textContent=ux('title');$('expIntro').textContent=ux('intro');
  $('expQuickTitle').textContent=ux('quickTitle');$('expQuickSub').textContent=ux('quickSub');
  // the quick check: the Mosca test and the persona assessment move here from Clocks, open
  const box=$('moscaBox'),tog=$('moscaToggle');
  if(box){$('expQuick').appendChild(box);box.hidden=false;box.classList.add('expmosca');}
  if(tog){const row=tog.closest('.controls');if(row)row.hidden=true;}
  const asT=$('assessToggle');if(asT){const row=asT.closest('.controls');if(row)row.hidden=true;}
  const cta=$('moscaCta');if(cta)cta.textContent=ux('cta');
  window.goMosca=function(){try{localStorage.setItem('qday_mosca_set','1');}catch(e){}showView('exposure');
    const f=$('expQuick');if(f&&f.scrollIntoView)f.scrollIntoView({behavior:reduceMotion()?'auto':'smooth',block:'start'});};
  // the timeline on Clocks is drawn at its real width when Clocks comes back
  const _sv=window.showView;window.showView=function(v){_sv.apply(this,arguments);if(v==='clocks'&&tlShown)requestAnimationFrame(()=>drawTimeline());if(v==='exposure')renderFull();};

  // ---- the fuller check
  const full=$('expFull');
  full.innerHTML=`<h3>${escH(ux('fullTitle'))}</h3><p class="csub">${escH(ux('fullSub'))}</p><div class="eprog" id="expProg"></div>`+
    `<h4 class="estep1">${escH(ux('step1'))}</h4><div id="expPersona"></div><h4>${escH(ux('step2'))}</h4><div id="expQs"></div>`+
    `<div class="evend"><h4>${escH(ux('vendorsTitle'))}</h4><p class="csub">${escH(ux('vendorsSub'))}</p><div class="echips" id="expVend"></div></div>`+
    `<div class="eres" id="expRes" aria-live="polite"></div>`;
  const ab=$('assessBox');if(ab){$('expPersona').appendChild(ab);ab.hidden=false;}
  const _sa=window.scoreAssess;window.scoreAssess=function(){_sa.apply(this,arguments);try{renderFull();}catch(e){}};
  const _ra=window.resetAssess;window.resetAssess=function(){_ra.apply(this,arguments);try{renderFull();}catch(e){}};
  $('expQs').innerHTML=Q.map((q,i)=>`<fieldset class="eq" data-q="${escH(q.id)}"><legend><span class="en">${i+1}</span>${escH(q.q)}</legend>${q.help?`<p class="ehelp">${escH(q.help)}</p>`:''}`+
    `<div class="echips">${q.opts.map(o=>`<button type="button" class="eopt" data-v="${escH(o.v)}" aria-pressed="false">${escH(o.l)}</button>`).join('')}</div></fieldset>`).join('');
  $('expQs').addEventListener('click',e=>{const b=e.target.closest('.eopt');if(!b)return;const q=b.closest('.eq').dataset.q;A[q]=A[q]===b.dataset.v?undefined:b.dataset.v;if(!A[q])delete A[q];save();renderFull();});
  $('expVend').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.more){vAll=!vAll;}else{const n=b.dataset.n;picked=picked.includes(n)?picked.filter(x=>x!==n):picked.concat(n);save();}renderFull();});
  $('expRes').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.act==='apply'){const r=result();if(!r)return;$('mX').value=Math.min(+$('mX').max,r.x);$('mY').value=Math.min(+$('mY').max,r.y);mosca(true);b.textContent=ux('applied',{x:r.x,y:r.y});}
    else if(b.dataset.act==='print'){document.body.classList.add('printexp');window.print();setTimeout(()=>document.body.classList.remove('printexp'),500);}
    else if(b.dataset.act==='copy'){const t=$('expRes').innerText;try{navigator.clipboard.writeText(t).then(()=>{b.textContent=ux('copied');});}catch(err){}}
    else if(b.dataset.act==='clear'){A={};picked=[];save();if(aMode)resetAssess();renderFull();}});

  const opt=(id)=>{const q=Q.find(x=>x.id===id);return q&&q.opts.find(o=>o.v===A[id]);};
  // the persona's answers give the readiness level and Y (scoreAssess in app.js); step 2 gives X and the rest
  const lvlNow=()=>document.querySelectorAll('#lvlbar i.on').length;
  function result(){if(!aMode||aY==null||!A.life||$('assessResult').hidden)return null;
    const x=opt('life').x,y=aY,qy=+String(clockNow[AXES[scen]]).slice(0,4),z=Math.max(0,Math.round((qTarget-Date.now())/864e5/365.25)),lvl=lvlNow()||1;
    const w=(opt('life').w||0)+((opt('hndl')||{}).w||0)+(5-lvl)+(x+y>z?2:0),lv=exposure.levels.find(l=>w<=l.max)||exposure.levels[exposure.levels.length-1];
    return{w,lv,x,y,z,qy,lvl};}
  function renderFull(){
    const pn=aMode?Object.keys(aAns[aMode]).length:0,pt=aMode?assess[aMode].length:0,n=Object.keys(A).length+pn,all=Q.length+(pt||Math.max(...Object.values(assess).map(x=>x.length)));
    $('expProg').innerHTML=`<div class="ebar"><i style="width:${(n/all*100).toFixed(0)}%"></i></div><span>${escH(ux('progress',{n,all}))}</span>`;
    document.querySelectorAll('#expQs .eq').forEach(f=>f.querySelectorAll('.eopt').forEach(b=>b.setAttribute('aria-pressed',String(A[f.dataset.q]===b.dataset.v))));
    // suppliers, most ready first; the first sixteen until "show all"
    const V=(window.vendors||[]).map(v=>({n:v.n,t:(v.s||[]).reduce((a,b)=>a+b,0)})).sort((a,b)=>a.n.localeCompare(b.n)),show=vAll?V:V.filter((v,i)=>i<16||picked.includes(v.n));
    $('expVend').innerHTML=show.map(v=>`<button type="button" class="eopt" data-n="${escH(v.n)}" aria-pressed="${picked.includes(v.n)}">${escH(v.n)}</button>`).join('')+
      (V.length>16?`<button type="button" class="eopt emore" data-more="1">${escH(vAll?TX('dHeatLess'):dTX('dHeatMore',{n:V.length}))}</button>`:'');
    const r=result(),res=$('expRes');
    if(!r){res.innerHTML=`<h3>${escH(ux('resultTitle'))}</h3><p class="ewait">${escH(ux('resultWait'))}</p>`;return;}
    const sum=r.x+r.y,diff=sum-r.z,qd=fmtYM(clockNow[AXES[scen]]);
    const g=gantt.find(x=>x.region===(A.country||'UK'))||gantt[0],end=g.end,safe=r.qy-r.x,dl=Math.min(end,safe);
    const sec=A.sector&&A.sector!=='oth'&&typeof secStats==='function'?secStats().find(s=>s.k===A.sector):null;
    const pv=picked.map(n=>V.find(v=>v.n===n)).filter(Boolean),low=pv.slice().sort((a,b)=>a.t-b.t)[0];
    const acts=exposure.actions.filter(a=>a.persona===aMode&&r.lvl<=a.lvlMax&&Object.entries(a.when).every(([k,vs])=>vs.includes(A[k]))).sort((a,b)=>a.p-b.p).slice(0,5);
    res.innerHTML=`<h3>${escH(ux('resultTitle'))}</h3>`+
      `<div class="elevel ${escH(r.lv.cls)}"><b>${escH(ux('level',{l:r.lv.l}))}</b><small class="ematur">${escH(ux('maturity',{l:$('lvlName').textContent}))} · ${escH(personaLbl[aMode]||'')}</small><div class="egauge"><i style="width:${Math.min(100,r.w/12*100).toFixed(0)}%"></i></div><p>${escH(r.lv.t)}</p></div>`+
      `<p>${escH(ux('mosca',{x:r.x,y:r.y,sum,z:r.z,q:qd}))} <b class="${diff>0?'ebad':'eok'}">${escH(diff>0?ux('moscaBad',{n:diff}):ux('moscaOk',{n:-diff}))}</b></p>`+
      (safe<=new Date().getUTCFullYear()?`<p class="edl"><b>${escH(ux('deadlinePast',{x:r.x,safe,q:qd}))}</b></p>`:
       `<p class="edl"><b>${escH(ux('deadline',{y:dl}))}</b> ${escH(dl<end?ux('deadlineWhy',{plan:g.body,end,x:r.x,q:qd}):ux('deadlinePlan',{plan:g.body}))}</p>`)+
      `<p>${escH(sec?ux('sector',{s:sec.lab,m:sec.med,n:sec.n})+(sec.low?' '+ux('sectorLow'):''):A.sector?ux('sectorNone'):'')}</p>`+
      (pv.length?`<p>${escH(ux('vendorsAvg',{n:Math.round(pv.reduce((a,v)=>a+v.t,0)/pv.length),low:low.n,lowN:low.t}))}</p>`:'')+
      `<h4>${escH(ux('actionsTitle'))}</h4><ol class="eacts">${acts.map(a=>`<li><span class="estep">${escH(a.step)}</span>${escH(a.t)}</li>`).join('')}</ol>`+
      `<div class="ebtns"><button type="button" class="disc" data-act="apply">${escH(ux('apply'))}</button><button type="button" class="disc" data-act="print">${escH(ux('print'))}</button>`+
      `<button type="button" class="disc" data-act="copy">${escH(ux('copy'))}</button><button type="button" class="disc" data-act="clear">${escH(ux('clear'))}</button></div>`+
      `<p class="cnote">${escH(ux('method'))}</p><p class="cnote">${escH(ux('private'))} ${escH(ux('foot'))}</p>`;
  }
  renderFull();

  // ---- Learn moves into the ⋮ menu on phones, where the tab bar has no room for eight
  const m=$('hmenu');if(m&&!m.querySelector('.mlearn')){const b=document.createElement('button');b.setAttribute('role','menuitem');b.className='mlearn';
    b.innerHTML='<svg class="ic" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>'+escH(TX('menuLearn'));
    b.addEventListener('click',()=>{m.hidden=true;$('menuBtn').setAttribute('aria-expanded','false');showView('learn');});m.prepend(b);}
  if(curView()==='exposure')renderFull();
})();
