(() => {
  'use strict';
  const group = document.querySelector('.hero__foreground');
  const video = group?.querySelector('.hero__sleep-video-source');
  if (!video) return;
  const root = document.documentElement;
  const hero = group.closest('.hero');
  const nightCanvas = group.querySelector('.hero__composite--night');
  const foliageLayer = group.querySelector('[data-hero-foliage-canvas]');
  const reduced = window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)');
  const phoneScreen = matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
  const scene = document.createElement('div');
  scene.className = 'hero__sleep-scene';
  scene.setAttribute('aria-hidden', 'true');
  const layers = ['behind', 'front'].map(name => {
    const image = new Image();
    image.dataset.src = group.querySelector(`.hero__${name}`).src;
    image.className = `hero__sleep-layer hero__sleep-${name}`;
    image.alt = '';
    return image;
  });
  // Native animated WebP uses the exact colour/alpha frames of the original
  // sleeping clip, without hidden-video autoplay or a WebGL dependency.
  const fox = new Image();
  fox.className = 'hero__sleep-video';
  fox.width = 800; fox.height = 562; fox.alt = '';
  const animation = '/assets/hero/sleeping-fox-v03-loop.webp';
  const poster = group.querySelector('.hero__sleep-source').dataset.nightSrc;
  const movingLayers = ['behind', 'front'].map(name => {
    const layer = document.createElement('canvas');
    layer.width = 1672; layer.height = 941;
    layer.className = `hero__sleep-layer hero__sleep-${name} hero__sleep-foliage`;
    return layer;
  });
  let movingContexts;
  scene.append(layers[0], movingLayers[0], fox, layers[1], movingLayers[1]);
  group.append(scene);
  video.pause();
  let visible = false, retired = false, ready = false, animationReady = false;
  let requested = '', placement = '', layerPreparation, warmSignal;
  const warming = () => warmSignal && !warmSignal.aborted && !reduced.matches && root.dataset.theme === 'night';
  function prepareLayers() {
    if (!layerPreparation) {
      layers.forEach(image => { image.src = image.dataset.src; });
      layerPreparation = Promise.all(layers.map(image => image.decode())).then(() => { ready = true; });
    }
    return layerPreparation;
  }
  const enabled = () => !retired && visible && !document.hidden &&
    !reduced.matches && root.dataset.theme === 'night' &&
    !root.classList.contains('is-intro-loading') &&
    (!root.classList.contains('is-leaf-transitioning') || root.dataset.introPhase === 'opening') &&
    !(phoneScreen.matches && root.classList.contains('woodland-menu-open')) &&
    group.classList.contains('is-composited');
  function drawMovingFoliage() {
    const active = !reduced.matches && foliageLayer?.dataset.foliageActive === 'true' && foliageLayer.width > 0;
    if (scene.classList.contains('has-foliage-video') !== !!active) scene.classList.toggle('has-foliage-video', !!active);
    if (!active) return;
    movingContexts ||= movingLayers.map(layer => layer.getContext('2d'));
    const [behindContext, frontContext] = movingContexts;
    behindContext.clearRect(0, 0, 1672, 941);
    behindContext.drawImage(foliageLayer, 0, 0, 1672, 941);
    frontContext.clearRect(0, 0, 1672, 941);
    const top = foliageLayer.height * 500 / 941;
    frontContext.drawImage(foliageLayer, 0, top, foliageLayer.width, foliageLayer.height - top,
      0, 500, 1672, 441);
  }
  function sync() {
    const saved = nightCanvas.dataset.foxPlacement;
    const eligible = enabled() && !!saved;
    if (eligible && !layerPreparation) {
      prepareLayers().then(sync).catch(() => {video.dataset.playback = 'foliage-load-error';});
    }
    const active = eligible && ready;
    if (active && saved !== placement) {
      const rect = JSON.parse(saved);
      Object.assign(fox.style, {left:`${rect.x/1672*100}%`, top:`${rect.y/941*100}%`,
        width:`${rect.width/1672*100}%`, height:`${rect.height/941*100}%`});
      placement = saved;
    }
    const next = active || warming() ? animation : requested && poster;
    if (requested !== next) {
      requested = next; animationReady = false; fox.src = next;
    }
    const animated = active && animationReady;
    if (group.classList.contains('has-sleep-video') !== animated) {
      if (animated) drawMovingFoliage();
      group.classList.toggle('has-sleep-video', animated);
    }
    const playback = animated ? 'native-animated-image' : active ? 'loading-animation' : 'paused';
    if (video.dataset.playback !== playback) video.dataset.playback = fox.dataset.playback = playback;
  }
  addEventListener('veluwe:hero-prepare', ({detail}) => {
    if (root.dataset.theme !== 'night' || reduced.matches) return;
    warmSignal = detail.signal;
    sync();
    detail.waitUntil(Promise.all([prepareLayers(), fox.decode()]).then(() => {
      if (!detail.signal.aborted && requested === animation) { animationReady = true; sync(); }
    }));
  });
  fox.addEventListener('load', () => {
    animationReady = requested === animation;
    sync();
  });
  fox.addEventListener('error', () => {
    animationReady = false;
    group.classList.remove('has-sleep-video');
    video.dataset.playback = 'image-load-error';
  });
  addEventListener('veluwe:foliage-frame', () => {
    if (enabled() && animationReady) drawMovingFoliage();
  });
  new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    visible = entry.isIntersecting && entry.intersectionRatio >= .12; sync();
  }, {threshold:[0,.12]}).observe(hero);
  new MutationObserver(sync).observe(root, {attributes:true,attributeFilter:['data-theme','class']});
  new MutationObserver(sync).observe(group, {attributes:true,attributeFilter:['class']});
  new MutationObserver(sync).observe(nightCanvas, {attributes:true,attributeFilter:['data-fox-placement']});
  reduced.addEventListener('change', sync);
  phoneScreen.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  addEventListener('veluwe:intro-complete', sync);
  addEventListener('veluwe:page-retired', () => {retired = true; sync();});
  addEventListener('pagehide', () => {retired = true; sync();});
  addEventListener('pageshow', () => {retired = false; sync();});
})();
