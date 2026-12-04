/* ============================ DASHBOARD LAYER (version 4.2) ============================
   Loaded after app.js. Pictures first, words behind a tap; nothing is removed from the page.
   - "This week": one sentence, then "Read all" for the full checked text.
   - Each tab opens with key numbers and charts drawn from the same data files (no figures in code:
     every word is in data/text.json; every number is read from data/).
   - New blocks carry class ai5 so the compare-with-live test skips them. */

const DASH_C=()=>({ink:cssvar('--ink'),muted:cssvar('--muted'),faint:cssvar('--faint'),def:cssvar('--defence'),def2:cssvar('--defence-2'),thr:cssvar('--threat'),thr2:cssvar('--threat-2'),alert:cssvar('--alert')||'#ff5a5f',bg:cssvar('--bg'),line:cssvar('--line2')});
const dTX=(k,o)=>o?fillTX(k,o):TX(k);
// compact numbers: 1,180 · 22.6k · 1M · 1.2B
function dNum(n){n=+n;if(!isFinite(n))return'–';const f=(x,s)=>(x>=100?Math.round(x):+x.toFixed(1))+s;
  return n>=1e9?f(n/1e9,'B'):n>=1e6?f(n/1e6,'M'):n>=1e4?f(n/1e3,'k'):Math.round(n).toLocaleString('en-GB');}
function dTiles(t){return `<div class="dtiles">${t.map(x=>`<div class="dtile${x.cls?' '+x.cls:''}"><div class="k">${escH(x.k)}</div><div class="v">${x.v}</div>${x.s?`<div class="s">${x.s}</div>`:''}</div>`).join('')}</div>`;}
function dCard(id,title,sub,cls){return `<div class="dcard${cls?' '+cls:''}"><div class="dhead"><span class="dt">${escH(title)}</span>${sub?`<span class="ds">${escH(sub)}</span>`:''}</div><div class="dbody" id="${id}"></div></div>`;}
function dSvg(id,W,H,label){const b=$(id);if(!b)return null;b.innerHTML='';const s=el('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':label||''});b.appendChild(s);return s;}
function dText(s,x,y,t,a){return s.appendChild(el('text',Object.assign({x,y,'font-family':'monospace','font-size':11,fill:cssvar('--faint')},a||{}),t));}
function dShowTip(svg,e,html){const tip=$('tip'),ch=svg.closest('.dcard,.chart')||svg.parentElement;if(!tip||!ch)return;
  if(getComputedStyle(ch).position==='static')ch.style.position='relative';if(tip.parentNode!==ch)ch.appendChild(tip);
  const box=ch.getBoundingClientRect();tip.innerHTML=html;tip.classList.add('show');
  let x=e.clientX-box.left+12,y=e.clientY-box.top+12;if(x>box.width-200)x=Math.max(6,e.clientX-box.left-200);tip.style.left=Math.max(6,x)+'px';tip.style.top=Math.max(6,y)+'px';}
// mouse: hover shows the tip, a click acts. Touch: the first tap shows the tip, a second tap on the same mark acts.
function dTipOn(node,svg,html,click){node.style.cursor='pointer';
  node.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')dShowTip(svg,e,html);});
  node.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')dShowTip(svg,e,html);});
  node.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hideTip();});
  node.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')return;e.stopPropagation();const now=Date.now();
    if(click&&node._tt&&now-node._tt<3000){node._tt=0;hideTip();click(e);return;}node._tt=now;node._tat=now;dShowTip(svg,e,html);});
  node.addEventListener('click',e=>{e.stopPropagation();if(node._tat&&Date.now()-node._tat<800)return;if(click){hideTip();click(e);}else dShowTip(svg,e,html);});}
function dLegend(items){return `<div class="dleg">${items.map(([c,l])=>`<span><i style="background:${c}"></i>${escH(l)}</span>`).join('')}</div>`;}
function dMount(tab,html,where,before){const v=$('view-'+tab);if(!v)return null;let box=$('dash-'+tab);
  if(!box){box=document.createElement('div');box.id='dash-'+tab;box.className='ai5 dash';
    if(before)before.before(box);else (where||v.querySelector('.aitk')||v.querySelector('.vdesc')||v.querySelector('.vhead')).after(box);}
  box.innerHTML=html;return box;}
const MONTHS=n=>{const d=new Date(),a=[];for(let i=n-1;i>=0;i--){const m=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-i,1));a.push(m.toISOString().slice(0,7));}return a;};
const dW=w=>innerWidth<700?Math.min(w,380):w;   // narrower drawings on phones, so the words stay readable
const monLab=ym=>fmtYM(ym).split(' ')[0];

/* ---------- "This week": one sentence, then the rest ---------- */
function dashWeek(){
  document.querySelectorAll('.aitk').forEach(box=>{
    const tab=(box.closest('.view')||{id:''}).id.replace('view-',''),t=window.takeaways&&takeaways.tabs&&takeaways.tabs[tab];
    if(!t||!t.sentences||!t.sentences.length||box.querySelector('.tkone'))return;
    const n=t.sentences.length,one=document.createElement('div');one.className='tkone';
    one.innerHTML=`<span class="tktxt">${escH(t.sentences[0].text)}</span>`+`<button class="tkmore" aria-expanded="false">${escH(dTX('weekMore',{n}))}</button>`;
    (box.querySelector('.aitk-h')||box.firstChild).after(one);box.classList.add('tkc');
    one.querySelector('.tkmore').addEventListener('click',e=>{const open=!box.classList.contains('open');box.classList.toggle('open',open);
      e.currentTarget.setAttribute('aria-expanded',String(open));e.currentTarget.textContent=open?TX('weekLess'):dTX('weekMore',{n});if(!open)box.classList.remove('tkshow');});
  });
}

/* ---------- Clocks: key numbers, how the estimate moved, evidence by month, what it is about ---------- */
function dashClocks(){
  const v=$('view-clocks');if(!v)return;const at=v.querySelector('.clocks');if(!at)return;
  const mv=monthsBetween(clockFirst.likely,clockNow.likely);
  const sig=(window.signals&&signals.signals)||[],thisM=new Date().toISOString().slice(0,7),inM=sig.filter(g=>String(g.date).slice(0,7)===thisM);
  // one line under the timeline in place of the old number tiles
  const tl=$('qTimeline');if(tl){let p=$('dSumLine');if(!p){p=document.createElement('p');p.id='dSumLine';p.className='dsum';tl.appendChild(p);}
    p.textContent=dTX('dSumLine',{m:mv===0?TX('dSame'):dTX(mv<0?'dEarlier':'dLater',{n:Math.abs(mv)}),d:fmt(clockFirst.date),n:inM.length,c:inM.filter(g=>g.direction==='closer').length});}
  dMount('clocks',`<div class="dgrid g2">${dCard('dProb',TX('dProbTitle'),TX('dProbSub'))}${dCard('dClockHist',TX('dHistTitle'),TX('dHistSub'))}</div>`,null,at);
  drawProb();drawClockHist();
}
// the chance of Q-Day by each year (expert survey), with our estimate and the NCSC deadline marked
function probAt(y){const G=(window.griCurve||[]).slice().sort((a,b)=>a.y-b.y);if(!G.length)return null;if(y<G[0].y||y>G[G.length-1].y)return null;
  for(let i=1;i<G.length;i++)if(y<=G[i].y){const a=G[i-1],b=G[i];return a.p+(b.p-a.p)*(y-a.y)/(b.y-a.y);}return G[G.length-1].p;}
