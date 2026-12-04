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
function dTipOn(node,svg,html,click){node.style.cursor='pointer';
  node.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showTip(svg,e,html);});
  node.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(svg,e,html);});
  node.addEventListener('pointerleave',hideTip);
  tapOpen(node,e=>{showTip(svg,e,html);},click?e=>{hideTip();click(e);}:undefined);}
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
  const yrs=(ymDate(clockNow.likely)-nTarget)/(864e5*365.25),mv=monthsBetween(clockFirst.likely,clockNow.likely);
  const sig=(window.signals&&signals.signals)||[],thisM=new Date().toISOString().slice(0,7),inM=sig.filter(g=>String(g.date).slice(0,7)===thisM);
  const html=dTiles([
      {k:TX('dQdayLikely'),v:escH(fmtYM(clockNow.likely)),s:escH(dTX('dRange',{a:fmtYM(clockNow.earliest),b:fmtYM(clockNow.latest)})),cls:'thr'},
      {k:TX('dHeadroom'),v:escH(dTX(yrs>=0?'dYrsPlus':'dYrsMinus',{n:Math.abs(yrs).toFixed(1)})),s:escH(TX('dHeadroomSub')),cls:yrs>=0?'':'alert'},
      {k:TX('dMoved'),v:escH(mv===0?TX('dSame'):dTX(mv<0?'dEarlier':'dLater',{n:Math.abs(mv)})),s:escH(dTX('dSince',{d:fmt(clockFirst.date)}))},
      {k:TX('dEvidence'),v:String(inM.length),s:escH(dTX('dEvidenceSub',{n:inM.filter(g=>g.direction==='closer').length}))}])+
    `<div class="dgrid g3">${dCard('dClockHist',TX('dHistTitle'),TX('dHistSub'),'wide')}${dCard('dEvMonth',TX('dEvTitle'),TX('dEvSub'))}${dCard('dEvKind',TX('dKindTitle'),TX('dKindSub'))}</div>`;
  dMount('clocks',html,null,at);
  drawClockHist();drawEvMonth();drawEvKind();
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
    dTipOn(d,s,`<b>${escH(fmt(q.p.date))}</b><br>${escH(TX('dQdayLikely'))}: ${escH(fmtYM(q.p.likely))}<br>${escH(dTX('dRange',{a:fmtYM(q.p.earliest),b:fmtYM(q.p.latest)}))}${q.p.by?'<br>'+escH(q.p.by):''}`);});
  const last=pts[pts.length-1];dText(s,W-R+6,py(last.l)+4,fmtYM(clockNow.likely),{fill:c.thr2,'font-weight':700,'font-size':12});
  dText(s,px(t0),H-8,fmt(P[0].date),{'text-anchor':'start'});dText(s,W-R,H-8,TX('trackToday'),{'text-anchor':'end',fill:c.ink});
  $('dClockHist').insertAdjacentHTML('beforeend',dLegend([[c.thr,TX('dLegLikely')],['rgba(255,158,61,.35)',TX('dLegRange')],[c.def,TX('dLegNcsc')]]));
}
function drawEvMonth(){
  const sig=(window.signals&&signals.signals)||[],M=MONTHS(6),c=DASH_C(),W=dW(360),H=230,L=30,R=10,T=16,B=30;
  const keys=[['closer',c.thr],['disputed',c.thr2],['none',c.faint],['further',c.def]];
  const cnt=M.map(m=>Object.fromEntries(keys.map(([k])=>[k,sig.filter(g=>String(g.date).slice(0,7)===m&&(g.direction||'none')===k).length])));
  const mx=Math.max(1,...cnt.map(o=>Object.values(o).reduce((a,b)=>a+b,0)));const s=dSvg('dEvMonth',W,H,TX('dEvTitle'));if(!s)return;
  const bw=(W-L-R)/M.length,py=v=>T+(1-v/mx)*(H-T-B);
  [0,Math.ceil(mx/2),mx].forEach(v=>{s.appendChild(el('line',{x1:L,x2:W-R,y1:py(v),y2:py(v),stroke:c.line,'stroke-width':.6,opacity:.6}));dText(s,L-6,py(v)+4,v,{'text-anchor':'end'});});
  M.forEach((m,i)=>{let acc=0;const x=L+i*bw+bw*.18,w=bw*.64,cur=i===M.length-1;
    keys.forEach(([k,col])=>{const n=cnt[i][k];if(!n)return;const r=el('rect',{x,y:py(acc+n),width:w,height:py(acc)-py(acc+n),rx:3,fill:col,opacity:cur?1:.8});s.appendChild(r);
      dTipOn(r,s,`<b>${escH(fmtYM(m))}</b><br>${n} · ${escH(DIR[k]||k)}`);acc+=n;});
    const tot=acc;if(tot)dText(s,x+w/2,py(tot)-5,tot,{'text-anchor':'middle',fill:c.ink,'font-weight':700});
    dText(s,x+w/2,H-10,monLab(m),{'text-anchor':'middle',fill:cur?c.ink:c.faint,'font-weight':cur?700:400});});
  $('dEvMonth').insertAdjacentHTML('beforeend',dLegend(keys.filter(([k])=>cnt.some(o=>o[k])).map(([k,col])=>[col,DIR[k]||k])));
}
function drawEvKind(){
  const sig=(window.signals&&signals.signals)||[],c=DASH_C(),W=360,H=230,cx=110,cy=115,R=88,r=56;
  const pal={attack:c.alert,estimate:c.thr,hardware:c.def,deadline:c.def2,survey:'#b48cff',other:c.faint};
  const by={};sig.forEach(g=>{const k=g.kind||'other';by[k]=(by[k]||0)+1;});
  const ent=Object.entries(by).sort((a,b)=>b[1]-a[1]),tot=ent.reduce((a,[,n])=>a+n,0);const s=dSvg('dEvKind',W,H,TX('dKindTitle'));if(!s||!tot)return;
  let a0=-Math.PI/2;
  ent.forEach(([k,n])=>{const a1=a0+n/tot*Math.PI*2,big=a1-a0>Math.PI?1:0,p=(rr,a)=>`${cx+rr*Math.cos(a)} ${cy+rr*Math.sin(a)}`;
    const d=`M${p(R,a0)} A${R} ${R} 0 ${big} 1 ${p(R,a1-.012)} L${p(r,a1-.012)} A${r} ${r} 0 ${big} 0 ${p(r,a0)} Z`;
    const seg=el('path',{d,fill:pal[k]||c.faint});s.appendChild(seg);dTipOn(seg,s,`<b>${escH(TX('kind_'+k)||k)}</b><br>${n} / ${tot}`);a0=a1;});
  dText(s,cx,cy-2,tot,{'text-anchor':'middle','font-size':30,'font-weight':700,fill:c.ink,'font-family':'inherit'});
  dText(s,cx,cy+18,TX('dKindCentre'),{'text-anchor':'middle'});
  ent.slice(0,6).forEach(([k,n],i)=>{const y=40+i*28;s.appendChild(el('rect',{x:226,y:y-10,width:12,height:12,rx:3,fill:pal[k]||c.faint}));
    dText(s,246,y,TX('kind_'+k)||k,{fill:c.ink,'font-family':'inherit','font-size':12.5});dText(s,W-6,y,n,{'text-anchor':'end',fill:c.muted,'font-weight':700});});
}

