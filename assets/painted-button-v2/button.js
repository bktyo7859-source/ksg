/* Standalone transparent painted buttons: the running fox paints a blue wake. */
(() => {
  'use strict';
  if (window.veluwePaintedButtons) return;
  window.veluwePaintedButtons = true;
  const base = new URL('../painted-button-v2/', document.currentScript.src);
  const foxURL = new URL('../painted-button/fox-sprites.webp', base).href;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const configs = {
    brush: { duration: 1600, end: 532, baseline: 112, frameTime: 78 },
    ribbon: { duration: 1500, end: 560, baseline: 112, frameTime: 74 },
    streaks: { duration: 1360, end: 536, baseline: 111, frameTime: 70 },
    blooms: { duration: 1700, end: 570, baseline: 112, frameTime: 78 }
  };
  const getJSON = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`Button asset unavailable: ${r.status}`); return r.json(); };
  const imageReady = url => new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = url; });
  const resources = Promise.all([getJSON(new URL('buttons.json?v=perf-20261022-1', base)), getJSON(new URL('../painted-button/fox-frames.json', base)), imageReady(foxURL)]);
  let serial = 0;

  const completeFill = 'M-1 -1H401V141H-1Z';
  function wakePath(x, motion) {
    const f = x - 32;
    if (motion === 'streaks') return [85,65,45,28,8,20,42,68].map((lag, i) => {
      const y = -8 + i * 20, end = x - lag;
      return `M-60 ${y} H${end-6} L${end+5} ${y+4} L${end-1} ${y+9} L${end+8} ${y+15} L${end+2} ${y+21} H-60Z`;
    }).join(' ');
    if (motion === 'blooms') return [5,120,235,350].map((center, i) => {
      const age = Math.max(0, Math.min(1, (x - center - 26) / 115));
      const scale = 1 - Math.pow(1 - age, 3), rx = 123 * scale, ry = 105 * scale;
      const cy = 76 + (i % 2 ? -7 : 7);
      return `M${center-rx} ${cy} C${center-rx*1.08} ${cy-ry*.6} ${center-rx*.46} ${cy-ry*1.04} ${center} ${cy-ry} C${center+rx*.6} ${cy-ry*1.08} ${center+rx*1.03} ${cy-ry*.48} ${center+rx} ${cy} C${center+rx*1.07} ${cy+ry*.64} ${center+rx*.42} ${cy+ry*1.03} ${center} ${cy+ry} C${center-rx*.64} ${cy+ry*1.08} ${center-rx*1.03} ${cy+ry*.4} ${center-rx} ${cy}Z`;
    }).join(' ');
    if (motion === 'ribbon') {
      const top = [], bottom = [];
      for (let px = -60; px < f; px += 12) {
        const age = Math.max(0, Math.min(1, (f - px) / 100));
        const half = 7 + 91 * (1 - Math.pow(1 - age, 3));
        top.push(`${px} ${89-half}`); bottom.unshift(`${px} ${89+half}`);
      }
      return top.length ? `M${top.join(' L')} L${f} 89 L${bottom.join(' L')}Z` : 'M-60 -30H-59V170H-60Z';
    }
    return `M-60 -30 H${f-62} C${f-54} 1 ${f-8} 22 ${f-15} 48 C${f+6} 68 ${f+18} 95 ${f+4} 116 C${f-9} 139 ${f-51} 150 ${f-55} 170 H-60Z`;
  }

  async function enhance(button) {
    if (button.dataset.foxEnhanced || !button.isConnected) return;
    button.dataset.foxEnhanced = 'true';
    try {
      const [artworks, atlas, foxSheet] = await resources;
      const version = artworks.some(item => item.id === button.dataset.foxVariant) ? button.dataset.foxVariant : '03';
      const motion = Object.hasOwn(configs, button.dataset.foxMotion) ? button.dataset.foxMotion : 'ribbon';
      const artwork = artworks.find(item => item.id === version);
      const config = configs[motion];
      const artURL = new URL(artwork.file, base).href;
      // The paper-card brush is already painted into its background image.
      // Reuse its pigment as an opt-in animation mask instead of covering it.
      const noteSurface=button.dataset.foxSurface==='booking-note';
      const noteURL=new URL('/verkennen/heidehuis/illustrations/painted-paper-note-v3.png',location.origin).href;
      const buttonArt=await imageReady(noteSurface?noteURL:artURL);
      if (!button.isConnected) return;
      const safeColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
      const idleColor = safeColor(button.dataset.foxIdleColor, '#F4511E');
      const hoverColor = safeColor(button.dataset.foxHoverColor, '#0756A6');
      const id = `veluwe-wake-${++serial}`;
      const source = noteSurface
        ? `<svg width="400" height="140" viewBox="124.292 797.34 1047.025 232.8" preserveAspectRatio="none"><defs><filter id="${id}-orange" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3 -3 0 0 -.4"/></filter></defs><image href="${noteURL}" width="1351" height="1164" filter="url(#${id}-orange)"/></svg>`
        : `<svg width="400" height="140" viewBox="0 0 ${artwork.width} ${artwork.height}" preserveAspectRatio="xMidYMid meet"><image href="${artURL}" width="${artwork.width}" height="${artwork.height}"/></svg>`;
      button.insertAdjacentHTML('beforeend', `<svg class="fox-button__art" viewBox="0 0 400 140" preserveAspectRatio="${button.hasAttribute('data-fox-stretch') ? 'none' : 'xMidYMid meet'}" aria-hidden="true"><defs>
        <filter id="${id}-lettering" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -8 8 0 0 1.5" result="creamLetters"/>
          <feComposite in="creamLetters" in2="SourceAlpha" operator="in"/>
        </filter>
        <filter id="${id}-fox-ink" color-interpolation-filters="sRGB"><feFlood flood-color="${hoverColor}"/><feComposite in2="SourceAlpha" operator="in"/></filter>
        <mask id="${id}-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="140" style="mask-type:alpha">${source}</mask>
        <mask id="${id}-label" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="140" style="mask-type:alpha"><g filter="url(#${id}-lettering)">${source}</g></mask>
        <clipPath id="${id}-trail"><path data-wake-path d="${wakePath(-50, motion)}"/></clipPath>
      </defs>
      <g mask="url(#${id}-mask)">
        <rect width="400" height="140" fill="${noteSurface?'transparent':idleColor}"/>
        <g class="fox-button__blue" clip-path="url(#${id}-trail)"><rect width="400" height="140" fill="${hoverColor}"/></g>
        <g class="fox-button__runner"><g data-fox-position opacity="0"><svg data-fox-frame x="-42" y="-60" width="84" height="60" preserveAspectRatio="xMidYMax meet"><g filter="url(#${id}-fox-ink)"><image href="${foxURL}" width="${atlas.width}" height="${atlas.height}"/></g></svg></g></g>
        ${button.hasAttribute('data-fox-label') ? '' : `<rect width="400" height="140" fill="#F3E6C8" mask="url(#${id}-label)"/>`}
      </g></svg>`);
      const sprite = button.querySelector('[data-fox-frame]');
      const fox = button.querySelector('[data-fox-position]');
      const wake = button.querySelector('[data-wake-path]');
      let raf = 0, start = 0, resetTimer = 0, hovering = false, focused = false, lastFrame = -1;
      // The painted mask narrows toward the bottom; its rectangle is too wide.
      // Find the last visible fox pixel along this exact sprite path once per button.
      function paintedExitTime(){
        try{
          const sample=document.createElement('canvas');sample.width=400;sample.height=140;
          const ctx=sample.getContext('2d',{willReadFrequently:true});
          const scale=Math.min(400/artwork.width,140/artwork.height);
          if(noteSurface)ctx.drawImage(buttonArt,124.292,797.34,1047.025,232.8,0,0,400,140);
          else ctx.drawImage(buttonArt,(400-artwork.width*scale)/2,(140-artwork.height*scale)/2,artwork.width*scale,artwork.height*scale);
          const mask=ctx.getImageData(0,0,400,140).data;
          const right=Array.from({length:140},(_,y)=>{for(let x=399;x>=0;x--)if(mask[(y*400+x)*4+3]>32&&(!noteSurface||mask[(y*400+x)*4]-mask[(y*400+x)*4+1]>40))return x;return -Infinity;});
          sample.width=84;sample.height=60;
          const rows=atlas.frames.slice(0,4).map(([sx,sy,sw,sh])=>{
            ctx.clearRect(0,0,84,60);const fit=Math.min(84/sw,60/sh);
            ctx.drawImage(foxSheet,sx,sy,sw,sh,(84-sw*fit)/2,60-sh*fit,sw*fit,sh*fit);
            const pixels=ctx.getImageData(0,0,84,60).data;
            return Array.from({length:60},(_,y)=>{for(let x=0;x<84;x++)if(pixels[(y*84+x)*4+3]>32)return x-42;return Infinity;});
          });
          for(let ms=config.duration;ms>=0;ms--){
            const x=-50+(config.end+50)*ms/config.duration;
            const row=rows[Math.floor(ms/config.frameTime)%4];
            const top=config.baseline-1.1*Math.sin(ms/config.frameTime*Math.PI)-60;
            const edge=Math.max(...row.map((left,y)=>{const py=Math.round(top+y);return py>=0&&py<140?right[py]-left:-Infinity;}));
            if(x<=edge)return ms;
          }
        }catch(_){}
        return (400+50)/(config.end+50)*config.duration;
      }
      const soundExitMs=paintedExitTime();
      button.dataset.foxSoundExitMs=String(soundExitMs);
      let soundRunning=false;
      function runningSound(running,remaining=0){
        if(soundRunning===running)return;soundRunning=running;
        const at=performance.timeOrigin+performance.now();
        window.dispatchEvent(new CustomEvent('veluwe:button-running',{detail:{id,running,at,until:at+remaining}}));
      }
      function frame(index) {
        if (index !== lastFrame) { sprite.setAttribute('viewBox', atlas.frames[index].join(' ')); lastFrame = index; }
      }
      function draw(ms) {
        const t = Math.max(0, Math.min(1, ms / config.duration));
        const x = -50 + (config.end + 50) * t;
        frame(Math.floor(Math.max(0, ms) / config.frameTime) % 4);
        fox.setAttribute('transform', `translate(${x} ${config.baseline - 1.1 * Math.sin(ms / config.frameTime * Math.PI)})`);
        fox.setAttribute('opacity', t < 1 ? '1' : '0');
        const onScreen=!document.hidden&&button.isConnected&&t<1&&x>-42&&ms<soundExitMs;
        runningSound(onScreen,Math.max(0,soundExitMs-ms));
        // Fully replace the colour field before applying the ONE shared alpha mask.
        // Layering two separately masked PNGs leaves orange under translucent blue edges.
        wake.setAttribute('d', t === 1 ? completeFill : wakePath(x, motion));
        button.dataset.foxPhase = t < 1 ? 'running' : 'blue';
      }
      function tick(now) {
        if (!button.isConnected || document.hidden || retired) { stop(); return; }
        const elapsed = Math.max(0, now - start);
        draw(elapsed);
        raf = elapsed < config.duration ? requestAnimationFrame(tick) : 0;
      }
      function enter() {
        if (retired || document.hidden || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
        runningSound(false);
        clearTimeout(resetTimer); cancelAnimationFrame(raf);
        button.classList.add('is-active');
        if (reduced.matches) { draw(config.duration); return; }
        draw(0); start = performance.now(); raf = requestAnimationFrame(tick);
      }
      function leave() {
        if (hovering || focused) return;
        runningSound(false);
        cancelAnimationFrame(raf); raf = 0;
        button.classList.remove('is-active');
        resetTimer = setTimeout(() => { wake.setAttribute('d', wakePath(-50, motion)); fox.setAttribute('opacity', '0'); button.dataset.foxPhase = 'idle'; }, reduced.matches ? 0 : 210);
      }
      button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && fine.matches) { hovering = true; enter(); } });
      button.addEventListener('pointerleave', () => { hovering = false; leave(); });
      button.addEventListener('focus', () => { if (button.matches(':focus-visible')) { focused = true; enter(); } });
      button.addEventListener('blur', () => { focused = false; leave(); });
      button.addEventListener('veluwe-replay', () => { enter(); if (!hovering && !focused) resetTimer = setTimeout(leave, config.duration + 1400); });
      let retired=false;
      function stop(){
        hovering=false;focused=false;runningSound(false);
        cancelAnimationFrame(raf);raf=0;clearTimeout(resetTimer);
        button.classList.remove('is-active');
        wake.setAttribute('d',wakePath(-50,motion));fox.setAttribute('opacity','0');button.dataset.foxPhase='idle';
      }
      reduced.addEventListener('change',()=>{if(reduced.matches)stop();});
      document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
      window.addEventListener('veluwe:page-retired',()=>{retired=true;stop();},{once:true});
      window.addEventListener('pagehide',stop);
      frame(0); button.dataset.foxPhase = 'idle'; button.dataset.foxVariant = version; button.dataset.foxMotion = motion; button.classList.add('is-ready');
      if(button.matches(':focus-visible')){focused=true;enter();}
      else if(fine.matches&&button.matches(':hover')){hovering=true;enter();}
    } catch (error) { console.warn('Using the painted button fallback:', error); }
  }
  const enhanceAll = (scope = document) => scope.querySelectorAll('[data-fox-button]').forEach(enhance);
  window.veluwePaintedButtons = { enhance, enhanceAll };
  enhanceAll();
  window.dispatchEvent(new CustomEvent('veluwe:button-prepare'));
})();