function drawProb(){
  const G=(window.griCurve||[]).slice().sort((a,b)=>a.y-b.y);if(!G.length)return;
  const c=DASH_C(),W=dW(560),H=innerWidth<700?250:230,L=40,R=16,T=18,B=34;const s=dSvg('dProb',W,H,TX('dProbTitle'));if(!s)return;
  const x0=Math.min(Math.floor(NOW_Y),G[0].y),x1=Math.max(G[G.length-1].y,Math.ceil(ymY(clockNow.latest)))+1;
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R),py=p=>T+(100-p)/100*(H-T-B);
  [0,25,50,75,100].forEach(p=>{s.appendChild(el('line',{x1:L,x2:W-R,y1:py(p),y2:py(p),stroke:c.line,'stroke-width':.6,opacity:.6}));dText(s,L-6,py(p)+4,dTX('dPct',{n:p}),{'text-anchor':'end'});});
  yearTicks(x0,x1,W<500?6:2).forEach(t=>dText(s,px(t),H-B+16,t,{'text-anchor':'middle'}));
  // our estimate (earliest..latest band, most likely line) and the NCSC deadline
  const e=ymY(clockNow.earliest),l=ymY(clockNow.likely),h=ymY(clockNow.latest)+1/12,nd=nTarget.getUTCFullYear()+nTarget.getUTCMonth()/12;
  s.appendChild(el('rect',{x:px(e),y:T,width:Math.max(2,px(h)-px(e)),height:H-T-B,fill:c.thr,opacity:.12}));
  s.appendChild(el('line',{x1:px(l),x2:px(l),y1:T,y2:H-B,stroke:c.thr,'stroke-width':2}));dText(s,px(l)+4,T+10,TX('dProbOurs'),{fill:c.thr2,'font-weight':700});
  s.appendChild(el('line',{x1:px(nd),x2:px(nd),y1:T,y2:H-B,stroke:c.def,'stroke-width':1.4,'stroke-dasharray':'4 4'}));dText(s,px(nd)-4,T+24,TX('dNcsc'),{fill:c.def2,'font-weight':700,'text-anchor':'end'});
  // the survey points, joined by straight lines (in between is read off the line, not surveyed)
  let d='';G.forEach((g,i)=>{d+=(i?'L':'M')+px(g.y)+' '+py(g.p)+' ';});
  const ar=d+`L${px(G[G.length-1].y)} ${py(0)} L${px(G[0].y)} ${py(0)} Z`;s.appendChild(el('path',{d:ar,fill:c.def,opacity:.1}));
  s.appendChild(el('path',{d,fill:'none',stroke:c.def2,'stroke-width':2.4,'stroke-linejoin':'round'}));
  G.forEach(g=>{const p=el('circle',{cx:px(g.y),cy:py(g.p),r:5,fill:c.bg,stroke:c.def2,'stroke-width':2.4});s.appendChild(p);
    dTipOn(p,s,`<b>${escH(dTX('dProbTip',{p:g.p,y:g.y}))}</b><br><small>${escH(TX('dProbSrc'))}</small>`);dKey(p,dTX('dProbTip',{p:g.p,y:g.y}),()=>{});
    dText(s,px(g.y),py(g.p)-10,dTX('dPct',{n:g.p}),{'text-anchor':'middle',fill:c.ink,'font-weight':700});});
  // the readout: chance by our most likely year and by the deadline, read off the line
  const rl=probAt(l),rn=probAt(nd),box=$('dProb');
  box.insertAdjacentHTML('beforeend',`<p class="dread">${[rl!=null?escH(dTX('dProbBy',{y:fmtQ(clockNow.likely),p:Math.round(rl)})):'',rn!=null?escH(dTX('dProbByNcsc',{y:Math.floor(nd),p:Math.round(rn)})):''].filter(Boolean).join(' · ')}</p>`+
    dLegend([[c.def2,TX('dProbLeg')],[c.thr,TX('dLegLikely')],['rgba(255,158,61,.35)',TX('dLegRange')],[c.def,TX('dLegNcsc')]])+`<p class="dnote">${escH(TX('dProbNote'))}</p>`);
}
function drawClockHist(){
  const P=clock.positions,W=560,H=230,L=46,R=70,T=18,B=30,c=DASH_C();const s=dSvg('dClockHist',W,H,TX('dHistTitle'));if(!s)return;
  const t0=+new Date(P[0].date),t1=Math.max(Date.now(),+new Date(P[P.length-1].date)+864e5);
  const ys=P.flatMap(p=>[ymY(p.earliest),ymY(p.latest)+1/12]),y0=Math.floor(Math.min(...ys))-.5,y1=Math.ceil(Math.max(...ys))+.5;
  const px=t=>L+(t-t0)/(t1-t0)*(W-L-R),py=y=>T+(y1-y)/(y1-y0)*(H-T-B);
  for(let y=Math.ceil(y0);y<=y1;y++){s.appendChild(el('line',{x1:L,x2:W-R,y1:py(y),y2:py(y),stroke:c.line,'stroke-width':.6,opacity:.6}));dText(s,L-8,py(y)+4,y,{'text-anchor':'end'});}
  // step band earliest..latest and the most likely line, held until the next position
  const pts=P.map((p,i)=>({t:+new Date(p.date),e:ymY(p.earliest),l:ymY(p.likely),h:ymY(p.latest)+1/12,p})),end=t1;
  let band='',top='',bot='',line='';
  pts.forEach((q,i)=>{const nx=i<pts.length-1?pts[i+1].t:end;top+=`${i?'L':'M'}${px(q.t)} ${py(q.h)} L${px(nx)} ${py(q.h)} `;line+=`${i?'L':'M'}${px(q.t)} ${py(q.l)} L${px(nx)} ${py(q.l)} `;});
  for(let i=pts.length-1;i>=0;i--){const q=pts[i],nx=i<pts.length-1?pts[i+1].t:end;bot+=`L${px(nx)} ${py(q.e)} L${px(q.t)} ${py(q.e)} `;}
  s.appendChild(el('path',{d:top+bot+'Z',fill:c.thr,opacity:.16}));
  s.appendChild(el('path',{d:line,fill:'none',stroke:c.thr,'stroke-width':2.6,'stroke-linejoin':'round'}));
  // NCSC deadline as a reference line
  const nd=nTarget.getUTCFullYear()+(nTarget.getUTCMonth()+1)/12;if(nd>y0&&nd<y1){s.appendChild(el('line',{x1:L,x2:W-R,y1:py(nd),y2:py(nd),stroke:c.def,'stroke-dasharray':'4 4','stroke-width':1.4}));dText(s,W-R+6,py(nd)+4,TX('dNcsc'),{fill:c.def2,'font-weight':700});}
  pts.forEach(q=>{const d=el('circle',{cx:px(q.t),cy:py(q.l),r:5,fill:c.bg,stroke:c.thr,'stroke-width':2.4});s.appendChild(d);
    dTipOn(d,s,`<b>${escH(fmt(q.p.date))}</b><br>${escH(TX('dQdayLikely'))}: ${escH(fmtQ(q.p.likely))}<br>${escH(dTX('dRange',{a:fmtQ(q.p.earliest),b:fmtQ(q.p.latest)}))}${q.p.by?'<br>'+escH(q.p.by):''}`);});
  const last=pts[pts.length-1];dText(s,W-R+6,py(last.l)+4,fmtQ(clockNow.likely),{fill:c.thr2,'font-weight':700,'font-size':12});
  dText(s,px(t0),H-8,fmt(P[0].date),{'text-anchor':'start'});dText(s,W-R,H-8,TX('trackToday'),{'text-anchor':'end',fill:c.ink});
  $('dClockHist').insertAdjacentHTML('beforeend',dLegend([[c.thr,TX('dLegLikely')],['rgba(255,158,61,.35)',TX('dLegRange')],[c.def,TX('dLegNcsc')]]));
}
let _evKind=null;
function drawEvMonth(){
  const c=DASH_C(),st=dState('dEvMonth',6),sig=((window.signals&&signals.signals)||[]).filter(g=>!_evKind||(g.kind||'other')===_evKind);
  dBars({id:'dEvMonth',W:360,title:TX('dEvTitle'),groups:MONTHS(st.range).map((m,i,a)=>({k:m,lab:monLab(m),full:fmtYM(m),cur:i===a.length-1})),
    keys:[['closer',c.thr,DIR.closer||'closer'],['disputed',c.thr2,DIR.disputed||'disputed'],['none',c.faint,DIR.none||'none'],['further',c.def,DIR.further||'further']],
    recs:(m,k)=>sig.filter(g=>String(g.date).slice(0,7)===m&&(g.direction||'none')===k),item:dSigItem,
    ranges:[[6,TX('dRange6')],[12,TX('dRange12')]],
    filter:_evKind?{lab:dTX('dKindOnly',{k:TX('kind_'+_evKind)||_evKind}),clear:()=>evKind(null)}:null});
}
function evKind(k){_evKind=_evKind===k?null:k;drawEvMonth();drawEvKind();
  document.querySelectorAll('#ticker .tki').forEach(t=>t.classList.toggle('hl',!!_evKind&&t.classList.contains('tki-'+_evKind)));}
function drawEvKind(){
  const sig=(window.signals&&signals.signals)||[],c=DASH_C(),W=360,H=230,cx=110,cy=115,R=88,r=56;
  const pal={attack:c.alert,estimate:c.thr,hardware:c.def,deadline:c.def2,survey:'#b48cff',other:c.faint};
  const by={};sig.forEach(g=>{const k=g.kind||'other';by[k]=(by[k]||0)+1;});
  const ent=Object.entries(by).sort((a,b)=>b[1]-a[1]),tot=ent.reduce((a,[,n])=>a+n,0);const s=dSvg('dEvKind',W,H,TX('dKindTitle'));if(!s||!tot)return;
  let a0=-Math.PI/2;
  ent.forEach(([k,n])=>{const a1=a0+n/tot*Math.PI*2,big=a1-a0>Math.PI?1:0,p=(rr,a)=>`${cx+rr*Math.cos(a)} ${cy+rr*Math.sin(a)}`;
    const d=`M${p(R,a0)} A${R} ${R} 0 ${big} 1 ${p(R,a1-.012)} L${p(r,a1-.012)} A${r} ${r} 0 ${big} 0 ${p(r,a0)} Z`;
    const seg=el('path',{d,fill:pal[k]||c.faint,class:'dseg',opacity:_evKind&&_evKind!==k?.25:1});s.appendChild(seg);dTipOn(seg,s,`<b>${escH(TX('kind_'+k)||k)}</b><br>${n} / ${tot}<br><small>${escH(TX('dKindTap'))}</small>`,()=>evKind(k));dKey(seg,`${TX('kind_'+k)||k}: ${n}`,()=>evKind(k));a0=a1;});
  // the centre and an All row clear the choice (5.7)
  const allF=()=>{if(_evKind)evKind(_evKind);},ch=el('circle',{cx,cy,r:r-4,fill:'transparent',class:'dhit dkall'});s.appendChild(ch);dTipOn(ch,s,`<b>${escH(TX('dKindAll'))}</b><br>${tot}<br><small>${escH(TX('dKindAllTap'))}</small>`,allF);dKey(ch,`${TX('dKindAll')}: ${tot}`,allF);
  dText(s,cx,cy-2,tot,{'text-anchor':'middle','font-size':30,'font-weight':700,fill:c.ink,'font-family':'inherit',style:'pointer-events:none'});
  dText(s,cx,cy+18,TX('dKindCentre'),{'text-anchor':'middle',style:'pointer-events:none'});
  {const y=26,hit=el('rect',{x:220,y:y-16,width:W-220,height:26,rx:6,fill:!_evKind?c.def:'transparent',opacity:!_evKind?.12:1,class:'dhit dkall','aria-pressed':String(!_evKind)});s.appendChild(hit);dTipOn(hit,s,`<b>${escH(TX('dKindAll'))}</b><br><small>${escH(TX('dKindAllTap'))}</small>`,allF);dKey(hit,`${TX('dKindAll')}: ${tot}`,allF);
    s.appendChild(el('circle',{cx:232,cy:y-4,r:6,fill:'none',stroke:c.ink,'stroke-width':1.5,style:'pointer-events:none'}));
    dText(s,246,y,TX('dKindAll'),{fill:c.ink,'font-family':'inherit','font-size':12.5,'font-weight':!_evKind?700:400,style:'pointer-events:none'});dText(s,W-6,y,tot,{'text-anchor':'end',fill:c.muted,'font-weight':700,style:'pointer-events:none'});}
  ent.slice(0,6).forEach(([k,n],i)=>{const y=54+i*28,hit=el('rect',{x:220,y:y-16,width:W-220,height:26,rx:6,fill:_evKind===k?c.def:'transparent',opacity:_evKind===k?.12:1,class:'dhit'});s.appendChild(hit);dTipOn(hit,s,`<b>${escH(TX('kind_'+k)||k)}</b><br><small>${escH(TX('dKindTap'))}</small>`,()=>evKind(k));s.appendChild(el('rect',{x:226,y:y-10,width:12,height:12,rx:3,fill:pal[k]||c.faint,style:'pointer-events:none'}));
    dText(s,246,y,TX('kind_'+k)||k,{fill:c.ink,'font-family':'inherit','font-size':12.5,style:'pointer-events:none'});dText(s,W-6,y,n,{'text-anchor':'end',fill:c.muted,'font-weight':700,style:'pointer-events:none'});});
  dGrow(s);
}

