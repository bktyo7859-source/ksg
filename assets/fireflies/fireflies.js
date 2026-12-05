(() => {
  'use strict';
  const shopPainting = document.querySelector('.shop-night__painting');
  const foreground = document.querySelector('.hero__foreground') || shopPainting;
  const shopMode = foreground === shopPainting;
  if (!foreground || foreground.querySelector('.hero__fireflies')) return;
  const root = document.documentElement;
  const nightArt = foreground.querySelector('.hero__composite--night');
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));

  // Varied depths and independent roaming paths, anchored to the live artwork.
  // Soft round cores only: no pointed rays or lens-flare star shapes.
  const lights = [
    { x: 135, y: 590, scale: 1, angle: -8, drift: 52, rise: 34, period: 8.7, glow: 4.9, phase: -2.1 },
    { x: 171, y: 704, scale: .9, angle: 18, drift: -43, rise: 43, period: 10.1, glow: 5.6, phase: -4.3 },
    { x: 265, y: 675, scale: .92, angle: -19, drift: 64, rise: 29, period: 9.3, glow: 4.3, phase: -1.4 },
    { x: 600, y: 842, scale: 1.03, angle: 9, drift: -58, rise: 36, period: 8.4, glow: 6.2, phase: -3.4 },
    { x: 1478, y: 385, scale: .88, angle: 12, drift: 54, rise: 45, period: 9.8, glow: 5.2, phase: -1.8 },
    { x: 1535, y: 490, scale: .92, angle: -13, drift: -46, rise: 35, period: 10.8, glow: 4.7, phase: -3.1 },
    { x: 1570, y: 782, scale: .96, angle: 21, drift: 63, rise: 42, period: 9.6, glow: 5.8, phase: -.6 },
    { x: 98, y: 300, scale: .58, angle: 6, drift: 39, rise: 29, period: 12.1, glow: 4.8, phase: -5.2 },
    { x: 330, y: 410, scale: .72, angle: -12, drift: -68, rise: 38, period: 10.4, glow: 5.7, phase: -1.7 },
    { x: 415, y: 675, scale: .65, angle: 15, drift: 48, rise: 43, period: 8.9, glow: 4.5, phase: -6.3 },
    { x: 730, y: 770, scale: .56, angle: -7, drift: -61, rise: 31, period: 11.3, glow: 6.1, phase: -3.8 },
    { x: 880, y: 680, scale: .52, angle: 12, drift: 73, rise: 34, period: 12.7, glow: 5.3, phase: -7.1 },
    { x: 1110, y: 610, scale: .75, angle: -15, drift: -57, rise: 47, period: 9.1, glow: 5.9, phase: -2.9 },
    { x: 1260, y: 735, scale: .82, angle: 9, drift: 67, rise: 36, period: 10.6, glow: 4.6, phase: -5.4 },
    { x: 1390, y: 570, scale: .64, angle: -4, drift: -49, rise: 40, period: 11.8, glow: 6.3, phase: -4.6 },
    { x: 1550, y: 210, scale: .6, angle: 17, drift: 43, rise: 28, period: 10.9, glow: 5.1, phase: -8.1 },
    { x: 1380, y: 240, scale: .57, angle: -11, drift: -62, rise: 37, period: 12.4, glow: 5.5, phase: -3.5 },
    { x: 470, y: 120, scale: .54, angle: 8, drift: 55, rise: 32, period: 11.6, glow: 6, phase: -6.7 },
    { x: 320, y: 245, scale: .61, angle: -5, drift: -47, rise: 39, period: 9.7, glow: 4.4, phase: -2.4 },
    { x: 1050, y: 830, scale: .68, angle: 14, drift: 72, rise: 33, period: 10.3, glow: 5.4, phase: -4.9 },
  ];

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'hero__fireflies');
  svg.setAttribute('viewBox', '0 0 1672 941');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  // Every mark shares its motion clock with the nearby reflected light.
  const mark = `
    <circle class="firefly__halo" r="46" fill="url(#veluwe-firefly-halo)"/>
    <circle r="22" fill="url(#veluwe-firefly-near)"/>
    <path d="M-.5-5.2C2.6-5.5 4.8-3 4.7-.2 4.9 2.5 2.6 5.1-.3 5.3-2.8 5.3-4.7 3-4.8.1-4.8-2.5-3.1-4.9-.5-5.2Z" fill="#fff0b2"/>
    <ellipse cx="-.45" cy="-.6" rx="2.35" ry="3.25" fill="#fff8d5" opacity=".9"/>
  `;
  svg.innerHTML = `
    <defs>
      <radialGradient id="veluwe-firefly-halo">
        <stop offset="0" stop-color="#ffe695" stop-opacity=".62"/>
        <stop offset=".19" stop-color="#ffdc73" stop-opacity=".38"/>
        <stop offset=".48" stop-color="#f9c651" stop-opacity=".17"/>
        <stop offset="1" stop-color="#eeb945" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="veluwe-firefly-near">
        <stop offset="0" stop-color="#fff7cf" stop-opacity=".95"/>
        <stop offset=".2" stop-color="#ffe995" stop-opacity=".8"/>
        <stop offset=".45" stop-color="#ffd467" stop-opacity=".3"/>
        <stop offset="1" stop-color="#f4bd40" stop-opacity="0"/>
      </radialGradient>
    </defs>
    ${lights.map(light => `
      <g class="firefly" transform="translate(${light.x} ${light.y})">
        <g class="firefly__drift">
          <g class="firefly__light" transform="rotate(${light.angle}) scale(${light.scale})">
            ${mark}
          </g>
        </g>
      </g>`).join('')}
  `;
  foreground.append(svg);

  // Reflections use only the two foreground foliage masks, never a fox still.
  // Their alpha prevents light spill into the fox, sky, cabin or landscape.
  const reflection = document.createElement('canvas');
  reflection.className = 'hero__firefly-reflection';
  reflection.width = 960;
  reflection.height = Math.round(960 * 941 / 1672);
  reflection.setAttribute('aria-hidden', 'true');
  if (!shopMode) foreground.insertBefore(reflection, svg);
  const context = reflection.getContext('2d');
  const litArt = document.createElement('canvas');
  litArt.width = reflection.width;
  litArt.height = reflection.height;
  const litContext = litArt.getContext('2d');
  const movingMarks = [...svg.querySelectorAll('.firefly__drift')];
  const breathingMarks = [...svg.querySelectorAll('.firefly__light')];
  const halos = [...svg.querySelectorAll('.firefly__halo')];
  let prepared = false;
  let frame = 0;
  let elapsed = 0;
  let previous = 0;
  let lastPaint = 0;
  let introVisible = root.classList.contains('is-intro-loading');
  let retired = false;
  let inView = true;

  const canAnimate = () => !retired && inView && !document.hidden && root.dataset.theme === 'night' && !root.classList.contains('is-intro-loading');

  function prepareReflection() {
    if (!nightArt || !foreground.classList.contains('is-composited')) return;
    const moving = foreground.querySelector('[data-hero-foliage-canvas]');
    const live = !reduced.matches && moving?.dataset.foliageActive === 'true';
    if (prepared && !live && reflection.dataset.lightSource === 'night-foliage-only') return;
    // Cache foliage only. A cached fox becomes a stationary translucent
    // double when its brightened pixels are painted over the moving video.
    const foliage = [...foreground.querySelectorAll('.hero__behind,.hero__front')];
    if (foliage.length !== 2 || foliage.some(image => !image.complete || !image.naturalWidth)) return;
    litContext.clearRect(0,0,litArt.width,litArt.height);
    litContext.filter = 'brightness(2.04) saturate(.8976) sepia(.18)';
    if (live) litContext.drawImage(moving,0,0,litArt.width,litArt.height);
    else for (const image of foliage) litContext.drawImage(image,0,0,litArt.width,litArt.height);
    litContext.filter = 'none';
    prepared = true;
    reflection.dataset.lightSource = live ? 'live-night-foliage' : 'night-foliage-only';
  }

  function paint(time) {
    if (shopMode) {
      const art=foreground.querySelector('img'),w=art?.naturalWidth||1536,h=art?.naturalHeight||1024;
      svg.setAttribute('viewBox','0 0 '+w+' '+h);
      svg.querySelectorAll('.firefly').forEach((mark,index)=>mark.setAttribute('transform','translate('+(lights[index].x/1672*w)+' '+(lights[index].y/941*h)+')'));
    }
    prepareReflection();
    const bounds=svg.getBoundingClientRect();
    const artWidth=svg.viewBox.baseVal.width,artHeight=svg.viewBox.baseVal.height;
    const scaleX=bounds.width/artWidth,scaleY=bounds.height/artHeight;
    context.globalCompositeOperation = 'source-over';
    context.setTransform(reflection.width / 1672, 0, 0, reflection.height / 941, 0, 0);
    context.clearRect(0, 0, 1672, 941);
    lights.forEach((light, index) => {
      const driftPhase = (time + light.phase) * Math.PI * 2 / light.period;
      const breathPhase = (time + light.phase) * Math.PI * 2 / light.glow;
      let dx = (Math.sin(driftPhase) + Math.sin(driftPhase * 1.73 + index) * .2) * light.drift;
      let dy = (Math.sin(driftPhase + .7) + Math.sin(driftPhase * .63 + index) * .3) * light.rise;
      const originX=shopMode?light.x/1672*artWidth:light.x;
      const originY=shopMode?light.y/941*artHeight:light.y;
      const flee=window.veluweInsectCursor?.offset(movingMarks[index],
        bounds.left+(originX+dx)*scaleX,bounds.top+(originY+dy)*scaleY,scaleX,scaleY) || [0,0];
      dx+=flee[0];dy+=flee[1];
      const breath = .68 + (.5 + .5 * Math.sin(breathPhase)) * .32;
      movingMarks[index].setAttribute('transform', `translate(${dx.toFixed(3)} ${dy.toFixed(3)})`);
      breathingMarks[index].style.opacity = breath;
      halos[index].style.opacity = .82 + (breath - .68) * .56;
      if (!prepared) return;

      const x = light.x + dx;
      const y = light.y + dy;
      const radius = 169 * light.scale;
      const lightPool = context.createRadialGradient(x, y, 2, x, y, radius);
      // Brighten the original painted pigment, rather than adding a yellow disc.
      lightPool.addColorStop(0, `rgba(255,255,255,${.92 * breath})`);
      lightPool.addColorStop(.27, `rgba(255,255,255,${.64 * breath})`);
      lightPool.addColorStop(.65, `rgba(255,255,255,${.25 * breath})`);
      lightPool.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = lightPool;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    });
    if (prepared) {
      context.globalCompositeOperation = 'source-in';
      context.drawImage(litArt, 0, 0, 1672, 941);
      context.globalCompositeOperation = 'source-over';
    }
  }

  function tick(now) {
    frame = 0;
    if (!canAnimate()) return;
    if (previous) elapsed += Math.min(now - previous, 80) / 1000;
    previous = now;
    // One shared clock keeps the reflected light exactly under its moving firefly.
    if (now - lastPaint >= 32) { paint(elapsed); lastPaint = now; }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const active = canAnimate();
    if (!active || reduced.matches) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      if (active) paint(elapsed);
      return;
    }
    // Scroll-related DOM updates must not restart the animation's clock.
    if (frame) return;
    previous = 0;
    paint(elapsed);
    frame = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  new MutationObserver(() => {
    const visible = root.classList.contains('is-intro-loading');
    if (visible === introVisible) return;
    introVisible = visible;
    sync();
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe(foreground, { attributes: true, attributeFilter: ['class'] });
  if (shopMode) foreground.querySelector('img')?.addEventListener('load',sync);
  new IntersectionObserver(entries => { inView = entries[0].isIntersecting && entries[0].intersectionRatio >= .01; sync(); }, {threshold:[0,.01]}).observe(shopMode ? foreground : foreground.closest('.hero'));
  addEventListener('veluwe:page-retired', () => { retired = true; sync(); });
  addEventListener('pagehide', () => { retired = true; sync(); });
  addEventListener('pageshow', () => { retired = false; sync(); });
  sync();
})();