/* ---------- Trends: the gap in four numbers ---------- */
function dashTrends(){
  const floor=model.targets.rsa.floor,rep=collapse.builtReported||[],mb=rep.reduce((a,p)=>p.y>a.y?p:a,{y:0,x:0}),xr=Math.round(crossover(floor));
  dMount('trends',dTiles([
    {k:TX('dNeeded'),v:dNum(floor),s:escH(TX('dNeededSub')),cls:'thr'},
    {k:TX('dBuilt'),v:dNum(mb.y),s:escH(dTX('dBuiltSub',{y:mb.x}))},
    {k:TX('dGap'),v:'×'+dNum(floor/Math.max(1,mb.y)),s:escH(TX('dGapSub')),cls:'thr'},
    {k:TX('dMeet'),v:isFinite(xr)?String(xr):'–',s:escH(TX('dMeetSub'))}]));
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
  dMount('threats',dTiles([
    {k:TX('dThReports'),v:String(th.filter(g=>g.date>=since).length),s:escH(TX('dThReportsSub'))},
    {k:TX('dThNew'),v:String(nv.length),s:escH(dTX('dThNewSub',{n:kev})),cls:nv.length?'thr':''},
    {k:TX('dThPqc'),v:String(th.filter(g=>g.threat==='pqc-attack').length),s:escH(TX('dThPqcSub'))},
    {k:TX('dThQc'),v:String(th.filter(g=>g.threat==='quantum-cryptanalysis').length),s:escH(TX('dThQcSub')),cls:'thr'}])+
    `<div class="dgrid g2">${dCard('dThMonth',TX('dThMonthTitle'),TX('dThMonthSub'))}${dCard('dThYear',TX('dThYearTitle'),TX('dThYearSub'))}</div>`);
  drawThMonth();drawThYear();
}
function drawThMonth(){
  const th=((window.signals&&signals.signals)||[]).filter(g=>g.threat),M=MONTHS(6),c=DASH_C(),W=dW(520),H=230,L=30,R=10,T=16,B=30;
  const ks=[['quantum-cryptanalysis',c.thr],['pqc-attack','#b48cff'],['classical-break',c.alert],['hndl',c.def2],['warning',c.def]];
  const cnt=M.map(m=>Object.fromEntries(ks.map(([k])=>[k,th.filter(g=>String(g.date).slice(0,7)===m&&g.threat===k).length])));
  const mx=Math.max(1,...cnt.map(o=>Object.values(o).reduce((a,b)=>a+b,0)));const s=dSvg('dThMonth',W,H,TX('dThMonthTitle'));if(!s)return;
  const bw=(W-L-R)/M.length,py=v=>T+(1-v/mx)*(H-T-B);
  [0,Math.ceil(mx/2),mx].forEach(v=>{s.appendChild(el('line',{x1:L,x2:W-R,y1:py(v),y2:py(v),stroke:c.line,'stroke-width':.6,opacity:.6}));dText(s,L-6,py(v)+4,v,{'text-anchor':'end'});});
  M.forEach((m,i)=>{let acc=0;const x=L+i*bw+bw*.2,w=bw*.6,cur=i===M.length-1;
    ks.forEach(([k,col])=>{const n=cnt[i][k];if(!n)return;const r=el('rect',{x,y:py(acc+n),width:w,height:py(acc)-py(acc+n),rx:3,fill:col});s.appendChild(r);
      dTipOn(r,s,`<b>${escH(fmtYM(m))}</b><br>${n} · ${escH(THR[k]||k)}`,()=>{const f=$('threatFeed');if(f)f.scrollIntoView({behavior:'smooth',block:'start'});});acc+=n;});
    if(acc)dText(s,x+w/2,py(acc)-5,acc,{'text-anchor':'middle',fill:c.ink,'font-weight':700});
    dText(s,x+w/2,H-10,monLab(m),{'text-anchor':'middle',fill:cur?c.ink:c.faint,'font-weight':cur?700:400});});
  $('dThMonth').insertAdjacentHTML('beforeend',dLegend(ks.filter(([k])=>cnt.some(o=>o[k])).map(([k,col])=>[col,THR[k]||k])));
}
function drawThYear(){
  const V=(window.vulns||[]),c=DASH_C(),cats=Object.keys(catMeta),cy=new Date().getUTCFullYear();
  const y0=Math.min(...V.map(v=>v.year)),Y=[];for(let y=y0;y<=cy;y++)Y.push(y);
  const cnt=Y.map(y=>Object.fromEntries(cats.map(k=>[k,V.filter(v=>v.year===y&&v.cat===k).length])));
  const mx=Math.max(1,...cnt.map(o=>Object.values(o).reduce((a,b)=>a+b,0))),W=dW(520),H=230,L=30,R=10,T=16,B=30;const s=dSvg('dThYear',W,H,TX('dThYearTitle'));if(!s)return;
  const bw=(W-L-R)/Y.length,py=v=>T+(1-v/mx)*(H-T-B);
  [0,Math.ceil(mx/2),mx].forEach(v=>{s.appendChild(el('line',{x1:L,x2:W-R,y1:py(v),y2:py(v),stroke:c.line,'stroke-width':.6,opacity:.6}));dText(s,L-6,py(v)+4,v,{'text-anchor':'end'});});
  Y.forEach((y,i)=>{let acc=0;const x=L+i*bw+bw*.14,w=bw*.72,cur=y===cy;
    if(cur)s.appendChild(el('rect',{x:L+i*bw,y:T-6,width:bw,height:H-T-B+6,rx:6,fill:c.def,opacity:.08}));
    cats.forEach(k=>{const n=cnt[i][k];if(!n)return;const r=el('rect',{x,y:py(acc+n),width:w,height:py(acc)-py(acc+n),rx:2,fill:catMeta[k].color});s.appendChild(r);
      dTipOn(r,s,`<b>${y}</b><br>${n} · ${escH(catMeta[k].label)}`);acc+=n;});
    if(cur||i%Math.ceil(Y.length/8)===0)dText(s,x+w/2,H-10,y,{'text-anchor':'middle',fill:cur?c.ink:c.faint,'font-weight':cur?700:400});});
  $('dThYear').insertAdjacentHTML('beforeend',dLegend(cats.filter(k=>cnt.some(o=>o[k])).map(k=>[catMeta[k].color,catMeta[k].label])));
}
// the feed: one line per report, tap to open the detail
function tfiTog(r){const open=!r.classList.contains('open');r.classList.toggle('open',open);r.setAttribute('aria-expanded',String(open));}
function dashFeed(){const f=$('threatFeed');if(!f)return;f.classList.add('compact');
  f.querySelectorAll('.tfi').forEach(r=>{if(r.dataset.d)return;r.dataset.d='1';r.setAttribute('role','button');r.setAttribute('tabindex','0');r.setAttribute('aria-expanded','false');
    r.addEventListener('click',e=>{if(e.target.closest('a'))return;tfiTog(r);});r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tfiTog(r);}});});}