/* ---------- Trends: the gap in four numbers ---------- */
function dashTrends(){
  const floor=model.targets.rsa.floor,rep=collapse.builtReported||[],mb=rep.reduce((a,p)=>p.y>a.y?p:a,{y:0,x:0}),xr=Math.round(crossover(floor));
  dMount('trends',dTiles([
    {k:TX('dNeeded'),v:dNum(floor),s:escH(TX('dNeededSub')),cls:'thr'},
    {k:TX('dBuilt'),v:dNum(mb.y),s:escH(dTX('dBuiltSub',{y:mb.x}))},
    {k:TX('dGap'),v:'×'+dNum(floor/Math.max(1,mb.y)),s:escH(TX('dGapSub')),cls:'thr'},
    {k:TX('dMeet'),v:isFinite(xr)?String(xr):'–',s:escH(TX('dMeetSub'))}])+`<div class="dgrid g2">${dCard('dEvMonth',TX('dEvTitle'),TX('dEvSub'))}${dCard('dEvKind',TX('dKindTitle'),TX('dKindSub'))}</div>`);
  drawEvMonth();drawEvKind();
  // Stage 4 research (data/research.json): promised vs delivered, and post-quantum traffic share; shown once there is data
  const RT=Object.values((window.research&&research.tasks)||{}),rm=RT.filter(t=>t.kind==='roadmap'&&t.items&&t.items.length),pq=RT.filter(t=>t.kind==='metric').flatMap(t=>t.items||[]);
  const box=$('dash-trends');if(box&&(rm.length||pq.length)){box.insertAdjacentHTML('beforeend',`<div class="dgrid g2 drsch">${rm.length?dCard('dPvd',TX('pvdTitle'),TX('pvdSub')):''}${pq.length?dCard('dPqt',TX('pqtTitle'),TX('pqtSub')):''}</div>`);
    if(rm.length)drawPvd(rm);if(pq.length)drawPqt(pq);}
}
function rsItem(x,badge,col){return{k:badge,col,badge,date:x.date?fmt(x.date):'',title:x.what||x.l||(x.share!=null?x.share+'%':''),text:'“'+x.quote+'”',url:x.url,src:x.title||''};}
function drawPvd(rm){
  const c=DASH_C(),W=dW(560),RH=52,L=100,R=16,T=14,H=T+rm.length*RH+30,all=rm.flatMap(t=>t.items),ys=all.map(x=>x.year);
  const x0=Math.min(...ys,Math.floor(NOW_Y))-.5,x1=Math.max(...ys,Math.ceil(NOW_Y))+.5,px=v=>L+(v-x0)/(x1-x0)*(W-L-R);
  const s=dSvg('dPvd',W,H,TX('pvdTitle'));if(!s)return;
  for(let y=Math.ceil(x0);y<=x1;y++){s.appendChild(el('line',{x1:px(y),x2:px(y),y1:T,y2:H-24,stroke:c.line,'stroke-width':.6,opacity:.5}));if(W>420||y%2===0)dText(s,px(y),H-8,y,{'text-anchor':'middle'});}
  s.appendChild(el('line',{x1:px(NOW_Y),x2:px(NOW_Y),y1:T,y2:H-24,stroke:c.def,'stroke-dasharray':'3 3','stroke-width':1.2}));
  rm.forEach((t,i)=>{const y=T+i*RH+RH/2;dText(s,L-10,y+4,t.company,{'text-anchor':'end',fill:c.ink,'font-family':'inherit','font-size':13});
    s.appendChild(el('line',{x1:L,x2:W-R,y1:y,y2:y,stroke:c.line,'stroke-width':1}));
    const open=()=>dDrawer(t.company+' · '+TX('pvdTitle'),[['promised',TX('pvdPromised'),c.thr],['delivered',TX('pvdDelivered'),c.def]].map(([k,lab,col])=>({k,lab,col,items:t.items.filter(x=>x.type===k).sort((a,b)=>a.year-b.year).map(x=>({...rsItem(x,lab,col),title:x.year+' · '+x.what}))})),TX('pvdNote'));
    t.items.forEach(x=>{const pr=x.type==='promised',cy=y+(pr?-9:9),n=el('circle',{cx:px(x.year),cy,r:7,class:'dhit pvd'+(pr?' pr':''),fill:pr?'none':c.def,stroke:pr?c.thr:c.def,'stroke-width':2.2,tabindex:0,'aria-label':`${t.company} ${x.year}: ${x.what}`});
      s.appendChild(n);dTipOn(n,s,`<b>${escH(x.year+' · '+(pr?TX('pvdPromised'):TX('pvdDelivered')))}</b><br>${escH(x.what)}`,open);n.addEventListener('keydown',e=>{if(e.key==='Enter')open();});});});
  $('dPvd').insertAdjacentHTML('beforeend',dLegend([[c.thr,TX('pvdPromised')],[c.def,TX('pvdDelivered')]])+`<p class="dnote">${escH(TX('pvdNote'))}</p>`);
}
function drawPqt(pq){
  const c=DASH_C(),W=dW(520),H=230,L=40,R=16,T=14,B=28,P=pq.slice().sort((a,b)=>a.month.localeCompare(b.month));
  const mv=m=>+m.slice(0,4)+(+m.slice(5,7)-1)/12,xs=P.map(p=>mv(p.month)),x0=Math.min(...xs,NOW_Y-1)-.2,x1=Math.max(...xs,NOW_Y)+.2,top=Math.min(100,Math.ceil(Math.max(...P.map(p=>p.share))/20)*20+20);
  const px=v=>L+(v-x0)/(x1-x0)*(W-L-R),py=v=>T+(1-v/top)*(H-T-B);const s=dSvg('dPqt',W,H,TX('pqtTitle'));if(!s)return;
  for(let v=0;v<=top;v+=20){s.appendChild(el('line',{x1:L,x2:W-R,y1:py(v),y2:py(v),stroke:c.line,'stroke-width':.6,opacity:.6}));dText(s,L-6,py(v)+4,v+'%',{'text-anchor':'end'});}
  for(let y=Math.ceil(x0);y<=x1;y++)dText(s,px(y),H-8,y,{'text-anchor':'middle'});
  s.appendChild(el('polyline',{points:P.map((p,i)=>px(xs[i])+','+py(p.share)).join(' '),fill:'none',stroke:c.def,'stroke-width':2.4}));
  const open=()=>dDrawer(TX('pqtTitle'),[{k:'pq',lab:TX('pqtTitle'),col:c.def,items:P.slice().reverse().map(p=>({...rsItem(p,fmtYM(p.month),c.def),title:p.share+'% · '+fmtYM(p.month)}))}],TX('pqtNote'));
  P.forEach((p,i)=>{const n=el('circle',{cx:px(xs[i]),cy:py(p.share),r:6,class:'dhit pqt',fill:c.def,stroke:c.bg,'stroke-width':2,tabindex:0,'aria-label':`${fmtYM(p.month)}: ${p.share}%`});s.appendChild(n);
    dTipOn(n,s,`<b>${escH(p.share+'% · '+fmtYM(p.month))}</b>`,open);n.addEventListener('keydown',e=>{if(e.key==='Enter')open();});});
  const last=P[P.length-1];dText(s,px(xs[xs.length-1])-8,py(last.share)-12,last.share+'%',{'text-anchor':'end',fill:c.ink,'font-weight':700,'font-size':13});
  $('dPqt').insertAdjacentHTML('beforeend',`<p class="dnote">${escH(TX('pqtNote'))}</p>`);
}

/* ---------- Stack: every layer as one bar ---------- */
function dashStack(){
  const h=window.stackViews&&stackViews.history;if(!h||!h.length)return;const last=h[h.length-1];
  const names=[...new Set(last.models.flatMap(m=>m.components.map(x=>x.name)))];
  const rows=names.map(n=>{const g=last.models.map(m=>({m:m.model,c:m.components.find(x=>x.name===n)})).filter(x=>x.c);return{n,g,avg:g.reduce((a,x)=>a+x.c.gauge,0)/g.length};});
  const lo=rows.reduce((a,b)=>b.avg<a.avg?b:a),hi=rows.reduce((a,b)=>b.avg>a.avg?b:a);
  dMount('stack',`<p class="dplain">${dTX('dStackPlain',{lo:escH(lo.n),lov:Math.round(lo.avg),hi:escH(hi.n),hiv:Math.round(hi.avg)})}</p>`+dCard('dStackBars',TX('dStackTitle'),dTX('dStackSub',{d:fmt(last.date)})));
  const c=DASH_C(),W=innerWidth>=1200?1200:760,RH=34,L=190,R=60,T=10,H=T+rows.length*RH+26;const s=dSvg('dStackBars',W,H,TX('dStackTitle'));if(!s)return;
  const px=v=>L+v/100*(W-L-R);
  [0,25,50,75,100].forEach(v=>{s.appendChild(el('line',{x1:px(v),x2:px(v),y1:T,y2:H-22,stroke:c.line,'stroke-width':.6,opacity:.6}));dText(s,px(v),H-6,v,{'text-anchor':'middle'});});
  rows.forEach((r,i)=>{const y=T+i*RH+RH/2,col=r.avg<20?c.alert:r.avg<50?c.thr:c.def;
    dText(s,L-10,y+4,r.n.length>24?r.n.slice(0,23)+'…':r.n,{'text-anchor':'end',fill:c.ink,'font-family':'inherit','font-size':13});
    s.appendChild(el('rect',{x:px(0),y:y-9,width:px(100)-px(0),height:18,rx:9,fill:c.line,opacity:.45}));
    const b=el('rect',{x:px(0),y:y-9,width:Math.max(4,px(r.avg)-px(0)),height:18,rx:9,fill:col});s.appendChild(b);
    r.g.forEach(x=>s.appendChild(el('line',{x1:px(x.c.gauge),x2:px(x.c.gauge),y1:y-13,y2:y+13,stroke:c.ink,'stroke-width':2,opacity:.8})));
    dText(s,px(r.avg)+8,y+4,Math.round(r.avg),{fill:c.ink,'font-weight':700});
    dTipOn(b,s,`<b>${escH(r.n)}</b><br>${r.g.map(x=>`${escH(x.m)}: ${x.c.gauge} (${escH(x.c.change||'')})`).join('<br>')}`);});
  $('dStackBars').insertAdjacentHTML('beforeend',dLegend([[c.alert,TX('dStackLow')],[c.thr,TX('dStackMid')],[c.def,TX('dStackHigh')],[c.ink,TX('dStackModel')]]));
}

