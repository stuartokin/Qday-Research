// The guided demo (5.3): opens each tab, highlights a part of the page and says a sentence in the browser's own
// voice (British where available), with captions. Back, play/pause, next, mute, speed and step progress.
// The words are in data/demo.json; numbers come from the live page when the demo runs. Nothing is recorded.
(function(){
  if(!window.demo||!demo.steps)return;
  const U=demo.ui,S=demo.steps,KEY='qday_demo';
  const ux=(k,o)=>o?String(U[k]||'').replace(/\{(\w+)\}/g,(m,x)=>o[x]!=null?o[x]:m):(U[k]||'');
  let pref={mute:false,rate:1,voice:''};try{pref=Object.assign(pref,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(pref));}catch(e){}};
  const SY=('speechSynthesis' in window)?window.speechSynthesis:null;
  let i=0,on=false,paused=false,timer=null,safety=null,raf=0,voice=null,box=null,ring=null,utt=null,chain=0;

  // 5.9.5: the listener's own choice (the bar's Voice list, remembered), else the best British voice, ranked as the
  // energy app does (it speaks in Stuart's Edge): Sonia, Libby or Maisie first; "Multilingual" voices last, as Edge's
  // Ada Multilingual would not speak for the page. Voices that fail are skipped for the rest of the visit.
  const bad=new Set();
  function allVoices(){if(!SY)return[];try{return SY.getVoices()||[];}catch(e){return[];}}
  const FEMALE=/sonia|libby|maisie|hazel|susan|kate|serena|stephanie|female|woman/i,MALE=/ryan|thomas|george|daniel|oliver|arthur|male\b/i;
  const score=x=>(/en[-_]GB/i.test(x.lang)?10:0)+(/multilingual/i.test(x.name)?-6:0)+(/natural|online|neural/i.test(x.name)?3:0)+(FEMALE.test(x.name)?2:MALE.test(x.name)?0:1);
  function ranked(){const v=allVoices().filter(x=>/^en/i.test(x.lang)&&!bad.has(x.name)).sort((a,b)=>score(b)-score(a));
    const own=pref.voice&&v.find(x=>x.name===pref.voice);return own?[own,...v.filter(x=>x!==own)]:v;}
  function pickVoice(){return ranked()[0]||null;}
  const vLabel=x=>x.name.replace(/^Microsoft\s+/,'').replace(/\s*-\s*English\s*/,' – ');
  function voiceList(){const sel=box&&$('dmVoice');if(!sel)return;const nat=x=>/natural|neural/i.test(x.name)?0:1,gb=x=>/en[-_]GB/i.test(x.lang)?0:1;
    const v=allVoices().filter(x=>/^en/i.test(x.lang)).sort((a,b)=>nat(a)-nat(b)||gb(a)-gb(b)||a.name.localeCompare(b.name));
    sel.innerHTML=`<option value="">${escH(ux('voiceAuto'))}</option>`+v.map(x=>`<option value="${escH(x.name)}">${escH(vLabel(x))}</option>`).join('');
    sel.value=pref.voice&&v.some(x=>x.name===pref.voice)?pref.voice:'';sel.closest('label').hidden=!v.length;}
  if(SY){voice=pickVoice();try{SY.addEventListener('voiceschanged',()=>{voice=pickVoice();voiceList();});}catch(e){}}

  // live values for the sentences
  function vals(){const yr=(qTarget-nTarget)/864e5/365.25,nd=nTarget.getUTCFullYear()+nTarget.getUTCMonth()/12;
    const pn=typeof probAt==='function'?probAt(nd):null,cr=typeof crossover==='function'?Math.round(crossover(model.targets.rsa.floor)):NaN;
    return{qday:fmtQ(clockNow.likely),earliest:fmtQ(clockNow.earliest),latest:fmtQ(clockNow.latest),ncsc:fmt(nTarget),
      head:(yr>=0?'':'minus ')+Math.abs(yr).toFixed(1),pNcsc:pn!=null?Math.round(pn):'–',cross:isFinite(cr)?cr:'–',
      nPlans:(window.gantt||[]).length,nFlaws:(window.vulns||[]).length,nVend:(window.vendors||[]).length};}
  const say=k=>String(S[k].t).replace(/\{(\w+)\}/g,(m,x)=>{const v=vals();return v[x]!=null?v[x]:m;});

  function build(){box=document.createElement('div');box.id='demoBar';box.className='demobar';box.setAttribute('role','region');box.setAttribute('aria-label',ux('title'));
    box.innerHTML=`<div class="dmtop"><b>${escH(ux('title'))}</b><span class="dmstep" id="dmStep"></span><div class="dmdots" id="dmDots">${S.map((s,k)=>`<button type="button" data-k="${k}" aria-label="${escH(ux('step',{i:k+1,n:S.length}))}"></button>`).join('')}</div>`+
      `<button type="button" class="dmx" data-a="close" aria-label="${escH(ux('close'))}">×</button></div>`+
      `<p class="dmcap" id="dmCap" aria-live="polite"></p>`+
      `<div class="dmctl"><button type="button" data-a="back">‹ ${escH(ux('back'))}</button><button type="button" data-a="play" id="dmPlay"></button><button type="button" data-a="next">${escH(ux('next'))} ›</button>`+
      `<button type="button" data-a="mute" id="dmMute"></button><label class="dmsp dmvo" hidden>${escH(ux('voiceLabel'))} <select id="dmVoice"></select></label><label class="dmsp">${escH(ux('speed'))} <select id="dmRate">${(U.speeds||[]).map(([v,l])=>`<option value="${escH(v)}">${escH(l)}</option>`).join('')}</select></label></div>`+
      `<p class="dmnote" id="dmNote"${SY?' hidden':''}>${SY?'':escH(ux('noVoice'))}</p>`;
    document.body.appendChild(box);
    ring=document.createElement('div');ring.className='demoring';ring.setAttribute('aria-hidden','true');document.body.appendChild(ring);
    box.addEventListener('click',e=>{const d=e.target.closest('[data-k]');if(d){go(+d.dataset.k);return;}const b=e.target.closest('[data-a]');if(!b)return;
      const a=b.dataset.a;if(a==='close')stopDemo();else if(a==='back')go(Math.max(0,i-1));else if(a==='next')go(i+1);
      else if(a==='play'){paused?resume():pause();}else if(a==='mute'){pref.mute=!pref.mute;save();if(pref.mute&&SY)SY.cancel();note('');labels();if(!paused)go(i,true);}});
    $('dmRate').addEventListener('change',e=>{pref.rate=+e.target.value||1;save();if(!paused)go(i,true);});
    $('dmVoice').addEventListener('change',e=>{pref.voice=e.target.value;bad.delete(pref.voice);save();voice=pickVoice();if(!paused)go(i,true);});voiceList();}
  function labels(){$('dmPlay').textContent=paused?'▶ '+ux('play'):'❚❚ '+ux('pause');$('dmMute').textContent=pref.mute?ux('unmute'):ux('mute');
    $('dmMute').setAttribute('aria-pressed',String(pref.mute));$('dmRate').value=String(pref.rate);}
  function place(){const s=S[i];if(!on||!s)return;const t=target(s);if(t){const r=t.getBoundingClientRect(),p=6;
      Object.assign(ring.style,{left:(r.left-p)+'px',top:(r.top-p)+'px',width:(r.width+2*p)+'px',height:(r.height+2*p)+'px',opacity:r.width?1:0});}
    else ring.style.opacity=0;raf=requestAnimationFrame(place);}
  function target(s){const q=String(s.el||'').split(',').map(x=>x.trim());for(const x of q){const e=document.querySelector(x);if(e&&e.getBoundingClientRect().width)return e;}return null;}
  function clear(){chain++;clearTimeout(timer);clearTimeout(safety);if(SY){try{SY.cancel();}catch(e){}}utt=null;}
  // the same step asked for twice within a moment (e.g. two starts) is ignored, so it is not said twice
  let lastGo=0;
  function go(k,again){if(!again&&on&&k===i&&Date.now()-lastGo<1500)return;lastGo=Date.now();clear();if(k>=S.length){end();return;}i=k;const s=S[i];
    if(typeof curView==='function'&&curView()!==s.tab)showView(s.tab);
    // let the tab draw, then bring the part into view under the header
    setTimeout(()=>{const t=target(s);if(t){const y=t.getBoundingClientRect().top+scrollY-Math.max(70,(innerHeight-t.getBoundingClientRect().height)/3);
      scrollTo({top:Math.max(0,y),behavior:reduceMotion()?'auto':'smooth'});}},again?0:220);
    const txt=say(i);$('dmCap').textContent=txt;$('dmStep').textContent=ux('step',{i:i+1,n:S.length});
    box.querySelectorAll('#dmDots button').forEach((b,j)=>{b.classList.toggle('on',j===i);b.classList.toggle('done',j<i);});
    labels();if(paused)return;speak(txt);}
  // 5.9.5: speech as the energy app does it, which plays in Stuart's Edge: cancel, then queue every sentence of the
  // step at once with the voice, its language and the speed (no pause, no resume). Short sentences, because a long
  // utterance can stop partway. If a voice fails, the next best voice takes over (the bar says so) and the failed one
  // is skipped for the rest of the visit; with none left, the captions carry on.
  // 5.11.2: split only where a full stop is followed by a space, so "1.9 years" stays whole (the old pattern dropped
  // the words before a decimal point); the pronunciation list (demo.json "sayFix") changes what is spoken, not the caption
  function sentences(t){return String(t).split(/(?<=[.!?]["')\]]?)\s+/).map(x=>x.trim()).filter(Boolean);}
  function spoken(t){return (demo.sayFix||[]).reduce((a,[re,to])=>a.replace(new RegExp(re,'g'),to),String(t));}
  const DBG=/[?&]tourdebug\b/.test(location.search),dlog=[];
  function dbg(what,k,v){if(!DBG)return;dlog.push(`${i + 1}.${k + 1} ${what}${v?' ('+v.name.replace(/^Microsoft\s+/,'').slice(0,18)+')':''}`);const n=$('dmNote');if(n){n.hidden=false;n.textContent=dlog.slice(-6).join(' · ');}}
  function note(t){if(DBG&&dlog.length)return;const n=$('dmNote');if(n){n.textContent=t||'';n.hidden=!t;}}
  // 5.11.4: the first time a page speaks, Edge can say the opening line twice (Stuart's video: only on the first tour
  // after a refresh; a second run is fine). So once per page the tour waits for the voices (at most 2 s), then says a
  // silent "." with the chosen voice (at most 2.5 s) before the first real sentence: any replay is of the silent one.
  let warmed=false,warming=false,warmCb=null;
  function warm(done){warmCb=done;if(warming)return;warming=true;let fin=false;
    const go2=()=>{if(fin)return;fin=true;warmed=true;warming=false;const f=warmCb;warmCb=null;if(f)f();};
    const say=()=>{voice=pickVoice();voiceList();try{const u=new SpeechSynthesisUtterance('.');if(voice){u.voice=voice;u.lang=voice.lang;}u.volume=0;u.rate=2;
      u.onend=()=>setTimeout(go2,150);u.onerror=()=>go2();SY.speak(u);}catch(e){go2();return;}setTimeout(go2,2500);};
    if(allVoices().length){say();return;}let did=false;const once=()=>{if(did)return;did=true;say();};
    try{SY.addEventListener('voiceschanged',once,{once:true});}catch(e){}setTimeout(once,2000);}
  function speak(txt){if(!warmed&&SY&&!pref.mute){const c=chain;warm(()=>{if(c===chain&&on&&!paused)speak(txt);});return;}const words=txt.split(/\s+/).length,ms=words/2.6*1000/pref.rate+900;   // about 155 words a minute
    const nxt=()=>{clear();if(on&&!paused)timer=setTimeout(()=>go(i+1),650);};
    if(pref.mute){note(ux('muted'));timer=setTimeout(nxt,ms);return;}
    if(!SY){timer=setTimeout(nxt,ms);return;}
    const parts=sentences(spoken(txt)),first=voice;
    // Each sentence is said once (5.11.3; Stuart still heard the opening line twice in Edge after 5.11.2). A voice that
    // fails before a sentence starts hands over from that sentence; an error after a sentence has started (Edge's online
    // voices can report one at the end) carries on from the next sentence with the same voice; if a sentence starts a
    // second time, the queue is cleared and the tour goes on from the next one. ?tourdebug shows what happened.
    const said=new Set();
    const run=(v,from)=>{if(from>=parts.length){nxt();return;}const my=++chain;let failed=false;
      parts.forEach((p,k)=>{if(k<from)return;const u=new SpeechSynthesisUtterance(p);if(v){u.voice=v;u.lang=v.lang;}else u.lang='en-GB';u.rate=pref.rate;
        u.onstart=()=>{if(my!==chain)return;dbg('start',k,v);
          if(said.has(k)){dbg('again',k,v);failed=true;try{SY.cancel();}catch(x){}run(v,k+1);return;}
          said.add(k);if(k===from)note(!v?'':v!==first&&first?ux('voiceSwap',{v:first.name,w:v.name}):ux('voice',{v:v.name}));};
        u.onend=()=>{if(my!==chain)return;dbg('end',k,v);if(k===parts.length-1&&!failed)nxt();};
        u.onerror=e=>{if(my!==chain||failed||/interrupted|canceled/.test(e.error||''))return;failed=true;dbg('error '+(e.error||'?'),k,v);
          try{SY.cancel();}catch(x){}
          if(said.has(k)){run(v,k+1);return;}
          if(v){bad.add(v.name);voice=pickVoice();voiceList();if(voice){run(voice,k);return;}}
          note(ux('voiceFail',{why:e.error||'?'}));clearTimeout(safety);timer=setTimeout(nxt,ms);};
        try{SY.speak(u);}catch(x){u.onerror({error:String(x&&x.message||x)});}});};
    safety=setTimeout(()=>{if(on&&!paused)nxt();},ms*2+4000);
    run(voice,0);}
  function pause(){paused=true;clear();labels();}
  function resume(){paused=false;labels();go(i,true);}
  function end(){clear();paused=true;labels();$('dmCap').textContent=ux('end');ring.style.opacity=0;}
  function keys(e){if(!on)return;if(e.target.closest&&e.target.closest('input,select,textarea'))return;
    if(e.key==='ArrowRight'){e.preventDefault();go(i+1);}else if(e.key==='ArrowLeft'){e.preventDefault();go(Math.max(0,i-1));}
    else if(e.key===' '&&e.target.closest&&e.target.closest('#demoBar')==null){e.preventDefault();paused?resume():pause();}else if(e.key==='Escape')stopDemo();}
  window.startDemo=function(from){if(!box)build();on=true;paused=false;box.hidden=false;ring.hidden=false;document.body.classList.add('demoing');
    document.addEventListener('keydown',keys);cancelAnimationFrame(raf);raf=requestAnimationFrame(place);go(from||0);};
  window.stopDemo=function(){on=false;lastGo=0;clear();cancelAnimationFrame(raf);if(box)box.hidden=true;if(ring)ring.hidden=true;document.body.classList.remove('demoing');document.removeEventListener('keydown',keys);};
  window.demoState=()=>({on,paused,i,n:S.length,cap:box?$('dmCap').textContent:'',mute:pref.mute,rate:pref.rate,voice:voice?voice.name:null});
  // the ⋮ menu's "Take the tour" starts the demo
  const _hm=window.hmenuAct;window.hmenuAct=function(a){if(a==='tour'){const m=$('hmenu');m.hidden=true;$('menuBtn').setAttribute('aria-expanded','false');startDemo();return;}return _hm.apply(this,arguments);};
})();