// the landscape chart: labels that would overlap are hidden (the marker keeps its tip)
function dashDeclutter(svg){if(!svg)return;const kept=[];
  svg.querySelectorAll('circle.ai5').forEach(c=>{const r=+c.getAttribute('r'),x=+c.getAttribute('cx'),y=+c.getAttribute('cy');kept.push({x:x-r,y:y-r,w:2*r,h:2*r});});
  svg.querySelectorAll('text.ai5:not([data-p])').forEach(t=>{const fs=+t.getAttribute('font-size')||8,w=t.textContent.length*fs*.62,a=t.getAttribute('text-anchor'),x0=+t.getAttribute('x');kept.push({x:a==='end'?x0-w:a==='middle'?x0-w/2:x0,y:+t.getAttribute('y')-fs,w,h:fs+2});});
  [...svg.querySelectorAll('text[data-p]')].sort((a,b)=>b.dataset.p-a.dataset.p).forEach(t=>{const fs=+t.getAttribute('font-size')||7,w=t.textContent.length*fs*.62,x=+t.getAttribute('x')-w/2,y=+t.getAttribute('y')-fs;
    const box={x,y,w,h:fs+1};const hit=kept.some(k=>box.x<k.x+k.w&&k.x<box.x+box.w&&box.y<k.y+k.h&&k.y<box.y+box.h);
    if(hit)t.style.display='none';else kept.push(box);});}