/* ---------- Threats: numbers, reports by month, flaws by year ---------- */
function dashThreats(){
  const sig=(window.signals&&signals.signals)||[],th=sig.filter(g=>g.threat),since=new Date(Date.now()-90*864e5).toISOString().slice(0,10);
  const nv=(window.vulns||[]).filter(v=>v.isNew),kev=nv.filter(v=>v.kev).length;
  // 5.6: one plain sentence on why this tab matters for Q-Day, then the key numbers, then the landscape with its key
  dMount('threats',`<p class="dplain" id="thWhy">${escH(TX('thWhy_'+thF.story))}</p>`+dTiles([
    {k:TX('dThReports'),v:String(th.filter(g=>g.date>=since).length),s:escH(TX('dThReportsSub'))},
    {k:TX('dThNew'),v:String(nv.length),s:escH(dTX('dThNewSub',{n:kev})),cls:nv.length?'thr':''},
    {k:TX('dThPqc'),v:String(th.filter(g=>g.threat==='pqc-attack').length),s:escH(TX('dThPqcSub'))},
    {k:TX('dThQc'),v:String(th.filter(g=>g.threat==='quantum-cryptanalysis').length),s:escH(TX('dThQcSub')),cls:'thr'}]));
  const land=$('chartVuln')&&$('chartVuln').closest('.chart'),dt=$('dash-threats');if(land&&dt&&dt.nextElementSibling!==land)dt.after(land);
  // the quantum threat reports chart beside the weekly feed of the same reports
  let pair=$('thPair');if(land&&!pair){pair=document.createElement('div');pair.id='thPair';pair.className='dgrid g2 thpair ai5';land.after(pair);}
  if(pair){const feed=$('threatFeed');pair.innerHTML=dCard('dThMonth',TX('dThMonthTitle'),TX('dThMonthSub'));if(feed)pair.appendChild(feed);}
  // filters for the landscape, the strip and the list: new this month, and a year range
  const cf=$('catFilter');if(cf&&!$('thCtl')){const d=document.createElement('div');d.id='thCtl';d.className='thctl';
    d.innerHTML=`<span>${escH(TX('thFilterLbl'))}</span><button type="button" class="catchip" data-th="new" aria-pressed="false">${escH(TX('thNewOnly'))}</button>`+
      [[0,'thYearsAll'],[10,'thYears10'],[5,'thYears5']].map(([n,k])=>`<button type="button" class="catchip thy" data-y="${n}" aria-pressed="${n===0}">${escH(TX(k))}</button>`).join('')+`<small>${escH(TX('thNewRing'))}</small>`;
    cf.after(d);d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.th==='new'){thF.newOnly=!thF.newOnly;b.setAttribute('aria-pressed',String(thF.newOnly));}
      else{const n=+b.dataset.y;thF.from=n?new Date().getUTCFullYear()-n+1:0;d.querySelectorAll('.thy').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}
      drawVulnCluster();buildVulns();buildAttacks();});}
  // the key sits right above the chart, so both are on screen together: key (categories, Show, hint), chart, flaws strip, sources
  if(land&&cf){const svg=$('chartVuln'),hint=land.querySelector('.cathint');let key=$('thKey');
    if(!key){key=document.createElement('div');key.id='thKey';key.className='thkey';svg.before(key);}
    // the two stories (5.8.0)
    if(!$('thStory')){const st=document.createElement('div');st.id='thStory';st.className='thctl thstory';st.setAttribute('role','group');st.setAttribute('aria-label',TX('thStoryLbl'));
      st.innerHTML=`<span>${escH(TX('thStoryLbl'))}</span>`+[['crypto','thStoryCrypto'],['hard','thStoryHard'],['both','thStoryBoth']].map(([k,l])=>`<button type="button" class="catchip" data-s="${k}" aria-pressed="${k===thF.story}">${escH(TX(l))}</button>`).join('');
      st.addEventListener('click',e=>{const b=e.target.closest('button');if(b)setThStory(b.dataset.s);});key.prepend(st);}
    key.appendChild(cf);
    // what the two shades of the ransomware layer are, with their sources (5.7)
    let vn=$('volNote');if(!vn){vn=document.createElement('div');vn.id='volNote';vn.className='volnote';key.appendChild(vn);}
    {const V=volSeries(),u=o=>{const k=Object.keys(o).sort();for(let i=k.length-1;i>=0;i--)if(o[k[i]].url)return o[k[i]];return null;},f=u(V.fbi),l=u(V.leak),a=d=>d?` <a href="${safeUrl(d.url)}" target="_blank" rel="noopener">${escH(d.title||TX('volSrc'))} ↗</a>`:'';
      vn.innerHTML=(Object.keys(V.fbi).length?`<span><i class="vs s"></i>${escH(TX('volKeyFbi'))}${a(f)}</span>`:'')+(Object.keys(V.leak).length?`<span><i class="vs f"></i>${escH(TX('volKeyLeak'))}${a(l)}</span>`:'')+`<span class="vfl">${escH(TX('volFloor'))}</span>`;
      vn.hidden=!volShown();}
    if($('thCtl'))key.appendChild($('thCtl'));if(hint)key.appendChild(hint);
    if(!$('dThYear')){const w=document.createElement('div');w.className='dstrip';
      w.innerHTML=`<div class="dsh"><b>${escH(TX('dThYearTitle'))}</b><span>${escH(TX('dThYearSub'))}</span></div><div id="dThYear"></div>`;svg.after(w);}
    const src=$('chartVulnSrc');if(src)land.appendChild(src);}
  // the list's sort buttons and its count
  const so=$('thSort');if(so&&!so.childElementCount){so.innerHTML=`<span>${escH(TX('thSortLbl'))}</span>`+[['year','thSortYear'],['score','thSortScore'],['name','thSortName']].map(([k,l])=>`<button type="button" class="catchip" data-s="${k}" aria-pressed="${k===thSort}" onclick="setThSort('${k}')">${escH(TX(l))}</button>`).join('');}
  thListCount();
  const m=$('dThMonth');if(m&&!m.parentElement.querySelector('.dnote'))m.insertAdjacentHTML('afterend',`<p class="dnote">${escH(TX('dThMonthNote'))}</p>`);
  drawThMonth();drawThYear();
}
function drawThMonth(){
  const c=DASH_C(),st=dState('dThMonth',6),th=((window.signals&&signals.signals)||[]).filter(g=>g.threat);
  dBars({id:'dThMonth',W:520,title:TX('dThMonthTitle'),groups:MONTHS(st.range).map((m,i,a)=>({k:m,lab:monLab(m),full:fmtYM(m),cur:i===a.length-1})),
    keys:[['quantum-cryptanalysis',c.thr],['pqc-attack','#b48cff'],['classical-break',c.alert],['hndl',c.def2],['warning',c.def]].map(([k,col])=>[k,col,THR[k]||k]),
    recs:(m,k)=>th.filter(g=>String(g.date).slice(0,7)===m&&g.threat===k),item:dSigItem,ranges:[[6,TX('dRange6')],[12,TX('dRange12')]]});
}
function drawThYear(){
  const box=$('dThYear'),cv=$('chartVuln');if(!box||!cv)return;
  const V=(window.vulns||[]).filter(v=>!catOff[v.cat]&&(typeof thOk!=='function'||thOk(v))),A=(window.vulns||[]).concat(window.attacks||[]),c=DASH_C();
  // the same year axis as the landscape above (see drawVulnCluster in app.js)
  const x0=+cv.dataset.x0||Math.min(...A.map(v=>v.year))-1,x1=+cv.dataset.x1||new Date().getUTCFullYear()+1,W=540,H=78,L=42,R=18,T=6,B=18;
  const s=dSvg('dThYear',W,H,TX('dThYearTitle'));if(!s)return;const cw=cv.getBoundingClientRect().width;if(cw>50){s.style.maxWidth=cw+'px';s.style.maxHeight='none';s.style.margin='0 auto';}
  const px=x=>L+(x-x0)/(x1-x0)*(W-L-R),bw=Math.max(4,(W-L-R)/(x1-x0)*.62),cy=new Date().getUTCFullYear();
  const by={};V.forEach(v=>{(by[v.year]=by[v.year]||[]).push(v);});const mx=Math.max(1,...Object.values(by).map(a=>a.length));
  const py=n=>H-B-n/mx*(H-T-B);
  s.appendChild(el('line',{x1:L,x2:W-R,y1:H-B,y2:H-B,stroke:c.line,'stroke-width':1}));dText(s,L-6,py(mx)+8,mx,{'text-anchor':'end','font-size':9});
  for(let y=Math.ceil(x0);y<=x1;y++){const a=by[y]||[];if(!a.length)continue;let n=0;
    Object.keys(catMeta).forEach(k=>{const m=a.filter(v=>v.cat===k).length;if(!m)return;
      s.appendChild(el('rect',{x:px(y)-bw/2,y:py(n+m),width:bw,height:py(n)-py(n+m),fill:catMeta[k].color,rx:1.5,class:'dbar',opacity:y===cy?1:.85}));n+=m;});
    const hit=el('rect',{x:px(y)-bw/2-3,y:T,width:bw+6,height:H-T-B,fill:'transparent',class:'dhit'});s.appendChild(hit);
    const open=()=>dDrawer(dTX('dThYearDrw',{y}),Object.keys(catMeta).map(k=>({k,lab:catMeta[k].label,col:catMeta[k].color,
      items:a.filter(v=>v.cat===k).map(v=>({date:String(v.year),badge:catMeta[k].label,title:`${v.name} (${v.cve})`,url:v.url,src:v.cvss!=null?dTX('dCvss',{n:v.cvss}):'',text:v.desc||v.affects||''}))})));
    dTipOn(hit,s,`<b>${y}</b><br>${escH(dTX('dThYearTip',{n:a.length}))}`,open);dKey(hit,`${y}: ${a.length}`,open);}
  yearTicks(x0,x1-.5,2).forEach(t=>dText(s,px(t),H-4,t,{'text-anchor':'middle','font-size':9}));
}
// the feed: one line per report, tap to open the detail
function tfiTog(r){const open=!r.classList.contains('open');r.classList.toggle('open',open);r.setAttribute('aria-expanded',String(open));}
function dashFeed(){const f=$('threatFeed');if(!f)return;f.classList.add('compact');
  f.querySelectorAll('.tfi').forEach(r=>{if(r.dataset.d)return;r.dataset.d='1';r.setAttribute('role','button');r.setAttribute('tabindex','0');r.setAttribute('aria-expanded','false');
    r.addEventListener('click',e=>{if(e.target.closest('a'))return;tfiTog(r);});r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tfiTog(r);}});});}
// the landscape chart: labels that would overlap are hidden (the marker keeps its tip)
function dashDeclutter(svg){if(!svg)return;const kept=[];
  svg.querySelectorAll('circle.ai5').forEach(c=>{const r=+c.getAttribute('r'),x=+c.getAttribute('cx'),y=+c.getAttribute('cy');kept.push({x:x-r,y:y-r,w:2*r,h:2*r});});
  // the markers themselves: a label may not cover another point (its own sits just below it)
  svg.querySelectorAll('.pt').forEach(c=>{try{const b=c.getBBox();kept.push({x:b.x+1,y:b.y+1,w:b.width-2,h:b.height-2});}catch(e){}});
  svg.querySelectorAll('text.ai5:not([data-p])').forEach(t=>{const fs=+t.getAttribute('font-size')||8,w=t.textContent.length*fs*.62,a=t.getAttribute('text-anchor'),x0=+t.getAttribute('x');kept.push({x:a==='end'?x0-w:a==='middle'?x0-w/2:x0,y:+t.getAttribute('y')-fs,w,h:fs+2});});
  // each label, most important first, tries above its point, then below, right and left; hidden only if none fits
  [...svg.querySelectorAll('text[data-p]')].sort((a,b)=>b.dataset.p-a.dataset.p).forEach(t=>{const fs=+t.getAttribute('font-size')||7,w=t.textContent.length*fs*.62;
    const cx=+t.dataset.cx,cy=+t.dataset.cy,r=+t.dataset.r,x0=+t.getAttribute('x'),y0=+t.getAttribute('y');
    const at=[[x0,y0]].concat(isFinite(cx)?[[cx,cy+r+fs+3],[cx+r+4+w/2,cy+fs*.35],[cx-r-4-w/2,cy+fs*.35]]:[]);
    const fit=at.map(([x,y])=>({x:x-w/2,y:y-fs,w,h:fs+1,ax:x,ay:y})).find(b=>!kept.some(k=>b.x<k.x+k.w&&k.x<b.x+b.w&&b.y<k.y+k.h&&k.y<b.y+b.h));
    if(!fit){t.style.display='none';return;}t.style.display='';t.setAttribute('x',fit.ax);t.setAttribute('y',fit.ay);kept.push(fit);});}

