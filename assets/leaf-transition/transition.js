(() => {
  'use strict';
  if (window.veluweTransition) return;
  const root = document.documentElement;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const paths = [1, 2, 3].map(n => `/assets/leaf-transition/bough-0${n}.webp`);
  const creaturePaths = [
    ['snail', '03-snail.webp'], ['beetle', '04-beetle.webp'], ['moth', '05-moth.webp']
  ];
  const storageKey = 'veluwe-leaf-arrival';
  const creatureSetting = root.dataset.audioOutput === 'silent' ? 'veluwe-leaf-creature-verification' : 'veluwe-leaf-last-creature';
  const curtain = document.createElement('div');
  curtain.className = 'leaf-curtain';
  curtain.setAttribute('aria-hidden', 'true');
  const shade = document.createElement('div');
  shade.className = 'leaf-curtain__shade';
  curtain.append(shade);
  document.body.append(curtain);
  let busy = false, ready = false, pieces = [], animations = [], unlock = null;
  let operation = 0, outgoingRecord = null;
  let selectedDetail = null;
  let phase = 'idle';
  const isCurrent = token => token === operation;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const sourceImages = paths.map(src => {
    const image = new Image();
    image.src = src;
    return image;
  });
  const baseLoaded = Promise.all(sourceImages.map(image => image.decode())).then(() => true).catch(() => false);
  // Prepare one visitor as part of the canopy; the other two can load quietly.
  // Reuse these decoded image elements so a new DOM image cannot paint late.
  let arrivingCreature = '';
  try { arrivingCreature = JSON.parse(sessionStorage.getItem(storageKey))?.detail?.creature || ''; } catch (_) {}
  const creatures = creaturePaths.map(([id, file]) => {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = id === arrivingCreature || id === 'snail' ? 'high' : 'low';
    image.src = `/assets/leaf-transition/creatures/${file}`;
    const detail = { id, image, ready: false };
    detail.loaded = image.decode().then(() => { detail.ready = true; return detail; }).catch(() => null);
    return detail;
  });
  const firstCreature = Promise.any(creatures.map(creature => creature.loaded.then(detail => {
    if (!detail) throw new Error('Visitor image unavailable');
    return detail;
  }))).catch(() => null);
  const loaded = Promise.all([baseLoaded, firstCreature]).then(([baseReady]) => {
    ready = baseReady;
    return baseReady;
  });
  function chooseCreature(detail) {
    const available = creatures.filter(creature => creature.ready);
    const requested = available.find(creature => creature.id === detail?.creature);
    if (requested) return requested;
    let previous = '';
    try { previous = sessionStorage.getItem(creatureSetting) || ''; } catch (_) {}
    const different = available.filter(creature => creature.id !== previous);
    const choices = different.length ? different : available;
    return choices.length ? choices[Math.floor(Math.random() * choices.length)] : null;
  }
  function featureBranch(selected) {
    return selected.findIndex(branch => branch.foreground);
  }
  // Conservative paint coordinates enclose all three visitors, including feet
  // and antennae. Fit this region inside the screen, not just the leafy alpha.
  function visitorBounds({x,y,size,angle,flip}) {
    const radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
    const points=[[.58,.36],[.85,.36],[.85,.64],[.58,.64]].map(([u,v])=>{
      const px=(u-.5)*size*(flip?-1:1),py=(v-1)*size;
      return [x+px*cos-py*sin,y+px*sin+py*cos];
    });
    return {
      left:Math.min(...points.map(point=>point[0])),right:Math.max(...points.map(point=>point[0])),
      top:Math.min(...points.map(point=>point[1])),bottom:Math.max(...points.map(point=>point[1]))
    };
  }
  let layoutCache = null;
  const motion = { close: 1180, open: 1240, ease: 'cubic-bezier(.445,.05,.55,.95)' };
  const soundSetting = root.dataset.audioOutput === 'silent' ? 'veluwe-sound-verification' : 'veluwe-sound-enabled';
  const rustleBytes = fetch('/assets/leaf-transition/leaf-rustle.mp3')
    .then(response => response.ok ? response.arrayBuffer() : null).catch(() => null);
  const rustleVoices = new Set();
  let soundContext = null, rustleBuffer = null, soundEpoch = 0, soundRetired = false;
  function soundEnabled() {
    const toggle = document.querySelector('.sound-toggle');
    if (toggle) return toggle.getAttribute('aria-pressed') === 'true' || toggle.dataset.audioState === 'waiting-for-gesture';
    try { return sessionStorage.getItem(soundSetting) === 'true'; } catch (_) { return false; }
  }
  function prepareSound() {
    if (soundRetired || !soundEnabled() || reduced.matches) return null;
    try {
      if (!soundContext) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        soundContext = new AudioContextClass();
        rustleBuffer = rustleBytes.then(bytes => bytes ? soundContext.decodeAudioData(bytes) : null).catch(() => null);
      }
      // Called directly during the activating gesture, before the transition awaits.
      // Arrival pages may still be suspended by the browser; never wait on audio.
      const resume = soundContext.resume();
      resume?.catch(() => {});
      return resume;
    } catch (_) { return null; }
  }
  function stopRustles() {
    soundEpoch++;
    for (const voice of rustleVoices) {
      try { voice.source.stop(); } catch (_) {}
    }
  }
  function playRustle(movement, token) {
    if (soundRetired || !soundEnabled() || reduced.matches || document.hidden) return;
    const epoch = soundEpoch;
    const resume = prepareSound();
    if (!soundContext || !rustleBuffer) return;
    curtain.dataset.soundState = soundContext.state;
    Promise.all([rustleBuffer, resume]).then(([buffer]) => {
      const expected = movement === 'close' ? 'closing' : 'opening';
      if (soundRetired || !buffer || !isCurrent(token) || epoch !== soundEpoch || phase !== expected ||
          !soundEnabled() || document.hidden || soundContext.state !== 'running') return;
      const source = soundContext.createBufferSource();
      const gain = soundContext.createGain();
      source.buffer = buffer;
      source.connect(gain); gain.connect(soundContext.destination);
      const now = soundContext.currentTime;
      let masterVolume = .65;
      try { const saved = localStorage.getItem('veluwe-master-volume'); if (saved !== null && Number.isFinite(Number(saved))) masterVolume = Math.max(0, Math.min(1, Number(saved))); } catch (_) {}
      const volume = root.dataset.audioOutput === 'silent' ? 0 : .55 * masterVolume;
      // Keep the original pitch/duration; tiny fades avoid clicks at the edges.
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + .012);
      gain.gain.setValueAtTime(volume, now + Math.max(.013, buffer.duration - .065));
      gain.gain.linearRampToValueAtTime(0, now + buffer.duration);
      const voice = { source, gain };
      rustleVoices.add(voice);
      source.onended = () => {
        rustleVoices.delete(voice); source.disconnect(); gain.disconnect();
        curtain.dataset.soundActiveVoices = String(rustleVoices.size);
      };
      source.start(now);
      const key = movement === 'close' ? 'soundCloseStarts' : 'soundOpenStarts';
      curtain.dataset[key] = String(Number(curtain.dataset[key] || 0) + 1);
      curtain.dataset.soundLastPhase = movement;
      curtain.dataset.soundState = soundContext.state;
      curtain.dataset.soundDuration = String(buffer.duration);
      curtain.dataset.soundOutputGain = String(volume);
      curtain.dataset.soundActiveVoices = String(rustleVoices.size);
    }).catch(() => {});
  }
  const soundToggle = document.querySelector('.sound-toggle');
  if (soundToggle) new MutationObserver(() => {
    const enabled = soundEnabled();
    if (!enabled) stopRustles();
  }).observe(soundToggle, { attributes: true, attributeFilter: ['aria-pressed'] });
  // Unlock from either pointer or keyboard activation, including a sound-toggle click.
  document.addEventListener('pointerdown', prepareSound, { capture: true, passive: true });
  document.addEventListener('keydown', event => {
    if (['Enter', ' '].includes(event.key)) prepareSound();
  }, true);
  document.addEventListener('click', prepareSound);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopRustles(); });
  window.addEventListener('pagehide', stopRustles);
  window.addEventListener('veluwe:page-retired', () => { soundRetired = true; stopRustles(); });
  reduced.addEventListener('change', () => { if (reduced.matches) stopRustles(); });
  document.addEventListener('veluwe:volume-change', event => {
    if (Number(event.detail?.volume) === 0) stopRustles();
  });

  function lock() {
    const active = document.activeElement;
    const siblings = [...document.body.children].filter(el => el !== curtain && !['SCRIPT','STYLE','LINK'].includes(el.tagName));
    const state = siblings.map(el => [el, el.inert]);
    state.forEach(([el]) => { el.inert = true; });
    // Lock the viewport, keeping the body out of the scrolling-container chain.
    // A body overflow lock makes the sticky pond jump out of the viewport.
    root.classList.add('is-leaf-transitioning');
    curtain.classList.add('is-active');
    unlock = () => {
      state.forEach(([el, was]) => { el.inert = was; });
      root.classList.remove('is-leaf-transitioning', 'leaf-arrival', 'leaf-arrival-ready');
      curtain.classList.remove('is-active');
      if (active?.isConnected && active !== document.body) active.focus({ preventScroll: true });
      unlock = null;
    };
  }
  function layout({prepareOnly=false,detail=null}={}) {
    if(!prepareOnly)curtain.querySelectorAll('.leaf-curtain__bough').forEach(el => el.remove());
    const w = innerWidth, h = innerHeight;
    // Each edge owns a triangular area leading to the centre. A large branch
    // from one edge can no longer replace the other three approaches.
    if (!layoutCache || layoutCache.w !== w || layoutCache.h !== h) {
      const layoutStarted=performance.now();
      const test=document.createElement('canvas');
      const longest=Math.max(w,h);
      test.width=Math.max(24,Math.round(96*w/longest));
      test.height=Math.max(24,Math.round(96*h/longest));
      const ctx=test.getContext('2d',{willReadFrequently:true});
      const total=test.width*test.height,words=Math.ceil(total/32);
      const popcount=value=>{
        value-=(value>>>1)&0x55555555;
        value=(value&0x33333333)+((value>>>2)&0x33333333);
        return (((value+(value>>>4))&0x0F0F0F0F)*0x01010101)>>>24;
      };
      const ownerMasks=Array.from({length:4},()=>new Uint32Array(words));
      for(let p=0;p<total;p++) {
        const nx=(p%test.width+.5)/test.width,ny=(Math.floor(p/test.width)+.5)/test.height;
        const distances=[nx,1-nx,ny,1-ny];
        ownerMasks[distances.indexOf(Math.min(...distances))][p>>>5]|=1<<(p&31);
      }
      const countAdded=(mask,other,owner=null)=>{
        let count=0;
        for(let k=0;k<words;k++)count+=popcount(mask[k]&~other[k]&(owner?owner[k]:0xFFFFFFFF));
        return count;
      };
      const baseSize=Math.min(Math.max(w,h)*.91,Math.min(w,h)*1.38);
      const candidates=[];
      const raster=c=>{
        ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,test.width,test.height);
        ctx.scale(test.width/w,test.height/h);ctx.translate(c.x,c.y);ctx.rotate(c.angle*Math.PI/180);
        if(c.flip)ctx.scale(-1,1);
        ctx.drawImage(sourceImages[c.source],-c.size/2,-c.size,c.size,c.size);
        const pixels=ctx.getImageData(0,0,test.width,test.height).data;
        const mask=new Uint32Array(words);
        for(let p=0,alpha=3;p<total;p++,alpha+=4)if(pixels[alpha]>=245)mask[p>>>5]|=1<<(p&31);
        return mask;
      };
      for(let side=0;side<4;side++) {
        for(const along of [.5,.23,.77,.08,.92]) {
          const x=side===0?-.035*w:side===1?1.035*w:along*w;
          const y=side===2?-.035*h:side===3?1.035*h:along*h;
          const angle=Math.atan2(w*.5-x,-(h*.5-y))*180/Math.PI;
          for(let source=0;source<3;source++)for(const flip of [false,true])for(const tilt of side===3 && along===.5 && source===0 && !flip ? [0] : [-9,9]) {
            const foreground=side===3 && along===.5 && source===0 && !flip && tilt===0;
            const size=foreground?Math.min(baseSize,w*1.24):baseSize;
            const c={side,x,y:foreground?h+Math.min(h*.035,size*.04):y,angle:angle+tilt,size,source,flip,foreground};
            c.mask=raster(c);candidates.push(c);
          }
        }
      }
      const union=new Uint32Array(words),selected=[];
      let covered=0;
      const rebuildUnion=()=>{
        union.fill(0);covered=0;
        for(const c of selected)for(let k=0;k<words;k++)union[k]|=c.mask[k];
        for(let k=0;k<words;k++)covered+=popcount(union[k]);
      };
      const add=c=>{
        selected.push(c);
        for(let k=0;k<words;k++){
          covered+=popcount(c.mask[k]&~union[k]);
          union[k]|=c.mask[k];
        }
        candidates.splice(candidates.indexOf(c),1);
      };
      // Protect a leader from every edge. Bitsets keep fitting work bounded
      // even on narrow portrait screens, without changing painted geometry.
      for(const side of [0,1,2,3]) {
        let best=null,score=-1;
        for(const c of candidates){
          if(c.side!==side || side===3 && !c.foreground)continue;
          const gain=countAdded(c.mask,union,ownerMasks[side]);
          if(gain>score){score=gain;best=c;}
        }
        best.leader=true;add(best);
      }
      while(covered<total&&selected.length<8&&candidates.length){
        let best=null,score=0;
        for(const c of candidates){
          if(selected.some(s=>s.side===c.side&&s.x===c.x&&s.y===c.y))continue;
          const gain=countAdded(c.mask,union)+.12*countAdded(c.mask,union,ownerMasks[c.side]);
          if(gain>score){score=gain;best=c;}
        }
        if(!best)break;
        add(best);
      }
      // Compare replacements against the union of the other seven boughs.
      // This counts both gained and lost coverage with word-wise operations.
      for(let pass=0;pass<3;pass++){
        let best=null,replace=-1,gain=0;
        for(let index=0;index<selected.length;index++){
          const current=selected[index],others=new Uint32Array(words);
          if(current.foreground)continue;
          for(let n=0;n<selected.length;n++)if(n!==index){
            const mask=selected[n].mask;
            for(let k=0;k<words;k++)others[k]|=mask[k];
          }
          const unique=countAdded(current.mask,others);
          for(const candidate of candidates){
            if(candidate.side!==current.side || selected.some((s,n)=>n!==index&&s.side===candidate.side&&s.x===candidate.x&&s.y===candidate.y))continue;
            const net=countAdded(candidate.mask,others)-unique;
            if(net>gain){gain=net;best=candidate;replace=index;}
          }
        }
        if(!best)break;
        const old=selected[replace];best.leader=old.leader;
        candidates.splice(candidates.indexOf(best),1);candidates.push(old);selected[replace]=best;
        rebuildUnion();
      }
      for(let s=selected.length-1;s>=0;s--){
        if(selected[s].leader)continue;
        const others=new Uint32Array(words);
        for(let n=0;n<selected.length;n++)if(n!==s)for(let k=0;k<words;k++)others[k]|=selected[n].mask[k];
        if(!countAdded(selected[s].mask,others))selected.splice(s,1);
      }
      // Interleave opposing edges rather than animating in greedy-score order.
      selected.sort((a,b)=>(a.leader?0:1)-(b.leader?0:1)||a.side-b.side);
      layoutCache={w,h,selected,coverage:covered/total,ms:performance.now()-layoutStarted};
    }
    if(prepareOnly)return;
    curtain.dataset.boughCount=String(layoutCache.selected.length);
    curtain.dataset.artCoverage=layoutCache.coverage.toFixed(4);
    curtain.dataset.layoutMs=layoutCache.ms.toFixed(1);
    curtain.dataset.directions='left right top bottom';
    const creature = chooseCreature(detail);
    const featuredIndex = creature ? featureBranch(layoutCache.selected) : -1;
    selectedDetail = null;
    curtain.dataset.creature = creature?.id || 'none';
    curtain.dataset.requestedCreature = detail?.creature || '';
    curtain.dataset.featuredCount = featuredIndex >= 0 ? '1' : '0';
    curtain.dataset.featuredEdge = '';
    curtain.dataset.featuredIndex = '';
    curtain.dataset.visitorVisible = 'false';
    curtain.dataset.runtimeVersion = '1.5';
    curtain.dataset.creatureReadyCount = String(creatures.filter(item => item.ready).length);
    pieces = layoutCache.selected.map(({x,y,side,angle,size,source,flip,leader},i) => {
      const el=document.createElement('div');
      el.className='leaf-curtain__bough';
      el.dataset.edge=['left','right','top','bottom'][side];
      el.style.cssText=`left:${x}px;top:${y}px;width:${size}px;height:${size}px;margin-left:${-size/2}px;margin-top:${-size}px;z-index:${i+1}`;
      const image=document.createElement('img');
      image.src=paths[source]; image.alt=''; image.draggable=false;
      if(flip) image.style.transform='scaleX(-1)';
      el.append(image); curtain.append(el);
      if (i === featuredIndex) {
        const featured = creature.image;
        featured.alt = ''; featured.draggable = false;
        // The original registered paint remains as underpaint inside this one
        // branch. The complete edited bough, never a separate animal icon, is
        // above it; alpha-edge drift therefore cannot reduce fitted coverage.
        featured.style.cssText = 'position:absolute;inset:0;z-index:1;';
        if (flip) featured.style.transform = 'scaleX(-1)';
        el.append(featured);
        el.classList.add('is-featured');
        el.style.zIndex = String(layoutCache.selected.length + 1);
        el.dataset.creature = creature.id;
        el.dataset.featured = 'true';
        curtain.dataset.featuredEdge = ['left','right','top','bottom'][side];
        curtain.dataset.featuredIndex = String(i);
        const bounds=visitorBounds({x,y,size,angle,flip});
        const margin=Math.min(24,w*.06,h*.06);
        curtain.dataset.visitorBounds = JSON.stringify(bounds);
        curtain.dataset.visitorVisible = String(bounds.left>=margin && bounds.right<=w-margin && bounds.top>=margin && bounds.bottom<=h-margin);
        selectedDetail = { creature: creature.id, branch: { side, x: x/w, y: y/h, source, flip, angle } };
        try { sessionStorage.setItem(creatureSetting, creature.id); } catch (_) {}
        featured.onerror = () => {
          if (!el.isConnected) return;
          featured.remove(); delete el.dataset.creature; delete el.dataset.featured;
          curtain.dataset.creature = 'none'; curtain.dataset.featuredCount = '0';
          selectedDetail = null;
        };
      }
      // Just clear the chosen edge: no long run-up while invisible offscreen.
      const radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
      const corners=[[-size/2,-size],[size/2,-size],[-size/2,0],[size/2,0]].map(([px,py])=>[x+px*cos-py*sin,y+px*sin+py*cos]);
      const minX=Math.min(...corners.map(c=>c[0])),maxX=Math.max(...corners.map(c=>c[0]));
      const minY=Math.min(...corners.map(c=>c[1])),maxY=Math.max(...corners.map(c=>c[1]));
      const distance=[maxX+16,w-minX+16,maxY+16,h-minY+16][side];
      const [outX,outY]=[[-1,0],[1,0],[0,-1],[0,1]][side];
      const transform=(t,twist=0)=>`translate3d(${outX*distance*t}px,${outY*distance*t}px,0) rotate(${angle+twist}deg)`;
      const off=transform(1,(side%2?1:-1)*1.6);
      const closed=transform(0,0);
      el.style.transform=off;
      return {el,i,side,transform,off,closed,featured:i===featuredIndex,delay:leader?(side<2?0:24):54};
    });
    const foreground=pieces.find(piece=>piece.el.dataset.featured==='true');
    if(foreground)curtain.append(foreground.el);
  }
  function animate(el, frames, options) {
    const animation=el.animate(frames,{fill:'forwards',...options});
    animations.push(animation);
    return animation.finished.catch(()=>{});
  }
  async function close(token) {
    if (!isCurrent(token)) return false;
    phase='closing'; curtain.dataset.phase=phase;
    playRustle('close', token);
    await Promise.all([
      ...pieces.map(p=>animate(p.el,[
        {transform:p.off,offset:0},
        {transform:p.closed,offset:1}
      ],{duration:motion.close-(p.featured?90:0),delay:p.featured?0:p.delay,easing:motion.ease})),
      animate(shade,[{opacity:0},{opacity:1}],{duration:140,delay:motion.close+54-140,easing:'ease-out'})
    ]);
    if (!isCurrent(token)) return false;
    phase='covered'; curtain.dataset.phase=phase;
    await paint();
    return isCurrent(token);
  }
  async function open(token) {
    if (!isCurrent(token)) return false;
    phase='opening'; curtain.dataset.phase=phase;
    playRustle('open', token);
    await Promise.all([
      animate(shade,[{opacity:1},{opacity:0}],{duration:240,delay:25,easing:'ease-in'}),
      ...pieces.map(p=>animate(p.el,[
        {transform:p.closed,offset:0},
        {transform:p.off,offset:1}
      ],{duration:motion.open,delay:p.featured?110:p.side<2?18:0,easing:motion.ease}))
    ]);
    return isCurrent(token);
  }
  function clean() {
    stopRustles();
    animations.forEach(a=>a.cancel()); animations=[];
    shade.style.opacity='0';
    pieces.forEach(p=>p.el.remove()); pieces=[];
    selectedDetail = null;
    curtain.dataset.featuredCount = '0';
    unlock?.();
    // Arrival may be cancelled while assets are still decoding, before lock().
    root.classList.remove('is-leaf-transitioning', 'leaf-arrival', 'leaf-arrival-ready');
    curtain.classList.remove('is-active');
    busy=false; phase='idle'; curtain.dataset.phase=phase;
  }
  async function run(action,{kind='theme'}={}) {
    if(busy) return false;
    const token = ++operation;
    busy=true;
    try {
      if(reduced.matches || !await Promise.race([loaded,pause(2200).then(()=>false)])) {
        if (!isCurrent(token)) return false;
        await action(() => isCurrent(token));
        return isCurrent(token);
      }
      if (!isCurrent(token)) return false;
      layout(); lock();
      curtain.dataset.kind=kind;
      await paint();
      if (!isCurrent(token) || !await close(token)) return false;
      await action(() => isCurrent(token));
      if (!isCurrent(token)) return false;
      await paint();
      if (!isCurrent(token)) return false;
      await pause(100);
      if (!isCurrent(token)) return false;
      return await open(token);
    } finally {
      // A restored page or a later transition owns its own lock and animations.
      if (isCurrent(token)) clean();
    }
  }
  async function navigate(url) {
    if(busy) return;
    await run(async current=>{
      if (!current()) return;
      const record = {path:url.pathname+url.search,at:Date.now(),theme:root.dataset.theme,detail:selectedDetail || {creature:null}};
      outgoingRecord = record;
      try { sessionStorage.setItem(storageKey,JSON.stringify(record)); } catch(_) {}
      await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));
      // Keep this document fully covered until navigation commits. Recover on a cancelled load.
      if (window.veluweNavigation) return;
      await pause(4500);
      if (!current()) return;
      clearOutgoingRecord(record);
    },{kind:'navigation'});
  }
  function clearOutgoingRecord(record = outgoingRecord) {
    if (!record) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (saved?.path === record.path && saved.at === record.at) sessionStorage.removeItem(storageKey);
    } catch(_) {}
    if (outgoingRecord === record) outgoingRecord = null;
  }
  function cancelOperation() {
    // Cancelling animations resolves their caught finished promises. Invalidate
    // continuations first so they cannot commit an old action after Back/Forward.
    operation++;
    clean();
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link=event.target.closest?.('a[data-leaf-link]');
    if(!link || link.download || link.target && link.target!=='_self') return;
    const url=new URL(link.href,location.href);
    if(url.origin!==location.origin || url.pathname===location.pathname && url.search===location.search) return;
    event.preventDefault();
    navigate(url).catch(async error=>{ console.warn('Canopy navigation fallback:',error); await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href))); });
  });
  document.addEventListener('keydown',event=>{
    if(busy && ['Tab','Enter',' ','ArrowDown','ArrowUp','PageDown','PageUp'].includes(event.key)) event.preventDefault();
  },true);
  window.addEventListener('pagehide',cancelOperation);
  window.addEventListener('pageshow',event=>{
    if(event.persisted) { cancelOperation(); clearOutgoingRecord(); }
  });
  async function prepare() {
    if (reduced.matches || !await loaded) return false;
    if (!busy) layout({prepareOnly:true});
    return true;
  }
  const api={run, navigate, prepare, get busy(){return busy;},get ready(){return ready;},get phase(){return phase;},version:'1.5'};
  window.veluweTransition=Object.freeze(api);
  // Fit silhouettes while the page is idle, before the first interaction.
  loaded.then(ok=>{
    if(!ok||reduced.matches||root.classList.contains('is-intro-loading'))return;
    const warm=()=>{if(!busy)layout({prepareOnly:true});};
    if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:1600});
    else setTimeout(warm,250);
  });

  async function arrival() {
    let record=null;
    try { record=JSON.parse(sessionStorage.getItem(storageKey)); sessionStorage.removeItem(storageKey); } catch(_) {}
    const valid=record && record.path===location.pathname+location.search && Date.now()-record.at<15000;
    if(!valid || reduced.matches) { root.classList.remove('leaf-arrival'); return; }
    const token = ++operation;
    busy=true;
    try {
      // Preserve the outgoing visitor behind the arrival cover. If its cached
      // image fails, another ready visitor is safer than an empty front bough.
      const recordedCreature = creatures.find(creature => creature.id === record.detail?.creature);
      const detailReady = recordedCreature ? Promise.race([
        recordedCreature.loaded, pause(1000).then(() => null)
      ]) : null;
      if(!await Promise.race([loaded,pause(2500).then(()=>false)])) return;
      if (!isCurrent(token)) return;
      if (detailReady) await detailReady;
      if (!isCurrent(token)) return;
      layout({detail:record.detail || null}); lock();
      pieces.forEach(p=>{p.el.style.transform=p.closed;});
      shade.style.opacity='1';
      root.classList.add('leaf-arrival-ready');
      phase='covered'; curtain.dataset.phase=phase;
      const shopArt=document.querySelector('#shopNightImage');
      if (shopArt) await Promise.race([shopArt.decode().catch(()=>{}),pause(2500)]);
      const hero=document.querySelector('.hero__foreground');
      const began=performance.now();
      while(hero && root.dataset.sceneReady!=='true' && performance.now()-began<4000) {
        await pause(50);
        if (!isCurrent(token)) return;
      }
      await paint();
      if (!isCurrent(token)) return;
      await pause(120);
      if (!isCurrent(token)) return;
      await window.veluweNavigation?.reveal();
      await open(token);
    } finally { if (isCurrent(token)) clean(); }
  }
  arrival();
})();