/* ---------- Readiness: a heat grid of the five scores ---------- */
let _heatAll=false;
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
  const box=$('dHeat');if(!box)return;const V=(window.vendors||[]).map(v=>({...v,tot:(v.s||[]).reduce((a,b)=>a+b,0)})).sort((a,b)=>b.tot-a.tot);
  const labs=sublabels.map(x=>String(x).replace(/\s*\/\s*\d+$/,'')),show=_heatAll?V:V.slice(0,12),c=DASH_C();
  const sec=k=>(vendSectors[k]||{}).color||c.faint;
  box.innerHTML=`<div class="hgrid" style="--hc:${labs.length}"><div class="hh"></div>${labs.map(l=>`<div class="hh">${escH(l)}</div>`).join('')}<div class="hh">${escH(TX('dHeatTotal'))}</div>`+
    show.map(v=>`<div class="hn"><i style="background:${sec(v.sec)}"></i>${escH(v.n)}</div>`+(v.s||[]).map((x,i)=>{const f=x/(submax[i]||1);
      const hue=Math.round(18+Math.max(0,Math.min(1,(f-.35)/.65))*154);return `<div class="hc" style="--f:${f.toFixed(2)};--h:${hue};--a:${(.28+f*.5).toFixed(2)}" title="${escH(v.n)} · ${escH(labs[i])}: ${x}/${submax[i]}"><span>${x}</span></div>`;}).join('')+
      `<div class="ht"><b>${v.tot}</b><span class="hb"><i style="width:${v.tot}%"></i></span></div>`).join('')+`</div>`+
    (V.length>12?`<button class="disc hmore" onclick="_heatAll=!_heatAll;drawHeat()">${escH(_heatAll?TX('dHeatLess'):dTX('dHeatMore',{n:V.length}))}</button>`:'')+
    dLegend(Object.entries(vendSectors).map(([k,m])=>[m.color,m.label]));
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
  return{k,lab:orgSectors[k].label,col:orgSectors[k].color,med:Math.round(mid),lo:sc[0],hi:sc[sc.length-1],n:m.length,m};}).filter(Boolean).sort((a,b)=>b.med-a.med);}