/* ---------- Readiness: a heat grid of the five scores ---------- */
let _heatAll=false,_heatSort=-1;
function dashReady(){
  const V=(window.vendors||[]).map(v=>({...v,tot:(v.s||[]).reduce((a,b)=>a+b,0)})).sort((a,b)=>b.tot-a.tot);if(!V.length)return;
  const med=V[Math.floor(V.length/2)].tot,ent=(window.readiness&&readiness.entities)||[],withS=ent.filter(e=>(e.products||[]).length||(e.plans||[]).length).length;
  const at=$('view-vendors').querySelector('.aidisc');
  dMount('vendors',dTiles([
    {k:TX('dRdTracked'),v:String(V.length+((window.orgs||[]).length)),s:escH(dTX('dRdTrackedSub',{v:V.length,o:(window.orgs||[]).length}))},
    {k:TX('dRdTop'),v:escH(V[0].n),s:escH(dTX('dRdScore',{n:V[0].tot}))},
    {k:TX('dRdMedian'),v:String(med),s:escH(TX('dRdMedianSub'))},
    {k:TX('dRdChecked'),v:String(withS),s:escH(TX('dRdCheckedSub'))}])+dCard('dHeat',TX('dHeatTitle'),TX('dHeatSub'),'heat'),at||undefined);
  drawHeat();
}
function drawHeat(){
  const box=$('dHeat');if(!box)return;const V=(window.vendors||[]).map(v=>({...v,tot:(v.s||[]).reduce((a,b)=>a+b,0)})).sort((a,b)=>_heatSort<0?b.tot-a.tot:((b.s||[])[_heatSort]||0)-((a.s||[])[_heatSort]||0)||b.tot-a.tot);
  const labs=sublabels.map(x=>String(x).replace(/\s*\/\s*\d+$/,'')),show=_heatAll?V:V.slice(0,12),c=DASH_C();
  const sec=k=>(vendSectors[k]||{}).color||c.faint;
  box.innerHTML=`<div class="hgrid" style="--hc:${labs.length}"><div class="hh"></div>${labs.map((l,i)=>`<button type="button" class="hh hs" data-c="${i}" aria-pressed="${_heatSort===i}">${escH(l)}</button>`).join('')}<button type="button" class="hh hs" data-c="-1" aria-pressed="${_heatSort<0}">${escH(TX('dHeatTotal'))}</button>`+
    show.map(v=>`<div class="hn" title="${escH(fillTX('scoredAt',{d:fmtYM(v.scored||TX('scoredOrig'))}))}"><i style="background:${sec(v.sec)}"></i>${escH(v.n)}<small class="hage">${escH(fmtYM(v.scored||TX('scoredOrig')))}</small></div>`+(v.s||[]).map((x,i)=>{const f=x/(submax[i]||1);
      const hue=Math.round(18+Math.max(0,Math.min(1,(f-.35)/.65))*154);return `<div class="hc" style="--f:${f.toFixed(2)};--h:${hue};--a:${(.28+f*.5).toFixed(2)}" title="${escH(v.n)} · ${escH(labs[i])}: ${x}/${submax[i]}"><span>${x}</span></div>`;}).join('')+
      `<div class="ht"><b>${v.tot}</b><span class="hb"><i style="width:${v.tot}%"></i></span></div>`).join('')+`</div>`+
    (V.length>12?`<button class="disc hmore" onclick="_heatAll=!_heatAll;drawHeat()">${escH(_heatAll?TX('dHeatLess'):dTX('dHeatMore',{n:V.length}))}</button>`:'')+
    dLegend(Object.entries(vendSectors).map(([k,m])=>[m.color,m.label]))+`<p class="cnote">${escH(TX('dHeatSort'))}</p>`;
  box.querySelectorAll('.hs').forEach(b=>b.addEventListener('click',()=>{_heatSort=+b.dataset.c;drawHeat();}));
}

function dashMotion(){const m=$('motion');if(!m)return;const ops=m.querySelector('.mops');if(!ops||m.querySelector('.mopsbtn'))return;
  const n=ops.querySelectorAll('.mop').length,b=document.createElement('button');b.className='disc mopsbtn';b.setAttribute('aria-expanded','false');
  b.textContent=dTX('dReasonMore',{n});ops.hidden=true;ops.before(b);
  b.addEventListener('click',()=>{ops.hidden=!ops.hidden;b.setAttribute('aria-expanded',String(!ops.hidden));b.textContent=ops.hidden?dTX('dReasonMore',{n}):TX('dReasonLess');});}
function dashLog(){['changelog','planNew'].forEach(id=>{const box=$(id);if(!box)return;box.classList.add('compactlog');
  box.querySelectorAll('.logitem.new').forEach(r=>{if(r.dataset.d)return;r.dataset.d='1';r.setAttribute('tabindex','0');r.setAttribute('role','button');r.setAttribute('aria-expanded','false');
    const t=()=>{const o=!r.classList.contains('open');r.classList.toggle('open',o);r.setAttribute('aria-expanded',String(o));};
    r.addEventListener('click',e=>{if(!e.target.closest('a'))t();});r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();t();}});});});}

/* ---------- Readiness: sectors, not named organisations. A sector's score is the middle of its organisations'
   public signals; organisations appear only as examples, with what they have said and the links, no score. ---------- */
function secStats(){return Object.keys(orgSectors).map(k=>{const m=orgs.filter(o=>o.sec===k),sc=m.map(o=>o.score).sort((a,b)=>a-b);
  if(!sc.length)return null;const mid=sc.length%2?sc[(sc.length-1)/2]:(sc[sc.length/2-1]+sc[sc.length/2])/2;
  return{k,lab:orgSectors[k].label,col:orgSectors[k].color,med:Math.round(mid),lo:sc[0],hi:sc[sc.length-1],n:m.length,m,low:m.length<2};}).filter(Boolean).sort((a,b)=>(a.low-b.low)||(b.med-a.med));}
function drawSectors(){const svg=$('chartOrgs');if(!svg||!window.orgs||!orgs.length)return;svg.innerHTML='';
  const c=DASH_C(),S=secStats(),narrow=innerWidth<700,W=narrow?360:540,L=narrow?112:170,R=narrow?30:40,T=26,RH=narrow?48:52,H=T+S.length*RH+10;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('aria-label',TX('secAria'));
  const x=v=>L+v/100*(W-L-R),bands=TX('secBands').split(',');
  [[0,20],[20,40],[40,65],[65,100]].forEach(([a,b],i)=>{svg.appendChild(el('rect',{x:x(a),y:T-4,width:x(b)-x(a),height:S.length*RH,fill:c.ink,opacity:i%2?.015:.04}));
    dText(svg,(x(a)+x(b))/2,T-10,bands[i]||'',{'text-anchor':'middle','font-size':narrow?7.5:9,'letter-spacing':narrow?'.04em':'.12em'});});
  S.forEach((s,i)=>{const y=T+i*RH+RH/2-4;
    dText(svg,L-8,y-2,narrow?s.lab.replace(/ & .*/,''):s.lab,{'text-anchor':'end','font-size':narrow?12:13,fill:c.ink,'font-family':'var(--sans,sans-serif)'});
    dText(svg,L-8,y+14,s.low?TX('secLowLab'):dTX(s.n===1?'secOne':'secMany',{n:s.n}),{'text-anchor':'end','font-size':10,fill:s.low?c.thr2:c.faint});
    // a sector resting on a single view is shown grey and kept out of the ranking
    svg.appendChild(el('rect',{x:x(0),y:y-9,width:x(s.med)-x(0),height:18,rx:6,fill:s.low?c.faint:s.col,opacity:s.low?.35:.85,class:'dbarh','stroke-dasharray':s.low?'3 3':null,stroke:s.low?c.faint:null}));
    if(s.hi>s.lo){svg.appendChild(el('line',{x1:x(s.lo),x2:x(s.hi),y1:y,y2:y,stroke:c.ink,'stroke-width':1.5,opacity:.7}));
      [s.lo,s.hi].forEach(v=>svg.appendChild(el('line',{x1:x(v),x2:x(v),y1:y-6,y2:y+6,stroke:c.ink,'stroke-width':1.5,opacity:.7})));}
    dText(svg,x(Math.max(s.med,s.hi))+8,y+4,String(s.med),{'font-size':13,'font-weight':700,fill:c.ink});
    const hit=el('rect',{x:0,y:y-RH/2+4,width:W,height:RH,fill:'transparent',class:'secbar'});svg.appendChild(hit);
    const open=()=>secDrawer(s);dTipOn(hit,svg,`<b>${escH(s.lab)}</b><br>${escH(dTX('secTip',{m:s.med,lo:s.lo,hi:s.hi,n:s.n}))}${s.low?'<br><small>'+escH(TX('secLowTip'))+'</small>':''}`,open);dKey(hit,`${s.lab}: ${s.med}`,open);});
  dGrow(svg);
  drawSecExamples(S);
}
const plain=h=>{const d=document.createElement('div');d.innerHTML=h||'';return d.textContent;};
function secDrawer(S){dDrawer(S.lab,[{k:S.k,col:S.col,lab:S.lab,items:S.m.map(o=>({badge:S.lab,col:S.col,title:o.n,text:plain(o.what),url:o.ev&&o.ev[0]&&o.ev[0][1],src:o.ev&&o.ev[0]&&o.ev[0][0],
  extra:(o.ev||[]).slice(1).map(e=>` <a class="srclink" href="${safeUrl(e[1])}" target="_blank" rel="noopener">${escH(e[0])} ↗</a>`).join('')}))}],TX('secDrawerSub'));}
function drawSecExamples(S){const svg=$('chartOrgs');let box=$('secEx');
  if(!box){box=document.createElement('div');box.id='secEx';box.className='ai5 secex';svg.after(box);
    box.addEventListener('click',e=>{const b=e.target.closest('.secorg');if(b)showOrgInfo(b.dataset.org);});}
  box.innerHTML=`<p class="seclab">${escH(TX('secExLab'))}</p>`+S.map(s=>`<div class="secrow" id="secx-${s.k}"><span class="secname" style="color:${s.col}">${escH(s.lab)}</span>`+
    s.m.map(o=>`<button class="secorg" data-org="${escH(o.n)}">${escH(o.n)}</button>`).join('')+`</div>`).join('');
}
function showOrgExample(name){const o=orgs.find(x=>x.n===name);if(!o)return;const box=$('orgInfo'),col=orgSectors[o.sec].color;
  const orig='<p style="margin:8px 0 6px">'+o.what+'</p>'+chk('orgs.json','['+orgs.indexOf(o)+'].what');
  box.innerHTML='<button class="cox" onclick="closeCallout(\'orgInfo\')" aria-label="Close">×</button>'+
    `<b style="color:${col}">${escH(o.n)}</b> <span class="vconf">${escH(orgSectors[o.sec].label)} · ${escH(TX('secExample'))}</span>`+
    (readyBlock('org',o.n,orig)||orig)+'<div class="vevd">'+o.ev.map(e=>`<a class="srclink" href="${safeUrl(e[1])}" target="_blank" rel="noopener">${escH(e[0])} ↗</a>`).join('')+'</div>'+
    verdictBlock('org',o.n)+`<p class="cnote">${escH(TX('secNoScore'))}</p>`;
  box.hidden=false;box.scrollIntoView({behavior:'smooth',block:'nearest'});}
function dashSectors(){const card=$('chartOrgs')&&$('chartOrgs').closest('.chart');if(!card)return;card.classList.add('seccard');
  const h=card.querySelector('h3'),sub=card.querySelector('.csub'),hint=card.querySelector('.cathint');
  if(h)h.textContent=TX('secTitle');const vl=document.querySelector('#view-vendors .vhead .lab');if(vl)vl.textContent=TX('secTabHead');if(sub)sub.textContent=TX('secSub');if(hint)hint.innerHTML=TX('secHint');
  const vh=$('chartVendors')&&$('chartVendors').closest('.chart').querySelector('h3');
  if(vh&&!vh.querySelector('.vpub')){const sp=document.createElement('span');sp.className='ai5 vpub';sp.textContent=TX('vendPublic');vh.insertBefore(sp,vh.querySelector('button'));}
  drawSectors();}

