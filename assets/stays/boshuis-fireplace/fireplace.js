(() => {
  'use strict';
  const cabin=document.body.dataset.cabin;
  const settings=window.VeluweHearthScenes?.houses[cabin];
  if(!settings)return;
  const figure=document.querySelector('[data-fireplace]'),Model=window.VeluweHearthModel;
  if(!figure||!Model||figure.dataset.fireplaceReady)return;
  figure.dataset.fireplaceReady='true';
  const root=document.documentElement,image=figure.querySelector('img');
  const surround=figure.closest('.cabin-editorial__cover');
  const base=settings.assets,objects='/assets/stays/boshuis-fireplace/objects-v2/';
  const storageKey=settings.storageKey;
  const reduced=window.veluweMotion?.query||matchMedia('(prefers-reduced-motion: reduce)');
  const t=(en,nl)=>root.lang.startsWith('nl')?nl:en;
  const logFiles=['log-oak.webp','log-birch.webp','log-beech.webp'];
  const logNames=[['Oak log','Eikenhout'],['Birch log','Berkenhout'],['Beech log','Beukenhout']];
  const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 5-7 7 7 7M3 12h18"/></svg>';
  const flame='<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 0c3 8-2 10 0 15 2-1 4-4 4-7 10 11 8 22-4 22C0 30-3 18 6 10c-1 6 1 8 3 8C6 11 13 7 12 0Z"/></svg>';
  let state;try{state=Model.clean(JSON.parse(localStorage.getItem(storageKey)));}catch(_){state=Model.clean();}
  let retired=false,inView=false,isOpen=false,closing=false,lighting=false,operation=0,loading=null;
  let openingAnimation=null,closeAnimation=null,lightingTimer=0,drag=null,ghost=null,ignoreClick=false,queuedIgnition=null;
  const flights=new Set(),arriving=new Set();
  const sourceFor=()=>state.lit
    ? root.dataset.theme==='night'?image.dataset.fireplaceNightOn:image.dataset.fireplaceDayOn
    : base+(root.dataset.theme==='night'?'living-night-off.webp':'living-day-off.webp');
  surround.classList.add('fireplace-surround');
  figure.style.setProperty('--hearth-room-position',(settings.roomFocus*100)+'% center');
  const hotspot=document.createElement('button');
  hotspot.type='button';hotspot.className='fireplace-hotspot';hotspot.dataset.cursorEffects='none';
  hotspot.setAttribute('aria-controls',cabin+'-fireplace');hotspot.setAttribute('aria-expanded','false');
  hotspot.innerHTML='<span class="fireplace-hotspot__dot" aria-hidden="true">···</span>';
  figure.append(hotspot);
  const panel=document.createElement('section');
  panel.id=cabin+'-fireplace';panel.className='fireplace-inline';panel.hidden=true;
  panel.setAttribute('role','region');panel.setAttribute('translate','no');panel.dataset.cursorEffects='none';
  panel.innerHTML=`<div class="fireplace-game" data-ready="false" data-door="closed" data-lit="false">
    ${['closed','open','lit'].map(value=>`<img class="fireplace-game__image" data-state-image="${value}" data-src="${base}stove-${value}.webp" alt="" width="1672" height="941" draggable="false">`).join('')}
    <div class="fireplace-placed" aria-hidden="true"></div>
    <div class="fireplace-dropzone" aria-hidden="true"></div>
    <button class="fireplace-door" type="button"></button>
    <div class="fireplace-log-inventory" role="group">
      <img class="fireplace-woodpile" data-src="${objects}woodpile.webp" alt="" draggable="false">
      ${logFiles.map((file,id)=>`<button class="fireplace-log" type="button" data-log="${id}" disabled><img data-src="${objects}${file}" alt="" draggable="false"></button>`).join('')}
    </div>
    <button class="fireplace-matchbox" type="button" disabled><img data-src="${objects}veluwe-matchbox.webp" alt="" draggable="false"></button>
    <img class="fireplace-game__room" alt="" width="1672" height="941" draggable="false">
  </div>
  <button class="fireplace-back" type="button" data-hearth-back>${arrow}</button>
  <button class="fireplace-reset" type="button" data-hearth-reset hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8a8 8 0 1 1 0 8M4 3v5h5"/></svg></button>
  <p class="fireplace-status" role="status" aria-live="polite"></p>
  <p class="fireplace-error" hidden></p>`;
  figure.append(panel);
  const game=panel.querySelector('.fireplace-game'),room=panel.querySelector('.fireplace-game__room');
  const door=panel.querySelector('.fireplace-door'),target=panel.querySelector('.fireplace-dropzone');
  const inventory=panel.querySelector('.fireplace-log-inventory'),logs=[...panel.querySelectorAll('[data-log]')];
  const box=panel.querySelector('.fireplace-matchbox'),back=panel.querySelector('[data-hearth-back]');
  const reset=panel.querySelector('[data-hearth-reset]'),error=panel.querySelector('.fireplace-error');
  function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(_){}root.dataset.cabinFire=state.lit?'lit':'off';if(cabin==='boshuis')root.dataset.boshuisFire=root.dataset.cabinFire;}
  function placeHotspot(){
    const w=figure.clientWidth,h=figure.clientHeight;if(!w||!h)return;
    surround.style.setProperty('--hearth-image-height',h+'px');
    const cover=getComputedStyle(image).objectFit==='cover';
    const scale=cover?Math.max(w/1672,h/941):Math.min(w/1672,h/941);
    const x=(w-1672*scale)*(cover?settings.roomFocus:.5),y=(h-941*scale)*.5;
    hotspot.style.left=(x+settings.hotspot[0]*scale)+'px';
    hotspot.style.top=(y+settings.hotspot[1]*scale)+'px';
    room.style.transformOrigin=(x+settings.zoom[0]*scale)+'px '+(y+settings.zoom[1]*scale)+'px';
  }
  function positionSceneControls(){
    if(!isOpen)return;
    const bounds=game.getBoundingClientRect(),art=game.querySelector('[data-state-image="closed"]').getBoundingClientRect();
    if(!bounds.width||!art.width)return;
    const space={x:art.left-bounds.left,y:art.top-bounds.top,width:art.width,height:art.height};
    for(const [element,rect] of [[target,settings.firebox],[panel.querySelector('.fireplace-placed'),settings.logs],[door,state.door==='open'?settings.openHandle:settings.closedHandle]]){
      const box=window.VeluweHearthScenes.project(rect,space);
      Object.assign(element.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
    }
  }
  function syncPainting(){
    const source=sourceFor();image.removeAttribute('srcset');image.removeAttribute('sizes');
    if(image.getAttribute('src')!==source)image.src=source;
    image.alt=state.lit?t(settings.titleEN+' living room with a glowing wood stove.',settings.titleNL+' met een brandende houtkachel.'):t(settings.titleEN+' living room with an unlit wood stove.',settings.titleNL+' met een houtkachel die nog niet brandt.');
    surround.dataset.fireLit=String(state.lit);surround.dataset.inView=String(inView);
    figure.dataset.fireLit=String(state.lit);root.dataset.cabinFire=state.lit?'lit':'off';if(cabin==='boshuis')root.dataset.boshuisFire=root.dataset.cabinFire;
    hotspot.setAttribute('aria-label',t('Explore the fireplace','Bekijk de houtkachel'));placeHotspot();
  }
  function syncGame(){
    const ready=game.dataset.ready==='true';
    game.dataset.door=state.door;game.dataset.lit=String(state.lit);game.dataset.logs=String(state.logs.length);
    panel.dataset.fireState=state.lit?'lit':state.door==='open'?'open':state.logs.length===3?'loaded':'closed';
    const visual=state.lit?'lit':state.door;
    panel.querySelectorAll('[data-state-image]').forEach(im=>im.classList.toggle('is-current',im.dataset.stateImage===visual));
    const placed=panel.querySelector('.fireplace-placed');placed.replaceChildren();
    if(!state.lit)state.logs.forEach((id,slot)=>{
      const log=new Image(),source=logs[id].querySelector('img');log.width=source.naturalWidth||800;log.height=source.naturalHeight||400;log.src=objects+logFiles[id];log.alt='';log.dataset.placedLog=String(id);log.dataset.stackSlot=String(slot);
      log.classList.toggle('is-arriving',arriving.has(id));placed.append(log);
    });
    logs.forEach((button,id)=>{
      button.hidden=state.logs.includes(id)||state.lit;button.disabled=!ready||state.lit||lighting;
      button.setAttribute('aria-label',t(logNames[id][0]+' — add to the stove',logNames[id][1]+' — leg in de kachel'));
    });
    inventory.setAttribute('aria-label',t('Stacked firewood','Gestapeld brandhout'));
    door.disabled=!ready||state.lit||lighting;door.setAttribute('aria-label',state.door==='closed'?t('Open the stove door','Open de kacheldeur'):t('Close the stove door','Sluit de kacheldeur'));
    box.disabled=!ready||state.lit||lighting;box.dataset.readyToLight=String(state.logs.length===3&&!state.lit);
    box.setAttribute('aria-label',t('Veluwe matchbox — light the stove','Veluwe luciferdoosje — steek de kachel aan'));
    panel.setAttribute('aria-label',t('Fireplace','Houtkachel'));back.setAttribute('aria-label',t('Back to the room','Terug naar de kamer'));
    reset.hidden=!state.lit&&!state.logs.length&&state.door==='closed';reset.setAttribute('aria-label',state.lit?t('Put the fire out','Doof het vuur'):t('Start again','Begin opnieuw'));
    panel.querySelector('.fireplace-status').textContent=state.lit?t('The fire is lit.','Het vuur brandt.'):t(`${state.logs.length} of 3 logs in the stove.`,`${state.logs.length} van 3 houtblokken in de kachel.`);
    positionSceneControls();syncSound();
  }
  function act(action,id){
    const before=JSON.stringify(state);state=Model.step(state,action,id);
    if(before===JSON.stringify(state))return false;
    if(action==='door')soundCue(state.door==='open'?'door-open':'door-close');
    save();syncPainting();syncGame();
    if(action==='light')window.dispatchEvent(new CustomEvent('veluwe:hearth-lit',{detail:{cabin,theme:root.dataset.theme,lit:true}}));
    return true;
  }
  function stopFlights(){
    for(const flight of flights){flight.animation?.cancel();flight.element.remove();}flights.clear();arriving.clear();queuedIgnition=null;
    panel.querySelectorAll('.is-arriving').forEach(el=>el.classList.remove('is-arriving'));
  }
  function stopLighting(){clearTimeout(lightingTimer);lighting=false;game.classList.remove('is-kindling');box.classList.remove('is-striking');}
  function prepare(){
    if(loading)return loading;
    loading=Promise.all([Promise.all([...panel.querySelectorAll('img[data-src]')].map(im=>{im.src=im.dataset.src;return im.decode();})),loadSoundSet().catch(()=>{})]).catch(e=>{loading=null;throw e;});
    return loading;
  }
  async function openGame(){
    if(retired||isOpen||closing)return;
    const token=++operation;prepareAudio();error.hidden=true;game.dataset.ready='false';
    room.src=image.currentSrc||image.src;room.style.opacity='';room.style.transform='';
    isOpen=true;panel.hidden=false;panel.inert=false;hotspot.inert=true;surround.classList.add('is-hearth-open');
    hotspot.setAttribute('aria-expanded','true');syncGame();back.focus({preventScroll:true});
    const bounds=figure.getBoundingClientRect();
    if(bounds.top<145||bounds.bottom>innerHeight-24){
      const top=window.scrollY+bounds.top-145;
      if(window.veluweSmoothScroll)window.veluweSmoothScroll.scrollTo(top,{immediate:true});
      else window.scrollTo({top,behavior:reduced.matches?'instant':'smooth'});
    }
    const start=reduced.matches?null:room.animate([{transform:'scale(1)'},{transform:'scale(2.7)'}],{duration:850,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'});openingAnimation=start;
    try{
      await Promise.all([prepare(),start?.finished.catch(()=>{})]);
      if(token!==operation||!isOpen||retired)return;
      game.dataset.ready='true';syncGame();
      setTimeout(()=>{if(token===operation){start?.cancel();openingAnimation=null;room.style.opacity='0';}},420);
      if(!state.lit)door.focus({preventScroll:true});
    }catch(_){if(token!==operation)return;error.hidden=false;error.textContent=t('The painting could not load. Return and try again.','De afbeelding kon niet laden. Ga terug en probeer opnieuw.');start?.cancel();openingAnimation=null;}
  }
  async function closeGame(immediate=false,restore=true){
    if(!isOpen&&!closing)return;if(closing&&!immediate)return;
    const token=++operation;closing=true;isOpen=false;panel.inert=true;openingAnimation?.cancel();openingAnimation=null;closeAnimation?.cancel();cancelDrag();stopFlights();stopLighting();
    room.src=sourceFor();
    if(!immediate&&!reduced.matches){closeAnimation=room.animate([{opacity:0,transform:'scale(2.7)'},{opacity:1,transform:'scale(2.3)',offset:.28},{opacity:1,transform:'scale(1)'}],{duration:720,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'});await closeAnimation.finished.catch(()=>{});}
    if(token!==operation)return;
    panel.hidden=true;closeAnimation?.cancel();closeAnimation=null;closing=false;surround.classList.remove('is-hearth-open');hotspot.inert=false;hotspot.setAttribute('aria-expanded','false');
    syncSound();if(restore&&!retired)hotspot.focus({preventScroll:true});
  }
  function rectOf(el){const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};}
  function floatingImage(src,from){
    const el=new Image();el.src=src;el.alt='';el.className='fireplace-object-flight';el.setAttribute('aria-hidden','true');
    Object.assign(el.style,{left:from.x+'px',top:from.y+'px',width:from.w+'px',height:from.h+'px'});document.body.append(el);return el;
  }
  function flight(el,from,to,onDone,duration=580){
    if(reduced.matches){el.remove();onDone?.();return;}
    const midY=Math.min(from.y,to.y)-Math.min(65,Math.abs(from.x-to.x)*.22+25);
    const animation=el.animate([
      {left:from.x+'px',top:from.y+'px',width:from.w+'px',height:from.h+'px',rotate:'-5deg',opacity:1},
      {left:(from.x+(to.x-from.x)*.58)+'px',top:midY+'px',width:(from.w+(to.w-from.w)*.45)+'px',height:(from.h+(to.h-from.h)*.45)+'px',rotate:'9deg',offset:.55},
      {left:to.x+'px',top:(to.y+3)+'px',width:to.w+'px',height:to.h+'px',rotate:'0deg',offset:.9},
      {left:to.x+'px',top:to.y+'px',width:to.w+'px',height:to.h+'px',rotate:'0deg',opacity:1}
    ],{duration,easing:'cubic-bezier(.22,.68,.25,1)',fill:'forwards'});
    const item={element:el,animation};flights.add(item);
    animation.finished.then(()=>{if(!flights.delete(item))return;el.remove();onDone?.();}).catch(()=>{});
  }
  function addLog(id,from){
    if(!isOpen||lighting||state.lit||state.logs.includes(id)||game.dataset.ready!=='true')return;
    prepareAudio();const origin=from||rectOf(logs[id]);if(!from)soundCue('pickup');
    if(state.door==='closed')act('door');
    arriving.add(id);if(!act('log',id)){arriving.delete(id);return;}
    const placed=panel.querySelector(`[data-placed-log="${id}"]`),to=rectOf(placed);
    const el=floatingImage(objects+logFiles[id],origin);
    flight(el,origin,to,()=>{arriving.delete(id);panel.querySelector(`[data-placed-log="${id}"]`)?.classList.remove('is-arriving');soundCue('wood',id);if(state.logs.length===3&&!arriving.size){box.focus({preventScroll:true});if(queuedIgnition){const origin=queuedIgnition;queuedIgnition=null;lightFire(origin);}}});
  }
  function hintWood(){
    if(reduced.matches)return;
    inventory.animate([{transform:'translateY(0)'},{transform:'translateY(-6px)',offset:.4},{transform:'translateY(0)'}],{duration:400,easing:'ease-out'});
  }
  function lightFire(from){
    if(!isOpen||lighting||state.lit||game.dataset.ready!=='true')return;
    prepareAudio();if(state.logs.length!==3){if(state.door==='closed')act('door');hintWood();return;}
    if(arriving.size){queuedIgnition=from||rectOf(box);return;}
    lighting=true;syncGame();soundCue('match');box.classList.add('is-striking');game.classList.add('is-kindling');
    const token=operation,start=from||rectOf(box),end=rectOf(target);
    const spark=document.createElement('span');spark.className='fireplace-ignition-spark';spark.setAttribute('aria-hidden','true');spark.innerHTML=flame;
    Object.assign(spark.style,{left:start.x+'px',top:start.y+'px',width:'20px',height:'30px'});document.body.append(spark);
    flight(spark,{...start,w:20,h:30},{x:end.x,y:end.y+end.h*.2,w:14,h:23},null,560);
    lightingTimer=setTimeout(()=>{if(token!==operation||!isOpen||retired)return;if(state.door==='open')act('door');act('light');stopLighting();syncGame();back.focus({preventScroll:true});},reduced.matches?0:600);
  }
  function startDrag(event,kind,id){
    if(event.button!==0||game.dataset.ready!=='true'||retired||lighting||state.lit)return;
    if(kind==='log'&&state.logs.includes(id))return;
    if(kind==='box'&&state.logs.length!==3){hintWood();return;}
    prepareAudio();cancelDrag();if(kind==='log'&&state.door==='closed')act('door');
    const el=event.currentTarget,from=rectOf(el);
    drag={pointer:event.pointerId,x:event.clientX,y:event.clientY,kind,id,moved:false,element:el,from};el.setPointerCapture(event.pointerId);
  }
  function overTarget(x,y){const r=target.getBoundingClientRect();return x>=r.left-12&&x<=r.right+12&&y>=r.top-12&&y<=r.bottom+12;}
  function moveDrag(event){
    if(!drag||event.pointerId!==drag.pointer)return;
    if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7)return;
    event.preventDefault();drag.moved=true;
    if(!ghost){if(drag.kind==='log')soundCue('pickup');ghost=floatingImage(drag.kind==='log'?objects+logFiles[drag.id]:objects+'veluwe-matchbox.webp',drag.from);drag.element.style.opacity='.15';}
    ghost.style.left=event.clientX+'px';ghost.style.top=event.clientY+'px';
    target.classList.add('is-target');target.classList.toggle('is-over',overTarget(event.clientX,event.clientY));
  }
  function endDrag(event){
    if(!drag||event.pointerId!==drag.pointer)return;
    const pending=drag,accepted=pending.moved&&overTarget(event.clientX,event.clientY);
    const origin=ghost?rectOf(ghost):pending.from;
    ignoreClick=pending.moved;
    let returning=null;if(pending.moved&&!accepted&&ghost){returning=ghost;ghost=null;}
    cancelDrag();
    if(accepted){if(pending.kind==='log')addLog(pending.id,origin);else lightFire(origin);}
    else if(returning)flight(returning,origin,pending.from,null,350);
    setTimeout(()=>{ignoreClick=false;},0);
  }
  function cancelDrag(){
    const pending=drag;drag=null;
    if(pending){pending.element.style.opacity='';try{if(pending.element.hasPointerCapture(pending.pointer))pending.element.releasePointerCapture(pending.pointer);}catch(_){}}
    ghost?.remove();ghost=null;target.classList.remove('is-over','is-target');
  }
  door.addEventListener('click',()=>{prepareAudio();act('door');});
  logs.forEach((button,id)=>{button.addEventListener('pointerdown',event=>startDrag(event,'log',id));button.addEventListener('click',()=>{if(!ignoreClick)addLog(id);});});
  box.addEventListener('pointerdown',event=>startDrag(event,'box'));box.addEventListener('click',()=>{if(!ignoreClick)lightFire();});
  panel.addEventListener('pointermove',moveDrag,{passive:false});panel.addEventListener('pointerup',endDrag);
  panel.addEventListener('pointercancel',()=>{ignoreClick=true;cancelDrag();setTimeout(()=>{ignoreClick=false;},0);});
  panel.addEventListener('lostpointercapture',event=>{if(drag&&event.pointerId===drag.pointer)cancelDrag();});
  hotspot.addEventListener('click',openGame);
  for(const event of ['pointerenter','focus','pointerdown'])hotspot.addEventListener(event,()=>{prepare().catch(()=>{});},{passive:true});
  back.addEventListener('click',()=>closeGame());
  reset.addEventListener('click',()=>{stopFlights();stopLighting();cancelDrag();act('reset');door.focus({preventScroll:true});});
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();closeGame();}});
  /* Visitor-supplied recordings; buffered before the game accepts an action. */
  let audio=null,output=null,fireVoice=null,volume=.65,soundLoad=null;
  const voices=new Set(),soundBuffers=new Map();
  const soundBase='/assets/stays/boshuis-fireplace/sounds-v1/';
  const soundNames=['pickup','wood-oak','wood-birch','wood-beech','door-open','door-close','match','fire'];
  const soundGains={pickup:.3,'wood-oak':.65,'wood-birch':.65,'wood-beech':.65,'door-open':.55,'door-close':.55,match:.55};
  try {const v=localStorage.getItem('veluwe-master-volume');if(v!==null&&Number.isFinite(Number(v)))volume=Math.max(0,Math.min(1,Number(v)));}catch(_){}
  const soundOn=()=>!retired&&!document.hidden&&root.dataset.audioOutput!=='silent'&&volume>0&&document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='true';
  function ensureAudio(){
    if(audio)return true;
    try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return false;audio=new Context();output=audio.createGain();output.gain.value=volume;output.connect(audio.destination);return true;}catch(_){return false;}
  }
  function loadSoundSet(){
    if(soundLoad)return soundLoad;
    if(!ensureAudio())return Promise.resolve();
    soundLoad=Promise.all(soundNames.map(async name=>{
      if(soundBuffers.has(name))return;
      const response=await fetch(soundBase+name+'.wav');if(!response.ok)throw new Error('Fireplace sound unavailable');
      const decoded=await audio.decodeAudioData(await response.arrayBuffer());soundBuffers.set(name,decoded);
    })).then(()=>{figure.dataset.audioReady='true';syncSound();}).catch(error=>{soundLoad=null;figure.dataset.audioReady='false';throw error;});
    return soundLoad;
  }
  function prepareAudio(){
    const toggle=document.querySelector('.sound-toggle');
    if(!soundOn()&&toggle?.dataset.audioState!=='waiting-for-gesture')return;
    if(!ensureAudio())return;
    audio.resume().then(syncSound).catch(()=>{});loadSoundSet().catch(()=>{});
  }
  function stopVoices(){for(const source of voices){try{source.stop();}catch(_){}}voices.clear();}
  function soundCue(kind,id){
    if(!soundOn()||audio?.state!=='running')return;
    const name=kind==='wood'?['wood-oak','wood-birch','wood-beech'][id]:kind;
    const buffer=soundBuffers.get(name);if(!buffer)return;
    const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=buffer;gain.gain.value=soundGains[name]??.55;
    source.connect(gain);gain.connect(output);voices.add(source);
    source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect();};source.start(audio.currentTime);
    figure.dataset.soundCue=kind;figure.dataset.soundAsset=soundBase+name+'.wav';figure.dataset.soundAt=performance.now().toFixed(1);
    figure.dataset.soundStarts=String(Number(figure.dataset.soundStarts||0)+1);
  }
  function syncSound(){
    if(soundOn()&&state.lit&&(isOpen||inView)&&!audio)prepareAudio();
    if(output)output.gain.setTargetAtTime(soundOn()?volume:0,audio.currentTime,.025);
    const allowed=soundOn()&&state.lit&&(isOpen||inView)&&!root.classList.contains('woodland-menu-open')&&audio?.state==='running';
    if(!allowed){if(fireVoice){try{fireVoice.stop();}catch(_){}fireVoice=null;}if(!soundOn())stopVoices();figure.dataset.fireSound='off';return;}
    if(fireVoice)return;
    const buffer=soundBuffers.get('fire');if(!buffer){loadSoundSet().catch(()=>{});return;}
    const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=buffer;source.loop=true;
    gain.gain.setValueAtTime(0,audio.currentTime);gain.gain.linearRampToValueAtTime(.2,audio.currentTime+.24);
    source.connect(gain);gain.connect(output);fireVoice=source;
    source.onended=()=>{source.disconnect();gain.disconnect();};source.start(audio.currentTime);
    figure.dataset.fireSound='playing';figure.dataset.fireSoundAsset=soundBase+'fire.wav';
  }
  function unlockHearthAudio(){if(soundOn()&&(state.lit||isOpen))prepareAudio();}
  document.addEventListener('pointerdown',unlockHearthAudio,{capture:true,passive:true});
  document.addEventListener('keydown',unlockHearthAudio,{capture:true});
  function onVisibility(){if(document.hidden){cancelDrag();stopVoices();}syncSound();}
  const soundToggle=document.querySelector('.sound-toggle');
  const audioObserver=new MutationObserver(()=>{if(soundOn())prepareAudio();syncSound();});
  if(soundToggle)audioObserver.observe(soundToggle,{attributes:true,attributeFilter:['aria-pressed']});
  document.addEventListener('veluwe:volume-change',event=>{const next=Number(event.detail?.volume);if(!Number.isFinite(next))return;volume=Math.max(0,Math.min(1,next));syncSound();});
  document.addEventListener('visibilitychange',onVisibility);
  document.addEventListener('veluwe:menu-open',syncSound);document.addEventListener('veluwe:menu-close',syncSound);
  const themeObserver=new MutationObserver(()=>{syncPainting();syncGame();});themeObserver.observe(root,{attributes:true,attributeFilter:['data-theme','lang','data-audio-output']});
  document.addEventListener('veluwe:language-change',()=>{syncPainting();syncGame();});
  const visibility=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;surround.dataset.inView=String(inView);syncSound();},{threshold:.05});visibility.observe(figure);
  const sizeObserver=new ResizeObserver(()=>{placeHotspot();positionSceneControls();});sizeObserver.observe(figure);sizeObserver.observe(game);
  const motionChanged=()=>{if(reduced.matches){openingAnimation?.finish();closeAnimation?.finish();for(const item of flights)item.animation?.finish();}};reduced.addEventListener('change',motionChanged);
  addEventListener('storage',event=>{if(event.key!==storageKey)return;try{stopFlights();stopLighting();cancelDrag();state=Model.clean(JSON.parse(event.newValue));syncPainting();syncGame();}catch(_){}});
  addEventListener('pagehide',()=>{closeGame(true,false);stopVoices();if(fireVoice){try{fireVoice.stop();}catch(_){}fireVoice=null;}});
  addEventListener('pageshow',()=>{syncPainting();syncSound();});
  addEventListener('veluwe:page-retired',()=>{retired=true;closeGame(true,false);stopVoices();syncSound();themeObserver.disconnect();audioObserver.disconnect();visibility.disconnect();sizeObserver.disconnect();reduced.removeEventListener('change',motionChanged);document.removeEventListener('pointerdown',unlockHearthAudio,{capture:true});document.removeEventListener('keydown',unlockHearthAudio,{capture:true});audio?.close().catch(()=>{});},{once:true});
  syncPainting();syncGame();
})();
