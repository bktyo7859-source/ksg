(() => {
  'use strict';
  const view = document.querySelector('#arcadeView');
  const camera = document.querySelector('#arcadeCamera');
  const root = document.documentElement;
  const base = '/assets/shop-arcade/controls/';
  const directions = ['left','right'];
  const patches = new Map();
  const keys = new Set();
  const held = [new Set()];
  const pointers = new Map();
  const status = {x:0,y:0,direction:'neutral',jump:false,ready:false};
  let stickPointer = null, pointerAxis = null, loaded = false;
  let audio, master, volume = .65, lastDetent = -Infinity;
  const voices = new Set(), buffers = new Map(), releases = new Set();
  try { const saved = localStorage.getItem('veluwe-master-volume'); if (saved !== null && Number.isFinite(Number(saved))) volume = Math.max(0,Math.min(1,Number(saved))); } catch (_) {}
  const samples = Object.fromEntries(['joystick','button-2','release'].map(name => [name, fetch(base + name + '.wav').then(response => { if (!response.ok) throw new Error('Sound unavailable'); return response.arrayBuffer(); }).catch(() => null)]));
  const active = () => document.body.dataset.view === 'arcade' && !view.hidden && !view.inert;
  const unlocked = () => window.veluweShopInventory?.state.arcadeUnlocked === true;
  const blocked = () => !active() || !unlocked() || !loaded || view.dataset.coinInserting==='true' || document.hidden || root.classList.contains('woodland-menu-open') || !!document.querySelector('dialog[open]');
  const soundOn = () => document.querySelector('.sound-toggle')?.getAttribute('aria-pressed') === 'true' && root.dataset.audioOutput !== 'silent' && volume > 0;
  function silence() { if (!audio) return; for (const voice of voices) { try { voice.stop(); } catch (_) {} } voices.clear(); }
  function outputVolume() { return soundOn() ? volume * .7 : 0; }
  function prepareSound() {
    if (!soundOn()) return;
    try {
      if (!audio) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        audio = new Audio(); master = audio.createGain(); master.gain.value = outputVolume(); master.connect(audio.destination);
        for (const [name, file] of Object.entries(samples)) file.then(data => data && audio.decodeAudioData(data.slice(0)).then(buffer => buffers.set(name,buffer))).catch(() => {});
      }
      master.gain.setTargetAtTime(outputVolume(),audio.currentTime,.008);
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch (_) {}
  }
  function sound(name) {
    if (!soundOn() || blocked()) return;
    prepareSound();
    if (audio?.state !== 'running' || !buffers.has(name)) return;
    if (name === 'joystick' && audio.currentTime - lastDetent < .035) return;
    if (name === 'joystick') lastDetent = audio.currentTime;
    const voice = audio.createBufferSource(); voice.buffer = buffers.get(name);
    voice.playbackRate.value = name === 'joystick' ? .97 + Math.random() * .06 : 1;
    voice.connect(master); voices.add(voice);
    voice.onended = () => { voices.delete(voice); voice.disconnect(); };
    voice.start();
    view.dataset.soundStarts = String(Number(view.dataset.soundStarts || 0) + 1);
  }
  const plane = document.createElement('div');
  plane.className = 'arcade-input-plane'; plane.dataset.ready = 'false';
  plane.setAttribute('role','group'); plane.setAttribute('aria-label','Arcade controls');
  plane.innerHTML = '<button type="button" class="arcade-input arcade-input--joystick" data-control="joystick" aria-label="Joystick: use A/D or left/right arrows, or drag left/right" aria-describedby="arcadeHelp"></button><button type="button" class="arcade-input arcade-input--jump" data-control="jump" aria-label="Cream button: jump (Space or click)" aria-pressed="false"></button>';
  view.prepend(plane);
  const help = document.createElement('p'); help.className = 'arcade-help'; help.id = 'arcadeHelp'; help.hidden = true;
  help.innerHTML = '<span class="arcade-help__keys">Move <kbd>A D</kbd> / <kbd>← →</kbd> &nbsp;·&nbsp; Jump <kbd>Space</kbd> / click</span><span class="arcade-help__touch">Drag left/right · Cream button: jump</span>';
  view.append(help);
  function patch(name, className) {
    const image = new Image(); image.className = 'arcade-state arcade-state--' + className; image.hidden = true; image.alt = ''; image.draggable = false;
    image.src = base + name + '.webp'; camera.append(image); patches.set(name,image);
    return image.decode().catch(() => { if (!image.complete || !image.naturalWidth) throw new Error('Control image unavailable'); });
  }
  const images = directions.map(name => patch('joystick-' + name,'joystick'));
  images.push(patch('button-2-pressed','button-2'));
  function publish(kind) {
    view.dataset.direction = status.direction;
    view.dataset.jump = String(status.jump);
    if (kind === 'move' && status.direction !== 'neutral') view.dataset.lastDirection = status.direction;
    
    if (kind === 'jump' && status.jump) view.dataset[kind + 'Presses'] = String(Number(view.dataset[kind + 'Presses'] || 0) + 1);
    document.dispatchEvent(new CustomEvent('veluwe:arcade-input',{detail:{...status,kind}}));
  }
  function movement(quiet = false) {
    // Horizontal stick: the most recently held left/right direction wins.
    const axes = {ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1};
    const latest = [...keys].reverse().find(code => axes[code]);
    const x = pointerAxis?.x ?? (latest ? axes[latest] : 0), y = 0;
    const direction = x < 0 ? 'left' : x > 0 ? 'right' : 'neutral';
    if (direction === status.direction) return;
    patches.get('joystick-' + status.direction)?.setAttribute('hidden','');
    patches.get('joystick-' + direction)?.removeAttribute('hidden');
    Object.assign(status,{x,y,direction});
    if (!quiet) sound('joystick'); publish('move');
  }
  function button(index, source, down, quiet = false) {
    const was = held[index].size > 0;
    if (down) held[index].add(source); else held[index].delete(source);
    const pressed = held[index].size > 0;
    if (pressed === was) return;
    const name = 'jump'; status.jump = pressed;
    patches.get('button-2-pressed').hidden = !pressed;
    plane.querySelector('[data-control="' + name + '"]').setAttribute('aria-pressed',String(pressed));
    if (!quiet) sound(pressed ? 'button-2' : 'release'); publish(name);
  }
  function reset() {
    for (const timer of releases) clearTimeout(timer); releases.clear();
    keys.clear(); pointerAxis = null; stickPointer = null;
    for (const [id, element] of pointers) { try { element.releasePointerCapture(id); } catch (_) {} } pointers.clear();
    movement(true);
    held.forEach((sources,index) => { for (const source of [...sources]) button(index,source,false,true); });
    silence();
  }
  function pulse(index) {
    const source = Symbol('activation'); button(index,source,true);
    const timer = setTimeout(() => { releases.delete(timer); button(index,source,false); },130); releases.add(timer);
  }
  const movementCodes = ['ArrowLeft','ArrowRight','KeyA','KeyD'];
  const verticalCodes = ['ArrowUp','ArrowDown','KeyW','KeyS'];
  const inputCodes = [...movementCodes,'Space'];
  document.addEventListener('keydown',event=>{
    if(event.code==='Tab'&&active())plane.dataset.keyboardNavigation='true';
  },true);
  function isInterface(target) { return target instanceof Element && !!target.closest('input,textarea,select,[contenteditable=true],.woodland-dock,.woodland-menu,.arcade-return,#askFoxForCoin,.arcade-dev,.arcade-dev-toggle,.arcade-coin-action'); }
  document.addEventListener('keydown', event => {
    if (blocked() || event.altKey || event.ctrlKey || event.metaKey || isInterface(event.target)) return;
    if (verticalCodes.includes(event.code)) {event.preventDefault(); return;}
    if (!inputCodes.includes(event.code)) return;
    event.preventDefault();plane.dataset.keyboardNavigation='false'; if (event.repeat || keys.has(event.code)) return;
    prepareSound(); keys.add(event.code);
    if (movementCodes.includes(event.code)) movement(); else button(0,event.code,true);
  });
  document.addEventListener('keyup', event => {
    if (!keys.has(event.code)) return; event.preventDefault(); keys.delete(event.code);
    if (movementCodes.includes(event.code)) movement(); else button(0,event.code,false);
  });
  plane.addEventListener('pointerdown', event => {
    const control = event.target.closest('[data-control]'); if (!control || blocked() || event.button !== 0) return;
    event.preventDefault();plane.dataset.keyboardNavigation='false'; prepareSound(); control.focus({preventScroll:true});
    if (control.dataset.control === 'joystick') {
      if (stickPointer) return;
      stickPointer = {id:event.pointerId,x:event.clientX,y:event.clientY}; pointerAxis = {x:0,y:0}; movement();
    } else button(0,event.pointerId,true);
    pointers.set(event.pointerId,control); control.setPointerCapture(event.pointerId);
  });
  plane.addEventListener('pointermove', event => {
    if (stickPointer?.id !== event.pointerId || blocked()) return;
    const scale = camera.getBoundingClientRect().width / 1536;
    const dx = (event.clientX - stickPointer.x) / scale;
    pointerAxis = {x:Math.abs(dx) < 12 ? 0 : Math.sign(dx),y:0};
    movement();
  });
  function releasePointer(event) {
    const control = pointers.get(event.pointerId); if (!control) return;
    pointers.delete(event.pointerId);
    if (stickPointer?.id === event.pointerId) { stickPointer = null; pointerAxis = null; movement(); }
    else button(0,event.pointerId,false);
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) plane.addEventListener(type,releasePointer);
  plane.addEventListener('click', event => {
    if (event.detail !== 0 || blocked()) return;
    const control = event.target.closest('[data-control]');
    if (control && control.dataset.control !== 'joystick') { prepareSound(); pulse(0); }
  });
  function sync() {
    const enabled = active() && unlocked() && loaded && view.dataset.coinInserting!=='true'; status.ready = enabled;
    plane.dataset.ready = String(enabled); help.hidden = !enabled;
    plane.querySelectorAll('button').forEach(control => { control.disabled = !enabled; });
    document.body.dataset.arcadeControls = loaded ? 'ready' : 'loading';
    if (!enabled) reset(); else prepareSound();
  }
  Promise.all(images).then(() => { loaded = true; sync(); }).catch(() => {
    document.body.dataset.arcadeControls = 'error';
    help.textContent = 'The controls could not load. Please refresh to try again.'; help.hidden = !active();
  });
  new MutationObserver(() => { sync(); if (active() && unlocked() && loaded) plane.querySelector('[data-control=joystick]').focus({preventScroll:true}); }).observe(document.body,{attributes:true,attributeFilter:['data-view']});
  new MutationObserver(() => { if (root.classList.contains('woodland-menu-open')) reset(); }).observe(root,{attributes:true,attributeFilter:['class']});
  const soundToggle = document.querySelector('.sound-toggle');
  if (soundToggle) new MutationObserver(() => { if (!soundOn()) silence(); else prepareSound(); }).observe(soundToggle,{attributes:true,attributeFilter:['aria-pressed']});
  document.addEventListener('veluwe:inventory-change',sync);
  document.addEventListener('veluwe:arcade-coin-change',sync);
  document.addEventListener('veluwe:volume-change', event => {
    const next = Number(event.detail?.volume); if (!Number.isFinite(next)) return;
    volume = Math.max(0,Math.min(1,next)); if (master) master.gain.setTargetAtTime(outputVolume(),audio.currentTime,.01); if (!volume) silence();
  });
  document.addEventListener('veluwe:menu-open',reset);
  document.addEventListener('visibilitychange',() => { if (document.hidden) reset(); });
  window.addEventListener('blur',reset); window.addEventListener('pagehide',reset);
  window.addEventListener('veluwe:page-retired',reset);
  window.veluweArcadeControls = {get state() { return {...status}; },reset};
  sync();
})();