function drawSectors(){const svg=$('chartOrgs');if(!svg||!window.orgs||!orgs.length)return;svg.innerHTML='';
  const c=DASH_C(),S=secStats(),narrow=innerWidth<700,W=narrow?360:540,L=narrow?112:170,R=narrow?30:40,T=26,RH=narrow?48:52,H=T+S.length*RH+10;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('aria-label',TX('secAria'));
  const x=v=>L+v/100*(W-L-R),bands=TX('secBands').split(',');
  [[0,20],[20,40],[40,65],[65,100]].forEach(([a,b],i)=>{svg.appendChild(el('rect',{x:x(a),y:T-4,width:x(b)-x(a),height:S.length*RH,fill:c.ink,opacity:i%2?.015:.04}));
    dText(svg,(x(a)+x(b))/2,T-10,bands[i]||'',{'text-anchor':'middle','font-size':narrow?7.5:9,'letter-spacing':narrow?'.04em':'.12em'});});
  S.forEach((s,i)=>{const y=T+i*RH+RH/2-4;
    dText(svg,L-8,y-2,narrow?s.lab.replace(/ & .*/,''):s.lab,{'text-anchor':'end','font-size':narrow?12:13,fill:c.ink,'font-family':'var(--sans,sans-serif)'});
    dText(svg,L-8,y+14,dTX(s.n===1?'secOne':'secMany',{n:s.n}),{'text-anchor':'end','font-size':10});
    svg.appendChild(el('rect',{x:x(0),y:y-9,width:x(s.med)-x(0),height:18,rx:6,fill:s.col,opacity:.85}));
    if(s.hi>s.lo){svg.appendChild(el('line',{x1:x(s.lo),x2:x(s.hi),y1:y,y2:y,stroke:c.ink,'stroke-width':1.5,opacity:.7}));
      [s.lo,s.hi].forEach(v=>svg.appendChild(el('line',{x1:x(v),x2:x(v),y1:y-6,y2:y+6,stroke:c.ink,'stroke-width':1.5,opacity:.7})));}
    dText(svg,x(Math.max(s.med,s.hi))+8,y+4,String(s.med),{'font-size':13,'font-weight':700,fill:c.ink});
    const hit=el('rect',{x:0,y:y-RH/2+4,width:W,height:RH,fill:'transparent'});svg.appendChild(hit);
    dTipOn(hit,svg,`<b>${escH(s.lab)}</b><br>${escH(dTX('secTip',{m:s.med,lo:s.lo,hi:s.hi,n:s.n}))}`,()=>{const e=document.getElementById('secx-'+s.k);if(e)e.scrollIntoView({behavior:'smooth',block:'nearest'});});});
  drawSecExamples(S);
}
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
  const gap=(qTarget-nTarget)/864e5/365.25,g=Math.abs(gap).toFixed(1),d=fmtYM(clockNow[AXES[scen]]);
  chip.innerHTML=`<small>${escH(TX('chipAI'))}</small><b>${escH(dTX('chipQ',{d}))}</b><span class="qhd">${escH(dTX(gap>=0?'chipHead':'chipLate',{g}))}</span><span class="qi" aria-hidden="true">ⓘ</span>`;
  const a=$('qAnswer');
  pop.innerHTML=(a?a.innerHTML:'')+`<p class="qnot">${escH(TX('chipNot'))}</p><button type="button" class="disc" onclick="$('qPop').hidden=true;hmenuAct('how')">${escH(TX('chipHow'))}</button>`;
}