/* ---------- "This week" ticker under the header: the week's AI summary (from checked sources) and the newest checked
   evidence. Follows the tab (or All); pauses on hover or focus; a still list for reduced motion; a swipe strip on phones. ---------- */
let _tkAll=false,_tkPaused=false,_tkTab='clocks';
const TK_TAB={attack:'threats',threat:'threats',deadline:'plan',estimate:'trends',hardware:'trends',survey:'trends',other:'trends'};
function tkItems(tab){const T=(window.takeaways&&takeaways.tabs)||{},out=[],wk=Date.now()-7*864e5;
  const tabs=_tkAll?Object.keys(T):[tab];
  tabs.forEach(t=>((T[t]||{}).sentences||[]).forEach(x=>{const c=(x.cites||[]).find(c=>c.url);
    out.push({kind:'week',lab:TX('tkKindWeek'),text:x.text,tab:t,url:c&&c.url,src:c?TX('tkSources'):'',date:(T[t]||{}).date,isNew:false});}));
  newSignals(g=>_tkAll||tab==='clocks'||TK_TAB[g.kind]===tab).slice(0,_tkAll||tab==='clocks'?10:6).forEach(g=>{
    out.push({kind:g.kind,lab:TX('tkKind_'+g.kind)||g.kind,text:g.title,tab:TK_TAB[g.kind],url:g.source&&g.source.url,src:g.source&&(g.source.publisher||g.source.title)||'',date:g.date,isNew:Date.parse(g.date)>=wk});});
  return out;}
function tkItemHTML(it,i){const tag=it.url?'a':'button',attr=it.url?`href="${safeUrl(it.url)}" target="_blank" rel="noopener"`:`type="button" data-tab="${escH(it.tab)}"`;
  return `<${tag} class="tki tki-${escH(it.kind)}" ${attr}>${it.isNew?`<span class="tknew">${escH(TX('tkNew'))}</span>`:''}<span class="tkb">${escH(it.lab)}</span>`+
    `<span class="tkt">${escH(it.text)}</span><span class="tks">${[it.src,it.date&&fmt(it.date)].filter(Boolean).map(escH).join(' · ')}</span></${tag}>`;}
function buildTicker(tab){_tkTab=tab||_tkTab;const main=document.querySelector('.appmain');if(!main)return;
  let box=$('ticker');
  if(!box){box=document.createElement('div');box.id='ticker';box.className='ai5 ticker';box.setAttribute('role','region');box.setAttribute('aria-label',TX('tkHead'));main.prepend(box);
    box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.tab){showView(b.dataset.tab);tkRead();}
      else if(b.classList.contains('tkall')){_tkAll=!_tkAll;buildTicker();}
      else if(b.classList.contains('tkpause')){_tkPaused=!_tkPaused;box.classList.toggle('paused',_tkPaused);b.setAttribute('aria-pressed',String(_tkPaused));b.textContent=TX(_tkPaused?'tkPlay':'tkPause');}
      else if(b.classList.contains('tkread'))tkRead();});}
  let it=tkItems(_tkTab);if(!it.length&&!_tkAll){_tkAll=true;it=tkItems(_tkTab);_tkAll=false;}
  const still=reduceMotion()||innerWidth<700,list=it.map(tkItemHTML).join('');
  const hasWeek=!!document.querySelector('#view-'+_tkTab+' .aitk');
  box.classList.toggle('still',still);box.classList.toggle('paused',_tkPaused);
  box.innerHTML=`<div class="tkhd"><span class="tklab">${escH(TX('tkHead'))}</span><small class="tkai">${escH(TX('tkAiLab'))}</small></div>`+
    `<div class="tkview"><div class="tktrack">${list}${still?'':`<span class="tkdup" aria-hidden="true">${list}</span>`}</div></div>`+
    `<div class="tkctl"><button type="button" class="tkall" aria-pressed="${_tkAll}">${escH(TX(_tkAll?'tkAllOn':'tkAllOff'))}</button>`+
    (still?'':`<button type="button" class="tkpause" aria-pressed="${_tkPaused}">${escH(TX(_tkPaused?'tkPlay':'tkPause'))}</button>`)+
    (hasWeek?`<button type="button" class="tkread">${escH(TX('tkReadAll'))}</button>`:'')+`</div>`;
  box.querySelectorAll('.tkdup .tki').forEach(a=>a.setAttribute('tabindex','-1'));
  if(!still){const tr=box.querySelector('.tktrack');requestAnimationFrame(()=>{tr.style.setProperty('--tkdur',Math.max(30,Math.round(tr.scrollWidth/2/45))+'s');});}
}
function tkRead(){const w=document.querySelector('#view-'+_tkTab+' .aitk');if(!w)return;w.classList.add('tkshow','open');
  const m=w.querySelector('.tkmore');if(m){m.setAttribute('aria-expanded','true');m.textContent=TX('weekLess');}
  w.scrollIntoView({behavior:'smooth',block:'nearest'});}

/* ---------- header: the Q-Day status chip, with the full answer behind it ---------- */
function buildChip(){const bar=document.querySelector('.appbar');if(!bar||typeof clockNow==='undefined'||!clockNow)return;
  let chip=$('qChip'),pop=$('qPop');
  if(!chip){const w=bar.querySelector('.wordmark'),tag=document.createElement('span');tag.className='ai5 htag';tag.innerHTML=TX('hTag');w.after(tag);
    chip=document.createElement('button');chip.id='qChip';chip.type='button';chip.className='ai5 qchip';chip.setAttribute('aria-expanded','false');chip.setAttribute('aria-controls','qPop');tag.after(chip);
    pop=document.createElement('div');pop.id='qPop';pop.className='ai5 qpop';pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label',TX('chipAI'));bar.after(pop);
    const shut=()=>{pop.hidden=true;chip.setAttribute('aria-expanded','false');};
    chip.addEventListener('click',e=>{e.stopPropagation();const o=pop.hidden;pop.hidden=!o;chip.setAttribute('aria-expanded',String(o));});
    document.addEventListener('click',e=>{if(!pop.hidden&&!pop.contains(e.target))shut();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){shut();chip.focus();}});}
  const gap=(qTarget-nTarget)/864e5/365.25,g=Math.abs(gap).toFixed(1),d=fmtQ(clockNow[AXES[scen]]);
  chip.innerHTML=`<small>${escH(TX('chipAI'))}</small><b>${escH(dTX('chipQ',{d}))}</b><span class="qhd">${escH(dTX(gap>=0?'chipHead':'chipLate',{g}))}</span><span class="qi" aria-hidden="true">ⓘ</span>`;
  const a=$('qAnswer');
  pop.innerHTML=(a?a.innerHTML:'')+`<p class="qnot">${escH(TX('chipNot'))}</p><button type="button" class="disc" onclick="$('qPop').hidden=true;hmenuAct('how')">${escH(TX('chipHow'))}</button>`;
}

/* ---------- Clocks hero (5.1): the two clocks first, each with a ring of time gone since the post-quantum standards
   were published, and a headroom gauge between them. Animated with the timeline on every visit. ---------- */
