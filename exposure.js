// "Your exposure" tab (5.10): one result, beside the questions, that builds as you answer. The questions are in
// three sections (your data, your role's questions with their weights behind ⚙, your suppliers); the result is a
// verdict, a timeline of your migration (Y) and your data's secret life (X) against the Q-Day range and your plan's
// deadline, three tiles (finish by, readiness, exposure), five actions and the details. The quick Mosca test is the
// timeline itself: drag a bar's end, or use the sliders, to try your own X and Y. Answers set X and Y; whichever
// you changed last wins. On phones and tablets the result is a strip at the top and the questions come one at a time.
// Wording, questions, scoring and actions live in data/exposure.json (persona questions: data/assess.json, scored
// by app.js). Answers stay in this browser (localStorage). The Clocks tab is unchanged.
(function(){
  if(!window.exposure||!$('view-exposure'))return;
  const U=exposure.ui,Q=exposure.questions,KEY='qday_exposure',YR=365.25*864e5;
  const ux=(k,o)=>o?String(U[k]||'').replace(/\{(\w+)\}/g,(m,x)=>o[x]!=null?o[x]:m):(U[k]||'');
  let A={},picked=[],vAll=false,own={},la={},listMode=false,step=0,expanded=false,allActs=false,shown=null,anim=0,revealed=false,drag=null,cur={x:null,y:null};
  try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');A=s.a||{};picked=s.v||[];own=s.own||{};la=s.la||{};var savedMode=s.m;}catch(e){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({a:A,v:picked,own,la,m:aMode||null}));}catch(e){}};
  const X0=+$('mX').value;                                   // the starting X before any answer (the page's default)
  const nowY=()=>yrsOf(new Date());
  const narrowW=()=>innerWidth<1100;

  // ---- the page: heading, persona buttons, two columns, and a hidden holder for the old Mosca form (Clocks and copy use it)
  $('expTitle').textContent=ux('title');$('expH').textContent=ux('head');$('expIntro').textContent=ux('intro');
  const hold=$('expHold'),mbox=$('moscaBox'),seg=document.querySelector('#assessBox .seg');
  if(seg)$('expSeg').appendChild(seg);
  const vis=k=>assess[k].filter(q=>q.dim!=='shelf').length;   // a persona's shelf-life question is "Your data" question 3
  ['exec','tech','auditor'].forEach(k=>{const b=$(segId(k));if(b)b.textContent=ux('personaBtn',{p:personaLbl[k],n:vis(k)});});
  const tog=$('moscaToggle');if(tog){const row=tog.closest('.controls');if(row)row.hidden=true;}
  const asT=$('assessToggle');if(asT){const row=asT.closest('.controls');if(row)row.hidden=true;}
  const cta=$('moscaCta');if(cta)cta.textContent=ux('cta');
  window.goMosca=function(){try{localStorage.setItem('qday_mosca_set','1');}catch(e){}showView('exposure');
    const f=$('expRes');if(f&&f.scrollIntoView)f.scrollIntoView({behavior:reduceMotion()?'auto':'smooth',block:'start'});};
  const _sv=window.showView;window.showView=function(v){_sv.apply(this,arguments);if(v==='clocks'&&tlShown)requestAnimationFrame(()=>drawTimeline());
    if(v==='exposure')requestAnimationFrame(()=>renderFull(revealed?'tween':'reveal'));};

  // ---- left: progress, three sections, and the one-at-a-time controls
  const sec=(k,n,t)=>`<div class="esec" data-s="${k}"><button type="button" class="eshead" aria-expanded="true"><span class="esn">${n}</span><span class="est" id="est_${k}">${escH(t)}</span><span class="esc" id="esc_${k}"></span><svg class="ic chev" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></button><div class="esbody" id="esb_${k}"></div></div>`;
  const full=$('expFull');
  full.innerHTML=`<div class="eprog" id="expProg"></div>`+sec('data',1,ux('secData'))+sec('persona',2,'')+sec('vend',3,ux('vendorsTitle'))+
    `<div class="estepnav" id="expStepNav"><button type="button" class="disc" data-nav="-1">‹ ${escH(ux('back'))}</button><span id="expStepN"></span><button type="button" class="disc enext" data-nav="1">${escH(ux('next'))} ›</button></div>`+
    `<button type="button" class="elist" id="expListTog"></button>`;
  $('esb_data').innerHTML=`<div id="expQs"></div>`;
  $('esb_persona').innerHTML=`<div id="expPersona"></div>`;
  $('esb_vend').innerHTML=`<p class="csub">${escH(ux('vendorsSub'))}</p><div class="echips" id="expVend"></div>`;
  ['aresetBtn','aPick','aNote','assessQs'].forEach(id=>{const e=$(id);if(e)$('expPersona').appendChild(e);});
  {const v=full.querySelector('.esec[data-s="vend"]');v.classList.add('shut');v.querySelector('.eshead').setAttribute('aria-expanded','false');}
  full.addEventListener('click',e=>{const h=e.target.closest('.eshead');if(h){const s=h.parentElement;s.classList.toggle('shut');h.setAttribute('aria-expanded',String(!s.classList.contains('shut')));return;}
    const n=e.target.closest('[data-nav]');if(n){step=Math.max(0,Math.min(items().length-1,step+(+n.dataset.nav)));renderSteps(true);return;}
    if(e.target.closest('#expListTog')){listMode=!listMode;renderSteps(true);}});
  $('expQs').innerHTML=Q.map((q,i)=>`<fieldset class="eq" data-q="${escH(q.id)}"><legend><span class="en">${i+1}</span>${escH(q.q)}</legend>${q.help?`<p class="ehelp">${escH(q.help)}</p>`:''}`+
    `<div class="echips">${q.opts.map(o=>`<button type="button" class="eopt" data-v="${escH(o.v)}" aria-pressed="false">${escH(o.l)}</button>`).join('')}</div></fieldset>`).join('');
  $('expQs').addEventListener('click',e=>{const b=e.target.closest('.eopt');if(!b)return;const q=b.closest('.eq').dataset.q;A[q]=A[q]===b.dataset.v?undefined:b.dataset.v;if(!A[q])delete A[q];save();renderFull('tween');advance();});
  $('expVend').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.more){vAll=!vAll;}else{const n=b.dataset.n;picked=picked.includes(n)?picked.filter(x=>x!==n):picked.concat(n);save();}renderFull();});

  // the persona's questions: weights behind ⚙, the shelf-life question hidden (asked once, in Your data), numbered in order
  function decorate(){if(!aMode)return;let n=0;
    document.querySelectorAll('#assessQs .aq').forEach((q,i)=>{const d=assess[aMode][i];if(!d)return;
      if(d.dim==='shelf'){q.hidden=true;q.classList.add('eshelf');return;}
      const qn=q.querySelector('.qn');if(qn)qn.textContent=++n;
      if(d.why&&!q.querySelector('.qwhy')){const p=document.createElement('p');p.className='qwhy';p.innerHTML=`<b>${escH(ux('whyAsk'))}</b> ${escH(d.why)}`;q.querySelector('.qt').after(p);}
      const qt=q.querySelector('.qt');if(qt&&!qt.querySelector('.qwbtn')){const b=document.createElement('button');b.type='button';b.className='qwbtn';b.dataset.i=i;
        b.setAttribute('aria-expanded','false');b.title=ux('weightTip');qt.appendChild(b);}
      wlab(i);});}
  function wlab(i){const b=document.querySelector(`#assessQs .qwbtn[data-i="${i}"]`);if(b)b.textContent='⚙ '+fmtW(qw(i));}
  $('assessQs').addEventListener('click',e=>{const b=e.target.closest('.qwbtn');if(b){const q=b.closest('.aq');q.classList.toggle('wopen');b.setAttribute('aria-expanded',String(q.classList.contains('wopen')));return;}
    if(e.target.closest('.aopt'))setTimeout(advance,0);});
  const _ba=window.buildAssess;window.buildAssess=function(){_ba.apply(this,arguments);decorate();};
  const _sw=window.setQW;window.setQW=function(i){_sw.apply(this,arguments);wlab(+i);};
  const _r1=window.resetQW1;window.resetQW1=function(i){_r1.apply(this,arguments);wlab(+i);};
  const _sa=window.scoreAssess;window.scoreAssess=function(){_sa.apply(this,arguments);try{renderFull('tween');}catch(e){}};
  const _ra=window.resetAssess;window.resetAssess=function(){_ra.apply(this,arguments);try{renderFull('tween');}catch(e){}};
  const _st=window.setAssess;window.setAssess=function(){_st.apply(this,arguments);save();try{renderFull('tween');renderSteps();}catch(e){}};

  // ---- right: the result, built once and filled in by renderFull
  const res=$('expRes');
  res.innerHTML=`<div class="erlab">${escH(ux('resultTitle'))} · ${escH(ux('builds'))}</div>`+
    `<div class="erv" id="erV" aria-live="polite"><b id="erVb"></b><span id="erVs"></span><button type="button" class="ermore" id="erMore" aria-expanded="false"></button></div>`+
    `<div class="ertl" id="erTl"><svg id="erSvg" role="img"></svg></div>`+
    `<div class="ersl" id="erSl"></div><p class="ersrc" id="erSrc"></p>`+
    `<div class="ertiles"><div class="ertile" id="erT1"></div><div class="ertile" id="erT2"></div><div class="ertile" id="erT3"></div></div>`+
    `<div id="erActs"></div>`+
    `<div class="ebtns"><button type="button" class="disc" data-act="apply" hidden>${escH(ux('apply'))}</button><button type="button" class="disc" data-act="print">${escH(ux('print'))}</button>`+
    `<button type="button" class="disc" data-act="copy">${escH(ux('copy'))}</button><button type="button" class="disc" data-act="clear">${escH(ux('clear'))}</button></div>`+
    `<details class="erdet" id="erDetBox"><summary>${escH(ux('details'))}</summary><div id="erDet"></div><div id="erDetFix"></div></details>`;
  const mg=document.querySelector('#moscaForm .mgrid');if(mg)$('erSl').appendChild(mg);
  // the Mosca source and the NCSC guidance move into the details; the rest of the old form stays hidden for Clocks and copy
  const mf=$('moscaForm');if(mf){const p7=mf.querySelector('[data-t="p-7"]'),rc=mf.querySelector('.reccall');
    if(p7)$('erDetFix').appendChild(p7);if(rc){const rb=rc.nextElementSibling;$('erDetFix').appendChild(rc);if(rb)$('erDetFix').appendChild(rb);}}
  if(mbox){hold.appendChild(mbox);mbox.hidden=false;}
  res.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.id==='erMore'){expanded=!expanded;renderFull();return;}
    if(b.dataset.act==='more'){allActs=!allActs;renderFull();return;}
    if(b.dataset.act==='apply'){delete own.x;delete own.y;save();renderFull('tween');}
    else if(b.dataset.act==='print'){const d=$('erDetBox'),was=d.open;d.open=true;allActs=true;renderFull();document.body.classList.add('printexp');window.print();
      setTimeout(()=>{document.body.classList.remove('printexp');d.open=was;allActs=false;renderFull();},500);}
    else if(b.dataset.act==='copy'){const t=copyText();const done=()=>{b.textContent=ux('copied');setTimeout(()=>{b.textContent=ux('copy');},1600);};
      try{navigator.clipboard.writeText(t).then(done).catch(()=>{fallbackCopy(t);done();});}catch(err){fallbackCopy(t);done();}}
    else if(b.dataset.act==='clear'){A={};picked=[];own={};la={};save();if(aMode)resetAssess();step=0;renderFull('tween');renderSteps();}});

  // the sliders (and dragging on the timeline) are the quick check: a change by hand is "your own" X or Y
  const _m=window.mosca;window.mosca=function(user){_m.apply(this,arguments);
    if(user){const X=+$('mX').value,Y=+$('mY').value;if(X!==cur.x)own.x=X;if(Y!==cur.y)own.y=Y;save();}
    if(curView()==='exposure')renderFull(drag?null:'tween');};

  const opt=id=>{const q=Q.find(x=>x.id===id);return q&&q.opts.find(o=>o.v===A[id]);};
  const lvlNow=()=>document.querySelectorAll('#lvlbar i.on').length;
  const plan=()=>{const g=gantt.find(x=>x.region===(A.country||'UK'))||gantt[0];
    return{g,end:g.end,at:g.region==='UK'?yrsOf(nTarget):g.end+1,lab:ux('tlPlan',{p:g.body.length>12?ux('planOf',{r:g.region}):g.body,y:g.end})};};
  function result(X,Y){if(!aMode||aY==null||!A.life||$('assessResult').hidden)return null;
    const z=(qTarget-Date.now())/YR,lvl=lvlNow()||1;
    const w=(opt('life').w||0)+((opt('hndl')||{}).w||0)+(5-lvl)+(X+Y>z?2:0),lv=exposure.levels.find(l=>w<=l.max)||exposure.levels[exposure.levels.length-1];
    return{w,lv,lvl};}

  // ---- the timeline: today, the Q-Day range, your plan's deadline, Y then X, the part readable after Q-Day, your deadline
  function drawTl(Ys,Xs,fade){
    const svg=$('erSvg'),box=$('erTl');const W=Math.floor(box.clientWidth);if(W<40)return;
    const mini=res.classList.contains('mini'),nar=W<560,H=mini?112:nar?170:226,fs=nar?10:11;
    const C={ink:cssvar('--ink'),mut:cssvar('--muted'),fnt:cssvar('--faint'),thr:cssvar('--threat'),thr2:cssvar('--threat-2'),def:cssvar('--defence'),def2:cssvar('--defence-2'),bad:cssvar('--alert')||'#ff5d6c'},M=cssvar('--mono')||'monospace';
    const lt=document.documentElement.getAttribute('data-theme')==='light',t=nowY(),q=yrsOf(qTarget),lo=yrsOf(ymDate(clockNow.earliest)),hi=yrsOf(ymDate(clockNow.latest))+1/12,P=plan();
    const y0=Math.floor(t),y1=Math.min(y0+30,Math.ceil(Math.max(hi+1,t+(cur.y||0)+(cur.x||0)+1,P.at+1)));
    const L=nar?8:14,R=nar?10:18,px=y=>L+(Math.min(y,y1)-y0)/(y1-y0)*(W-L-R);
    const top=mini?16:20,ax=H-(mini?16:22),by=mini?Math.round(H*.36):Math.round(H*.40),bh=mini?16:nar?20:24;
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('width',W);svg.setAttribute('height',H);svg.innerHTML='';
    const add=(n,a,tx)=>{const e=el(n,a,tx);svg.appendChild(e);return e;},T=(x,y,tx,a={})=>add('text',{x,y,fill:C.mut,'font-family':M,'font-size':fs,...a},tx);
    const gr=add('defs',{});gr.innerHTML=`<linearGradient id="egY"><stop offset="0" stop-color="${C.def}"/><stop offset="1" stop-color="${C.def2}"/></linearGradient><linearGradient id="egX"><stop offset="0" stop-color="${C.thr}"/><stop offset="1" stop-color="${C.thr2}"/></linearGradient>`;
    const span=y1-y0,stp=(span<=12?2:span<=24?4:5)*(nar?2:1);
    for(let y=y0;y<=y1;y+=stp){add('line',{x1:px(y),x2:px(y),y1:top,y2:ax,stroke:C.fnt,'stroke-opacity':.25});T(px(y),ax+(mini?12:16),y,{'text-anchor':'middle',fill:C.fnt});}
    add('rect',{x:px(lo),y:top,width:Math.max(2,px(hi)-px(lo)),height:ax-top,rx:6,fill:C.thr,'fill-opacity':.09,stroke:C.thr,'stroke-opacity':.3,'stroke-dasharray':'3 4'});
    if(!mini&&!nar)T(px(lo)+6,top+13,ux('tlRange'),{fill:C.thr2});
    add('line',{x1:px(q),x2:px(q),y1:top,y2:ax,stroke:C.thr,'stroke-width':2});
    T(mini||nar?px(q):px(q)+5,mini||nar?top-5:top+29,mini||nar?ux('tlQday'):ux('tlLikely',{q:fmtQ(clockNow[AXES[scen]])}),{fill:C.thr,'font-weight':600,'text-anchor':mini||nar?'middle':'start'});
    add('line',{x1:px(P.at),x2:px(P.at),y1:top,y2:ax,stroke:C.def,'stroke-dasharray':'4 4'});
    if(!mini&&!nar)T(px(P.at)-5,ax-7,P.lab,{fill:C.def2,'text-anchor':'end'});
    add('line',{x1:px(t),x2:px(t),y1:top,y2:ax,stroke:C.ink,'stroke-width':1.5});
    if(!mini)T(px(t)+5,ax-7,ux('tlToday'),{fill:C.ink});
    const yEnd=t+Ys,xEnd=yEnd+Xs,over=xEnd>q;
    add('rect',{x:px(t),y:by,width:Math.max(0,px(yEnd)-px(t)),height:bh,rx:bh/3,fill:'url(#egY)'});
    if(Xs>0)add('rect',{x:px(yEnd),y:by,width:Math.max(0,px(xEnd)-px(yEnd)),height:bh,rx:bh/3,fill:'url(#egX)'});
    if(!mini&&px(yEnd)-px(t)>(nar?70:96))T(px(t)+8,by+bh/2+4,ux('tlMove',{y:Math.round(Ys)}),{fill:lt?'#fff':'#06201d','font-weight':600});
    if(!mini&&px(xEnd)-px(yEnd)>(nar?96:82))T(px(yEnd)+13,by+bh/2+4,ux('tlSecret',{x:Math.round(Xs)}),{fill:lt?'#fff':'#2a1400','font-weight':600});
    if(xEnd>y1)T(px(y1)+2,by+bh/2+4,'›',{fill:C.thr2,'font-size':fs+4});
    const g=add('g',{opacity:fade==null?1:fade});
    if(over){const a=Math.max(q,t);g.appendChild(el('rect',{x:px(a),y:by-5,width:Math.max(2,px(xEnd)-px(a)),height:bh+10,rx:8,fill:C.bad,'fill-opacity':.2,stroke:C.bad}));
      if(!mini)g.appendChild(el('text',{x:(px(a)+px(Math.min(xEnd,y1)))/2,y:by+bh+20,fill:C.bad,'font-family':M,'font-size':fs+.5,'font-weight':700,'text-anchor':'middle'},ux('tlReadable',{n:(xEnd-q).toFixed(1)})));}
    const dl=Math.min(P.at,q-Xs);
    if(!mini&&dl>t){const dx=px(dl),dy=by+bh+(over?30:14);g.appendChild(el('path',{d:`M${dx} ${dy} l6 6 l-6 6 l-6 -6z`,fill:C.thr2}));
      if(!nar)g.appendChild(el('text',{x:dx,y:dy+24,fill:C.thr2,'font-family':M,'font-size':fs,'font-weight':600,'text-anchor':'middle'},ux('tlDeadline',{y:Math.floor(dl)})));}
    svg.appendChild(g);
    // the ends of the bars can be dragged (the quick Mosca test)
    if(!mini){[['y',yEnd],['x',xEnd]].forEach(([k,e])=>{const c=add('circle',{cx:px(e),cy:by+bh/2,r:nar?8:7,fill:C.ink,stroke:k==='y'?C.def:C.thr,'stroke-width':3,class:'erh',tabindex:0,role:'slider',
      'data-k':k,'aria-label':ux(k==='y'?'dragY':'dragX'),'aria-valuemin':1,'aria-valuemax':k==='y'?15:50,'aria-valuenow':Math.round(k==='y'?Ys:Xs)});});}
    svg.setAttribute('aria-label',$('erVb').textContent+'. '+$('erVs').textContent);
    svg._px=y=>(y-y0)/(y1-y0)*(W-L-R)+L;svg._yr=x=>y0+(x-L)/(W-L-R)*(y1-y0);svg._t=t;
  }
  const setXY=(k,v)=>{const inp=$(k==='y'?'mY':'mX');v=Math.max(1,Math.min(+inp.max,Math.round(v)));if(+inp.value===v)return;inp.value=v;mosca(true);};
  const svgEl=$('erSvg'),ptX=e=>{const r=svgEl.getBoundingClientRect();return (e.clientX-r.left)*(svgEl.viewBox.baseVal.width/r.width);};
  svgEl.addEventListener('pointerdown',e=>{const h=e.target.closest('.erh');if(!h)return;e.preventDefault();drag=h.dataset.k;try{svgEl.setPointerCapture(e.pointerId);}catch(x){}});
  svgEl.addEventListener('pointermove',e=>{if(!drag)return;const yr=svgEl._yr(ptX(e)),t=svgEl._t;setXY(drag,drag==='y'?yr-t:yr-t-(+$('mY').value));});
  const endDrag=()=>{if(drag){drag=null;renderFull();}};svgEl.addEventListener('pointerup',endDrag);svgEl.addEventListener('pointercancel',endDrag);
  svgEl.addEventListener('keydown',e=>{const h=e.target.closest('.erh');if(!h)return;const d=e.key==='ArrowRight'||e.key==='ArrowUp'?1:e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:0;if(!d)return;
    e.preventDefault();const k=h.dataset.k;drag='kb';setXY(k,+$(k==='y'?'mY':'mX').value+d);drag=null;requestAnimationFrame(()=>{const n=svgEl.querySelector(`.erh[data-k="${k}"]`);if(n)n.focus();});});

  // the bars grow to their new lengths; the first time the tab opens they grow from today, then the verdict appears
  function play(mode,Y,X){cancelAnimationFrame(anim);const from=shown||{y:0,x:0};
    if(!mode||reduceMotion()||!shown&&mode!=='reveal'){shown={y:Y,x:X};drawTl(Y,X);$('erV').style.opacity=1;return;}
    if(mode==='reveal'){from.y=0;from.x=0;revealed=true;}
    const long=mode==='reveal',T0=performance.now(),dur=long?2200:450;$('erV').style.opacity=long?0:1;
    const ease=p=>1-Math.pow(1-p,3);
    const f=now=>{const p=Math.min(1,(now-T0)/dur);let y,x,fd;
      if(long){const py=ease(Math.min(1,p/.5)),pxx=ease(Math.max(0,Math.min(1,(p-.5)/.32)));y=Y*py;x=X*pxx;fd=Math.max(0,(p-.82)/.18);$('erV').style.opacity=fd;}
      else{y=from.y+(Y-from.y)*ease(p);x=from.x+(X-from.x)*ease(p);}
      shown={y,x};drawTl(y,x,fd);if(p<1)anim=requestAnimationFrame(f);else{shown={y:Y,x:X};drawTl(Y,X);$('erV').style.opacity=1;}};
    anim=requestAnimationFrame(f);}

  function renderFull(mode){
    // X and Y: your own (set by hand) or from your answers; a changed answer takes over again
    const ansX=A.life?opt('life').x:null,ansY=aMode&&aY!=null&&!$('assessResult').hidden?aY:null;
    if(ansX!==(la.x===undefined?null:la.x)){if(la.x!==undefined||ansX!=null)delete own.x;la.x=ansX;save();}
    if(ansY!==(la.y===undefined?null:la.y)){if(la.y!==undefined||ansY!=null)delete own.y;la.y=ansY;save();}
    const tX=own.x!=null?own.x:ansX!=null?ansX:X0,tY=own.y!=null?own.y:ansY!=null?ansY:yToDeadline();
    const mx=$('mX'),my=$('mY');tX!==+mx.value||tY!==+my.value?(mx.value=Math.min(+mx.max,tX),my.value=Math.min(+my.max,tY),_m()):0;
    const X=+mx.value,Y=+my.value;cur={x:X,y:Y};
    const nar=narrowW();res.classList.toggle('mini',nar&&!expanded);
    $('erMore').hidden=!nar;$('erMore').textContent=expanded?ux('less'):ux('more');$('erMore').setAttribute('aria-expanded',String(expanded));
    // progress and section counts
    const pv=aMode?vis(aMode):0,pn=aMode?Object.keys(aAns[aMode]).filter(i=>(assess[aMode][i]||{}).dim!=='shelf').length:0,dn=Object.keys(A).length;
    const n=dn+pn,all=Q.length+(pv||Math.max(...['exec','tech','auditor'].map(vis)));
    $('expProg').innerHTML=`<div class="ebar"><i style="width:${(n/all*100).toFixed(0)}%"></i></div><span>${escH(ux('progress',{n,all}))}</span>`;
    $('esc_data').textContent=dn===Q.length?'✓ '+ux('count',{n:dn,all:Q.length}):ux('count',{n:dn,all:Q.length});
    $('est_persona').textContent=aMode?ux('secPersona',{p:personaLbl[aMode]}):ux('secPersonaNone');
    $('esc_persona').textContent=aMode?(pn===pv?'✓ ':'')+ux('count',{n:pn,all:pv}):'';
    $('esc_vend').textContent=picked.length?ux('picked',{n:picked.length}):ux('optional');
    document.querySelectorAll('#expQs .eq').forEach(f=>f.querySelectorAll('.eopt').forEach(b=>b.setAttribute('aria-pressed',String(A[f.dataset.q]===b.dataset.v))));
    // suppliers: the first sixteen until "show all"
    const V=(window.vendors||[]).map(v=>({n:v.n,t:(v.s||[]).reduce((a,b)=>a+b,0)})).sort((a,b)=>a.n.localeCompare(b.n)),show=vAll?V:V.filter((v,i)=>i<16||picked.includes(v.n));
    $('expVend').innerHTML=show.map(v=>`<button type="button" class="eopt" data-n="${escH(v.n)}" aria-pressed="${picked.includes(v.n)}">${escH(v.n)}</button>`).join('')+
      (V.length>16?`<button type="button" class="eopt emore" data-more="1">${escH(vAll?TX('dHeatLess'):dTX('dHeatMore',{n:V.length}))}</button>`:'');
    // the verdict
    const z=(qTarget-Date.now())/YR,over=X+Y-z,qd=fmtQ(clockNow[AXES[scen]]);
    $('erVb').textContent=over>0?ux('vBad',{n:over.toFixed(1)}):ux('vOk',{n:(-over).toFixed(1)});$('erV').className='erv '+(over>0?'bad':'ok');
    $('erVs').textContent=over>0?ux('vBadSub'):ux('vOkSub');
    const src=(k,v,o,a,d)=>o!=null?ux(k+'Own',{v}):a!=null?ux(k+'Ans',{v,p:personaLbl[aMode]||''}):ux(k+'Def',{v,ncsc:fmt(nTarget)});
    $('erSrc').textContent=src('x',X,own.x,ansX)+' '+src('y',Y,own.y,ansY)+' '+ux('dragHint');
    // the tiles: finish by (with a ring of years left), readiness, exposure
    const P=plan(),qy=+String(clockNow[AXES[scen]]).slice(0,4),safe=qy-X,dl=Math.min(P.end,safe),passed=safe<=new Date().getUTCFullYear();
    const left=Math.max(0,(Date.UTC(dl,11,31)-Date.now())/YR),fr=passed?0:Math.min(1,left/15),R=24,Cc=2*Math.PI*R;
    const ring=`<svg class="erring" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="${R}" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="6"/><circle cx="30" cy="30" r="${R}" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(fr*Cc).toFixed(1)} ${Cc.toFixed(1)}" transform="rotate(-90 30 30)"/><text x="30" y="34" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">${passed?'!':left.toFixed(1)}</text></svg>`;
    $('erT1').className='ertile t1'+(passed?' bad':'');
    $('erT1').innerHTML=`<div><small>${escH(ux('tFinish'))}</small><b>${passed?escH(ux('tPassed')):dl}</b><span>${escH(passed?ux('tPassedSub',{y:safe}):dl<P.end?ux('tFinishSub',{x:X}):ux('tFinishPlan',{p:P.g.body}))}</span></div>${ring}`;
    const r=result(X,Y),lvlT=$('lvlName').textContent;
    $('erT2').className='ertile';$('erT2').innerHTML=aMode&&!$('assessResult').hidden?`<small>${escH(ux('tReady'))}</small><b>${escH(lvlT)}</b><span>${escH(ux('tReadySub',{p:personaLbl[aMode],n:pn,all:pv}))}</span>`:
      `<small>${escH(ux('tReady'))}</small><b class="dim">${escH(aMode?ux('tReadyAns'):ux('tReadyNone'))}</b><span>${escH(ux('tReadyWhy'))}</span>`;
    $('erT3').className='ertile '+(r?r.lv.cls:'');$('erT3').innerHTML=r?`<small>${escH(ux('tExp'))}</small><b>${escH(ux('level',{l:r.lv.l}))}</b><span>${escH(r.lv.t)}</span>`:
      `<small>${escH(ux('tExp'))}</small><b class="dim">${escH(ux('tExpNone'))}</b><span>${escH(ux('resultWait'))}</span>`;
    // five things to do first (two until "show all"), the buttons, the details
    const acts=r?exposure.actions.filter(a=>a.persona===aMode&&r.lvl<=a.lvlMax&&Object.entries(a.when).every(([k,vs])=>vs.includes(A[k]))).sort((a,b)=>a.p-b.p).slice(0,5):[];
    $('erActs').innerHTML=acts.length?`<h4>${escH(ux('actionsTitle'))}</h4><ol class="eacts${allActs?' all':''}">${acts.map(a=>`<li><span class="estep">${escH(a.step)}</span>${escH(a.t)}</li>`).join('')}</ol>`+
      (acts.length>2?`<button type="button" class="elink" data-act="more">${escH(allActs?ux('fewer'):ux('allActs',{n:acts.length}))}</button>`:''):'';
    res.querySelector('[data-act="apply"]').hidden=!((own.x!=null&&ansX!=null&&own.x!==ansX)||(own.y!=null&&ansY!=null&&own.y!==ansY));
    const sec=A.sector&&A.sector!=='oth'&&typeof secStats==='function'?secStats().find(s=>s.k===A.sector):null;
    const pk=picked.map(n=>V.find(v=>v.n===n)).filter(Boolean),low=pk.slice().sort((a,b)=>a.t-b.t)[0];
    $('erDet').innerHTML=`<p>${escH(ux('mosca',{x:X,y:Y,sum:X+Y,z:z.toFixed(1),q:qd}))} <b class="${over>0?'ebad':'eok'}">${escH(over>0?ux('moscaBad',{n:over.toFixed(1)}):ux('moscaOk',{n:(-over).toFixed(1)}))}</b></p>`+
      (passed?`<p class="edl"><b>${escH(ux('deadlinePast',{x:X,safe,q:qd}))}</b></p>`:`<p class="edl"><b>${escH(ux('deadline',{y:dl}))}</b> ${escH(dl<P.end?ux('deadlineWhy',{plan:P.g.body,end:P.end,x:X,q:qd}):ux('deadlinePlan',{plan:P.g.body}))}</p>`)+
      (sec?`<p>${escH(ux('sector',{s:sec.lab,m:sec.med,n:sec.n})+(sec.low?' '+ux('sectorLow'):''))}</p>`:A.sector?`<p>${escH(ux('sectorNone'))}</p>`:'')+
      (pk.length?`<p>${escH(ux('vendorsAvg',{n:Math.round(pk.reduce((a,v)=>a+v.t,0)/pk.length),low:low.n,lowN:low.t}))}</p>`:'')+
      `<p class="cnote">${escH(ux('method'))}</p><p class="cnote">${escH(ux('private'))} ${escH(ux('foot'))}</p>`;
    if(curView()==='exposure')play(mode==='reveal'&&!revealed?'reveal':mode==='reveal'?'tween':mode,Y,X);
    renderSteps();
  }
  function copyText(){const d=$('erDetBox'),was=d.open;d.open=true;const keep=allActs;allActs=true;renderFull();
    const parts=[ux('copyHead'),$('erVb').textContent+' — '+$('erVs').textContent,$('erSrc').textContent,
      ...['erT1','erT2','erT3'].map(id=>[...$(id).querySelectorAll('small,b,span')].map(e=>e.textContent).join(': ')),$('erActs').innerText,$('erDet').innerText,location.href];
    d.open=was;allActs=keep;renderFull();return parts.filter(Boolean).join('\n\n');}

  // ---- phones and tablets: one question at a time (Back, Next, or "show all")
  const items=()=>[...document.querySelectorAll('#expQs .eq'),...(aMode?[...document.querySelectorAll('#assessQs .aq:not(.eshelf)')]:[$('aPick')].filter(Boolean))];
  const answered=e=>e.classList.contains('eq')?!!A[e.dataset.q]:e.classList.contains('aq')?!!e.querySelector('.aopt.on'):false;
  function renderSteps(focus){const on=narrowW()&&!listMode;full.classList.toggle('esteps',on);const L=items();
    step=Math.max(0,Math.min(L.length-1,step));L.forEach((e,i)=>e.classList.toggle('ecur',on&&i===step));
    $('expStepNav').hidden=!on;$('expStepN').textContent=ux('stepN',{i:step+1,n:L.length});
    full.querySelector('.enext').disabled=step>=L.length-1;full.querySelector('[data-nav="-1"]').disabled=step<=0;
    $('expListTog').hidden=!narrowW();$('expListTog').textContent=listMode?ux('oneByOne'):ux('showAll');
    if(on&&focus&&L[step]){const b=L[step].querySelector('button');if(b)try{b.focus({preventScroll:true});}catch(e){}}}
  function advance(){if(!narrowW()||listMode)return;const L=items();if(L[step]&&answered(L[step])&&step<L.length-1)setTimeout(()=>{step++;renderSteps(true);},320);}
  let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(curView()==='exposure')renderFull();},150);});

  if(savedMode&&assess[savedMode]&&!aMode)setAssess(savedMode);
  if(own.x!=null)$('mX').value=own.x;if(own.y!=null)$('mY').value=own.y;
  renderFull();

  // ---- Learn moves into the ⋮ menu on phones, where the tab bar has no room for eight
  const m=$('hmenu');if(m&&!m.querySelector('.mlearn')){const b=document.createElement('button');b.setAttribute('role','menuitem');b.className='mlearn';
    b.innerHTML='<svg class="ic" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>'+escH(TX('menuLearn'));
    b.addEventListener('click',()=>{m.hidden=true;$('menuBtn').setAttribute('aria-expanded','false');showView('learn');});m.prepend(b);}
  if(curView()==='exposure')renderFull('reveal');
})();