/* ---------- start, and keep in step with the theme ---------- */
function dashAll(){
  [dashWeek,buildChip,()=>buildTicker(((document.querySelector('.view.active')||{}).id||'view-clocks').slice(5)),dashClocks,dashMotion,dashTrends,dashStack,dashThreats,dashFeed,dashReady,dashSectors,dashLog].forEach(f=>{try{f();}catch(e){console.error('dash',f.name,e);}});
}
(function(){
  const _dv=window.drawVulnCluster;if(_dv)window.drawVulnCluster=function(){_dv.apply(this,arguments);dashDeclutter($('chartVuln'));};
  const _tt=window.toggleTheme;if(_tt)window.toggleTheme=function(){_tt.apply(this,arguments);try{drawClockHist();drawEvMonth();drawEvKind();dashStack();drawThMonth();drawThYear();drawHeat();drawSectors();}catch(e){}};
  window.drawOrgs=drawSectors;window.showOrgInfo=showOrgExample;
  const _bm=window.buildMotion;if(_bm)window.buildMotion=function(){_bm.apply(this,arguments);dashMotion();};
  const _bc=window.buildChangelog;if(_bc)window.buildChangelog=function(){_bc.apply(this,arguments);dashLog();};
  const _tf=window.drawThreatFeed;if(_tf)window.drawThreatFeed=function(){_tf.apply(this,arguments);dashFeed();};
  const _sv=window.showView;if(_sv)window.showView=function(v){_sv.apply(this,arguments);if(v!==_tkTab)try{buildTicker(v);}catch(e){}};
  const _ba=window.buildAnswer;if(_ba)window.buildAnswer=function(){_ba.apply(this,arguments);try{buildChip();}catch(e){}};
  let _tkW=innerWidth;addEventListener('resize',()=>{if((_tkW<700)!==(innerWidth<700)){_tkW=innerWidth;buildTicker();try{drawSectors();}catch(e){}}});
  dashAll();if(threatsCharted)dashDeclutter($('chartVuln'));
})();