const RING_R=42,RING_C=2*Math.PI*RING_R;
function heroBuild(){const v=$('view-clocks'),cl=v&&v.querySelector('.clocks');if(!cl||cl.dataset.hero)return;cl.dataset.hero='1';
  const head=v.querySelector('.hero-head'),sr=$('srCountdown'),ctl=$('scenario')&&$('scenario').closest('.controls'),sw=$('scenWrap');
  head.after(cl);cl.after(sr);if(ctl){sr.after(ctl);if(sw)ctl.after(sw);}
  const qd=$('qDef');if(qd)(sw||ctl||sr).after(qd);
  cl.classList.add('hero');
  cl.querySelectorAll('.cl').forEach(c=>{const r=document.createElement('div');r.className='cring';
    r.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rb" cx="50" cy="50" r="${RING_R}"/><circle class="rf" cx="50" cy="50" r="${RING_R}" stroke-dasharray="${RING_C.toFixed(1)}" stroke-dashoffset="${RING_C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><div class="crt"><b>–</b><span>${escH(TX('ringLeft'))}</span></div>`;
    const h=document.createElement('div'),t=document.createElement('div');h.className='clhead';t.className='clt';
    c.querySelector('.tag').before(h);h.append(t,r);['.tag','.sub','.date'].forEach(q=>{const e=c.querySelector(':scope>'+q);if(e)t.appendChild(e);});});
  // the scenario buttons go inside the Q-Day clock, under its date
  const sc=$('scenario'),th=cl.querySelector('.cl.threat .clhead');if(sc&&th){th.after(sc);sc.classList.add('inclock');sc.addEventListener('click',e=>e.stopPropagation());sc.addEventListener('keydown',e=>e.stopPropagation());}
  const b=$('buffer');if(b&&!b.querySelector('.hgauge')){const g=document.createElement('div');g.className='hgauge';g.setAttribute('aria-hidden','true');
    g.innerHTML='<i class="hn"></i><i class="hp"></i><b></b>';b.appendChild(g);const k=document.createElement('div');k.className='hgk';k.innerHTML=`<span>${escH(TX('gaugeLate'))}</span><span>${escH(TX('gaugeAhead'))}</span>`;b.appendChild(k);}
}
function heroOrder(){const d=$('dash-clocks'),m=document.querySelector('#view-clocks .mcta-wrap')||$('qTimeline');if(d&&m)m.after(d);}
function heroUpdate(animate){const v=$('view-clocks');if(!v||!v.querySelector('.cring'))return;
  const start=Date.parse(TX('ringStart')),now=Date.now(),still=!animate||reduceMotion();
  const set=(c,target)=>{const r=c.querySelector('.rf'),t=c.querySelector('.crt b'),f=Math.max(0,Math.min(1,(now-start)/(target-start))),yrs=Math.max(0,(target-now)/864e5/365.25);
    c.querySelector('.cring').title=fillTX('ringTip',{p:Math.round(f*100),d:fmt(start)});
    const off=(RING_C*(1-f)).toFixed(1);
    if(still){r.style.transition='none';r.setAttribute('stroke-dashoffset',off);t.textContent=yrs.toFixed(1);return;}
    r.style.transition='none';r.setAttribute('stroke-dashoffset',RING_C.toFixed(1));r.getBoundingClientRect();
    r.style.transition='stroke-dashoffset 1.7s cubic-bezier(.2,.7,.2,1) .25s';r.setAttribute('stroke-dashoffset',off);
    const t0=performance.now()+250,d=1700,g=tm=>{const k=Math.max(0,Math.min(1,(tm-t0)/d)),e=1-Math.pow(1-k,3);t.textContent=(yrs*e).toFixed(1);if(k<1)requestAnimationFrame(g);};requestAnimationFrame(g);};
  const cq=v.querySelector('.cl.threat'),cd=v.querySelector('.cl.defence');if(cq)set(cq,+qTarget);if(cd)set(cd,+nTarget);
  const gap=(qTarget-nTarget)/864e5/365.25,w=Math.min(Math.abs(gap),5)/5*50,hp=v.querySelector('.hgauge .hp'),hn=v.querySelector('.hgauge .hn');
  if(hp&&hn){[hp,hn].forEach(x=>{x.style.transition='none';x.style.width='0';});
    const go=()=>{(gap>=0?hp:hn).style.width=w.toFixed(1)+'%';};
    if(still)go();else{hp.getBoundingClientRect();[hp,hn].forEach(x=>x.style.transition='width 1.2s cubic-bezier(.2,.7,.2,1) 1.1s');go();}}
  if(!still){v.querySelector('.clocks').classList.remove('intro');void v.offsetWidth;v.querySelector('.clocks').classList.add('intro');}
}

/* ---------- Interactive charts (5.1): one behaviour for every bar chart. Hover or tap a column for its breakdown;
   tap it (Enter on the keyboard) for the items behind it in a side panel (a sheet on phones); legend entries switch
   series on and off; a range switch where it helps; bars grow in the first time they are seen. ---------- */
const _dst={};
function dState(id,range){return _dst[id]||(_dst[id]={hidden:new Set(),range});}
function dKey(node,label,act){node.setAttribute('tabindex','0');node.setAttribute('role','button');node.setAttribute('aria-label',label);
  node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act();}
    else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const all=[...node.ownerSVGElement.querySelectorAll('[tabindex="0"]')],i=all.indexOf(node),n=all[i+(e.key==='ArrowRight'?1:-1)];if(n){e.preventDefault();n.focus();}}});}
function dSigItem(g){return{k:g.direction||g.threat||g.kind,date:sigDate(g),badge:TX('tkKind_'+(g.kind||'other'))||g.kind,title:g.title,url:g.source&&g.source.url,src:g.source&&(g.source.publisher||g.source.title)||'',text:g.summary||''};}
function dBars(o){
  const st=dState(o.id),c=DASH_C(),W=dW(o.W||520),H=236,L=30,R=10,T=18,B=30,box=$(o.id);if(!box)return;
  const keys=o.keys.filter(([k])=>!st.hidden.has(k)),cnt=o.groups.map(g=>keys.map(([k])=>o.recs(g.k,k).length));
  const mx=Math.max(1,...cnt.map(a=>a.reduce((x,y)=>x+y,0)));const s=dSvg(o.id,W,H,o.title);if(!s)return;
  const bw=(W-L-R)/o.groups.length,py=v=>T+(1-v/mx)*(H-T-B);
  [0,Math.ceil(mx/2),mx].forEach(v=>{s.appendChild(el('line',{x1:L,x2:W-R,y1:py(v),y2:py(v),stroke:c.line,'stroke-width':.6,opacity:.6}));dText(s,L-6,py(v)+4,v,{'text-anchor':'end'});});
  o.groups.forEach((g,i)=>{let acc=0;const x=L+i*bw+bw*.16,w=bw*.68;
    const bg=el('rect',{x:L+i*bw+1,y:T-8,width:bw-2,height:H-T-B+8,rx:6,fill:c.def,opacity:g.cur?.07:0,class:'dcolbg'});s.appendChild(bg);
    keys.forEach(([k,col],j)=>{const n=cnt[i][j];if(!n)return;s.appendChild(el('rect',{x,y:py(acc+n),width:w,height:py(acc)-py(acc+n),rx:3,fill:col,class:'dbar'}));acc+=n;});
    if(acc)dText(s,x+w/2,py(acc)-5,acc,{'text-anchor':'middle',fill:c.ink,'font-weight':700,class:'dtot'});
    if(g.lab)dText(s,x+w/2,H-10,g.lab,{'text-anchor':'middle',fill:g.cur?c.ink:c.faint,'font-weight':g.cur?700:400});
    const tip=`<b>${escH(g.full)}</b>`+(acc?keys.map(([k,col,lab],j)=>cnt[i][j]?`<br><i class="tdot" style="background:${col}"></i>${escH(lab)}: <b>${cnt[i][j]}</b>`:'').join('')+`<br><small>${escH(TX('dTapItems'))}</small>`:`<br>${escH(TX('drwNone'))}`);
    const hit=el('rect',{x:L+i*bw,y:T-8,width:bw,height:H-T-B+30,fill:'transparent',class:'dhit'});s.appendChild(hit);
    const open=()=>dDrawer(`${o.title} · ${g.full}`,keys.map(([k,col,lab])=>({k,col,lab,items:o.recs(g.k,k).map(o.item)})));
    dTipOn(hit,s,tip,acc?open:undefined);dKey(hit,`${g.full}: ${acc}`,open);
    hit.addEventListener('pointerenter',()=>bg.setAttribute('opacity',.14));hit.addEventListener('pointerleave',()=>bg.setAttribute('opacity',g.cur?.07:0));});
  // controls: legend switches, range, an active filter
  const leg=`<div class="dleg dlegb">${o.keys.filter(([k])=>o.groups.some(g=>o.recs(g.k,k).length)).map(([k,col,lab])=>`<button type="button" data-k="${escH(k)}" aria-pressed="${!st.hidden.has(k)}"><i style="background:${col}"></i>${escH(lab)}</button>`).join('')}</div>`;
  const ctl=(o.ranges?`<div class="dctl">${o.ranges.map(([n,lab])=>`<button type="button" data-r="${n}" aria-pressed="${st.range===n}">${escH(lab)}</button>`).join('')}</div>`:'')+
    (o.filter?`<div class="dfilt">${escH(o.filter.lab)} <button type="button" class="dfx">${escH(TX('dKindClear'))}</button></div>`:'');
  if(ctl)box.insertAdjacentHTML('afterbegin',ctl);box.insertAdjacentHTML('beforeend',leg);
  const redraw=()=>{({dEvMonth:drawEvMonth,dThMonth:drawThMonth})[o.id]();};
  box.querySelectorAll('.dlegb button').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.k;if(st.hidden.has(k))st.hidden.delete(k);else if(o.keys.length-st.hidden.size>1)st.hidden.add(k);redraw();}));
  box.querySelectorAll('.dctl button').forEach(b=>b.addEventListener('click',()=>{st.range=+b.dataset.r;redraw();}));
  const fx=box.querySelector('.dfx');if(fx)fx.addEventListener('click',o.filter.clear);
  dGrow(s);
}
// bars grow (and slices fade) in the first time the chart scrolls into view; straight away after a redraw
const _grown=new WeakSet();let _growIO=null;
function dGrow(svg){if(!svg||reduceMotion())return;const card=svg.closest('.dcard')||svg.parentElement;
  const run=()=>{svg.querySelectorAll('.dbar,.dbarh').forEach((r,i)=>r.animate([{transform:r.classList.contains('dbarh')?'scaleX(0)':'scaleY(0)'},{transform:'none'}],{duration:650,delay:Math.min(i*28,500),easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'}));
    svg.querySelectorAll('.dseg').forEach((r,i)=>r.animate([{opacity:0},{opacity:r.getAttribute('opacity')||1}],{duration:500,delay:i*70,fill:'backwards'}));};
  if(_grown.has(card)){return;}
  if(!('IntersectionObserver' in window)){_grown.add(card);return run();}
  _growIO=_growIO||new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){_growIO.unobserve(e.target);_grown.add(e.target);const f=e.target._grow;if(f)f();}}),{threshold:.25});
  card._grow=run;_growIO.observe(card);}
// the side panel (a sheet from the bottom on phones) listing the items behind a bar
function dDrawer(title,groups,sub){let d=$('ddrawer');
  if(!d){d=document.createElement('div');d.id='ddrawer';d.className='ddrawer';d.setAttribute('role','dialog');d.setAttribute('aria-modal','false');d.hidden=true;document.body.appendChild(d);
    d.addEventListener('click',e=>{if(e.target.closest('.dxc'))dDrawerClose();const f=e.target.closest('.dchip');if(f){d.querySelectorAll('.dchip').forEach(b=>b.setAttribute('aria-pressed',String(b===f)));
      const k=f.dataset.k;d.querySelectorAll('.ditem').forEach(it=>it.hidden=!!k&&it.dataset.k!==k);}});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!d.hidden)dDrawerClose();});
    document.addEventListener('pointerdown',e=>{if(!d.hidden&&!dPanel.pin&&!d.contains(e.target)&&!e.target.closest('.dhit,.dseg,.hcard,.secbar,.pt'))dDrawerClose();});
    dPanelWire(d);}
  const all=groups.flatMap(g=>g.items.map(it=>({...it,k:g.k,col:it.col||g.col,glab:g.lab}))),n=all.length;
  d.innerHTML=`<div class="dbar0"><button type="button" class="dgrip" aria-label="${escH(TX('drwGrip'))}" title="${escH(TX('drwGrip'))}">⠿</button><span class="dtools"><button type="button" class="dfs" data-f="-1" aria-label="${escH(TX('drwSmaller'))}">A−</button><button type="button" class="dfs" data-f="1" aria-label="${escH(TX('drwBigger'))}">A+</button>`+
    `<button type="button" class="dpin" aria-pressed="${dPanel.pin}" title="${escH(TX('drwPinTip'))}">${escH(TX('drwPin'))}</button><button type="button" class="dxc" aria-label="${escH(TX('drwClose'))}">×</button></span></div>`+
    `<div class="dh"><div><b>${escH(title)}</b><small>${escH(sub||dTX(n===1?'drwOne':'drwCount',{n}))}</small></div></div>`+
    (groups.filter(g=>g.items.length).length>1?`<div class="dchips"><button type="button" class="dchip" aria-pressed="true" data-k="">${escH(TX('drwAll'))}</button>${groups.filter(g=>g.items.length).map(g=>`<button type="button" class="dchip" aria-pressed="false" data-k="${escH(g.k)}"><i style="background:${g.col}"></i>${escH(g.lab)} ${g.items.length}</button>`).join('')}</div>`:'')+
    `<div class="dlist">${n?all.map(it=>`<div class="ditem" data-k="${escH(it.k)}"><div class="dm"><span class="dbad" style="--c:${it.col||'var(--defence)'}">${escH(it.badge||it.glab||'')}</span>${it.date?`<time>${escH(it.date)}</time>`:''}</div>`+
      `<b>${escH(it.title)}</b>${it.text?`<p>${escH(it.text)}</p>`:''}${it.url?`<a class="srclink" href="${safeUrl(it.url)}" target="_blank" rel="noopener">${escH(it.src||TX('tkSources'))} ↗</a>`:it.src?`<small>${escH(it.src)}</small>`:''}${it.extra||''}</div>`).join(''):`<p class="dnone">${escH(TX('drwNone'))}</p>`}</div>`;
  d.insertAdjacentHTML('beforeend','<span class="dres" aria-hidden="true"></span>');dPanelApply(d);
  const was=!d.hidden;d.hidden=false;requestAnimationFrame(()=>d.classList.add('open'));const b=d.querySelector('.dxc');if(b&&!was)b.focus({preventScroll:true});}
// the panel can be moved (drag the grip), resized (the corner), its text made larger or smaller, and kept open;
// all remembered in this browser. Double-click the grip to put it back. Phones: a sheet dragged taller or shorter.
const DP_KEY='qday_panel';let dPanel={pin:false,fs:1};try{dPanel=Object.assign(dPanel,JSON.parse(localStorage.getItem(DP_KEY)||'{}'));}catch(e){}
const dpSave=()=>{try{localStorage.setItem(DP_KEY,JSON.stringify(dPanel));}catch(e){}};
const dpPhone=()=>innerWidth<700;
function dPanelApply(d){d=d||$('ddrawer');if(!d)return;d.style.setProperty('--dz',dPanel.fs);
  const st=d.style;['left','top','right','bottom','width','height'].forEach(k=>st[k]='');
  if(dpPhone()){if(dPanel.ph)st.height=Math.min(92,Math.max(25,dPanel.ph))+'vh';}
  else if(dPanel.x!=null){const w=Math.min(dPanel.w||420,innerWidth-16),h=Math.min(dPanel.h||innerHeight-88,innerHeight-16);
    st.width=w+'px';st.height=h+'px';st.left=Math.max(8,Math.min(innerWidth-w-8,dPanel.x))+'px';st.top=Math.max(8,Math.min(innerHeight-h-8,dPanel.y))+'px';st.right='auto';st.bottom='auto';}
  const p=d.querySelector('.dpin');if(p)p.setAttribute('aria-pressed',String(!!dPanel.pin));d.classList.toggle('pinned',!!dPanel.pin);}
function dPanelWire(d){
  d.addEventListener('click',e=>{const f=e.target.closest('.dfs');if(f){dPanel.fs=Math.round(Math.min(1.6,Math.max(.8,dPanel.fs+(+f.dataset.f)*.1))*10)/10;dpSave();dPanelApply(d);}
    if(e.target.closest('.dpin')){dPanel.pin=!dPanel.pin;dpSave();dPanelApply(d);}});
  d.addEventListener('dblclick',e=>{if(e.target.closest('.dgrip')){['x','y','w','h','ph'].forEach(k=>delete dPanel[k]);dpSave();dPanelApply(d);}});
  let drag=null;
  d.addEventListener('pointerdown',e=>{const g=e.target.closest('.dgrip'),r=e.target.closest('.dres');if(!g&&!r)return;e.preventDefault();
    const b=d.getBoundingClientRect();drag={g:!!g,sx:e.clientX,sy:e.clientY,b};try{e.target.setPointerCapture(e.pointerId);}catch(er){}});
  d.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy,b=drag.b;
    if(dpPhone()){dPanel.ph=Math.round((b.height-dy)/innerHeight*100);}
    else if(drag.g){dPanel.x=b.left+dx;dPanel.y=b.top+dy;dPanel.w=b.width;dPanel.h=b.height;}
    else{dPanel.x=b.left;dPanel.y=b.top;dPanel.w=Math.max(280,b.width+dx);dPanel.h=Math.max(220,b.height+dy);}
    dPanelApply(d);});
  const end=()=>{if(drag){drag=null;dpSave();}};d.addEventListener('pointerup',end);d.addEventListener('pointercancel',end);
  addEventListener('resize',()=>{if(!d.hidden)dPanelApply(d);});}
function dDrawerClose(){const d=$('ddrawer');if(!d)return;d.classList.remove('open');d.hidden=true;}

// text size for the whole page (⋮ menu), remembered in this browser
function pageFsApply(){let z=1;try{z=+localStorage.getItem('qday_fs')||1;}catch(e){}const m=document.querySelector('.appmain');if(m)m.style.zoom=z===1?'':String(z);document.documentElement.dataset.fs=z;}
function pageFs(d){let z=1;try{z=+localStorage.getItem('qday_fs')||1;}catch(e){}z=d===0?1:Math.round(Math.min(1.4,Math.max(.85,z+d*.1))*100)/100;
  try{localStorage.setItem('qday_fs',String(z));}catch(e){}pageFsApply();dispatchEvent(new Event('resize'));}
pageFsApply();
// Tapping a point on the Threats chart opens it in the side panel; "Show its card" goes to the card below
let _ptCard=null;
function dShowCard(){const c=_ptCard;if(c){dDrawerClose();_ftc(c[0],c[1]);}}
const _ftc=window.focusThreatCard;
window.focusThreatCard=function(kind,key){const x=kind==='v'?vulns.find(v=>v.cve===key):attacks.find(a=>a.name===key);if(!x)return _ftc(kind,key);_ptCard=[kind,key];
  const pl=t=>String(t||'').replace(/<[^>]+>/g,'').trim(),row=(l,t)=>t?`<p class="drow"><b>${escH(l)}</b> ${escH(t)}</p>`:'';
  const btn=`<button type="button" class="disc dcardbtn" onclick="dShowCard()">${escH(TX('drwCard'))}</button>`;
  if(kind==='v'){const m=catMeta[x.cat]||{},aff=/^see the record$/i.test(pl(x.affects))?'':pl(x.affects),held=!pl(x.desc)&&!aff;
    dDrawer(pl(x.name),[{k:x.cat,lab:m.label,col:m.color,items:[{date:String(x.date||x.year),badge:m.label,col:m.color,title:`${x.cve}${x.cvss!=null?' · CVSS '+x.cvss:''}`,
      text:held?TX('thHeld'):pl(x.desc),url:x.url,src:pl(x.src)||'NVD',extra:(aff&&aff!==pl(x.desc)?row(TX('thAffects'),aff):'')+row(TX('thFix'),pl(x.fix))+btn}]}],x.isNew?TX(x.kev?'vulnNewKev':'vulnNew'):x.isRec?TX(x.kev?'vulnRecKev':'vulnRec'):String(x.year));}
  else{const m=akMeta[x.akind]||{};
    dDrawer(pl(x.name),[{k:x.akind,lab:m.label,col:m.color,items:[{date:String(x.date||x.year),badge:m.label,col:m.color,title:fillTX(x.rep?'atkImpactAi':'atkImpactEd',{n:x.impactScore}),
      text:pl(x.method)||TX('thHeld'),url:x.url,src:pl(x.src),extra:(x.rep?row(TX('atkSourceLbl'),pl(x.brand))+(x.quote?`<blockquote class="aquote">“${escH(pl(x.quote))}”</blockquote>`:''):row(TX('thTarget'),pl(x.brand))+row(TX('thAttrib'),pl(x.attribution)))+
        row(x.rep?TX('atkMeansLbl'):TX('atkImpactLbl'),pl(x.impact))+row(TX('thPrevent'),pl(x.prevented))+btn}]}],String(x.year));}};
/* ---------- start, and keep in step with the theme ---------- */
function dashAll(){
  [heroBuild,()=>heroUpdate(false),dashWeek,buildChip,()=>buildTicker(((document.querySelector('.view.active')||{}).id||'view-clocks').slice(5)),dashClocks,heroOrder,dashMotion,dashTrends,dashStack,dashThreats,dashFeed,dashReady,dashSectors,dashLog].forEach(f=>{try{f();}catch(e){console.error('dash',f.name,e);}});
}
(function(){
  const _dv=window.drawVulnCluster;if(_dv)window.drawVulnCluster=function(){_dv.apply(this,arguments);dashDeclutter($('chartVuln'));try{drawThYear();}catch(e){}};
  const _tt=window.toggleTheme;if(_tt)window.toggleTheme=function(){_tt.apply(this,arguments);try{drawClockHist();drawEvMonth();drawEvKind();dashStack();drawThMonth();drawThYear();drawHeat();drawSectors();}catch(e){}};
  window.drawOrgs=drawSectors;window.showOrgInfo=showOrgExample;
  const _bm=window.buildMotion;if(_bm)window.buildMotion=function(){_bm.apply(this,arguments);dashMotion();};
  const _bc=window.buildChangelog;if(_bc)window.buildChangelog=function(){_bc.apply(this,arguments);dashLog();};
  const _tf=window.drawThreatFeed;if(_tf)window.drawThreatFeed=function(){_tf.apply(this,arguments);dashFeed();};
  const _sv=window.showView;if(_sv)window.showView=function(v){_sv.apply(this,arguments);if(v!==_tkTab)try{buildTicker(v);}catch(e){}};
  const _dt=window.drawTimeline;if(_dt)window.drawTimeline=function(mode){_dt.apply(this,arguments);try{heroUpdate(!!mode);}catch(e){}};
  const _ss=window.setScenario;if(_ss)window.setScenario=function(){_ss.apply(this,arguments);try{if(tlShown)drawTimeline('short');else heroUpdate(false);}catch(e){}};
  const _ba=window.buildAnswer;if(_ba)window.buildAnswer=function(){_ba.apply(this,arguments);try{buildChip();}catch(e){}};
  let _tkW=innerWidth;addEventListener('resize',()=>{if((_tkW<700)!==(innerWidth<700)){_tkW=innerWidth;buildTicker();try{drawSectors();}catch(e){}}});
  dashAll();if(threatsCharted)dashDeclutter($('chartVuln'));
  // 5.7: every chart can be maximised (re-run as charts are drawn on first visit to a tab)
  const _sv2=window.showView;window.showView=function(){_sv2.apply(this,arguments);setTimeout(addMaxBtns,80);};
  addMaxBtns();
})();

/* 5.7: maximise any chart to the whole window. The real chart moves into view (not a copy), so hover, taps, filters,
   keys and the side panel keep working; it is redrawn at the new size. Close: the button, Esc or the back button. */
var MAX_SEL='.chart:not(.gmerged), .dcard, #planRace';
function maxable(c){return !c.closest('.ddrawer,.welcome,#hmenu')&&([...c.querySelectorAll('svg')].some(s=>s.childElementCount>3)||c.querySelector('.hc'));}
function addMaxBtns(){document.querySelectorAll(MAX_SEL).forEach(c=>{if(c.querySelector(':scope>.maxbtn')||!maxable(c))return;
  const b=document.createElement('button');b.type='button';b.className='maxbtn';b.setAttribute('aria-label',TX('maxOpen'));b.title=TX('maxOpen');
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="o" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><path class="x" d="M6 6l12 12M18 6L6 18"/></svg>';
  b.addEventListener('click',e=>{e.stopPropagation();c.classList.contains('maxed')?maxClose():maxOpen(c);});c.prepend(b);});}
var _maxEl=null;
function maxOpen(c){if(_maxEl)maxClose(true);_maxEl=c;c.classList.add('maxed');document.body.classList.add('hasmax');
  c.querySelectorAll('svg').forEach(s=>{if(s.childElementCount>3&&!s.closest('.maxbtn'))s.classList.add('maxsvg');});
  const b=c.querySelector(':scope>.maxbtn');if(b){b.setAttribute('aria-label',TX('maxClose'));b.title=TX('maxClose');b.focus({preventScroll:true});}
  if(innerWidth<700&&innerHeight>innerWidth){const h=document.createElement('div');h.className='maxhint';h.textContent=TX('maxTurn');c.appendChild(h);}
  c.scrollTop=0;try{history.pushState({qmax:1},'',location.href);}catch(e){}
  dispatchEvent(new Event('resize'));}
function maxClose(quiet){const c=_maxEl;if(!c)return;_maxEl=null;c.classList.remove('maxed');document.body.classList.remove('hasmax');
  c.querySelectorAll('.maxhint').forEach(h=>h.remove());c.querySelectorAll('.maxsvg').forEach(s=>s.classList.remove('maxsvg'));
  const b=c.querySelector(':scope>.maxbtn');if(b){b.setAttribute('aria-label',TX('maxOpen'));b.title=TX('maxOpen');}
  // the entry added on opening stays (going back through it changes nothing); it just stops being a full-screen one
  if(!quiet&&history.state&&history.state.qmax){try{history.replaceState(null,'',location.href);}catch(e){}}
  dispatchEvent(new Event('resize'));if(c.scrollIntoView)c.scrollIntoView({block:'nearest'});}
addEventListener('popstate',()=>{if(_maxEl)maxClose(true);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&_maxEl){const d=$('ddrawer');if(d&&!d.hidden)return;maxClose();}});
