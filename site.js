(() => {
  'use strict';
  const root = document.documentElement;
  const group = document.querySelector('.hero__foreground');
  const dayCanvas = group.querySelector('.hero__composite--day');
  const nightCanvas = group.querySelector('.hero__composite--night');
  const dayContext = dayCanvas.getContext('2d');
  // A separate transparent fox layer crosses the copy without raising foliage.
  const foxCanvas = document.createElement('canvas');
  foxCanvas.className = 'hero__fox-over-copy';
  foxCanvas.width = dayCanvas.width;
  foxCanvas.height = dayCanvas.height;
  foxCanvas.setAttribute('aria-hidden', 'true');
  group.after(foxCanvas);
  const foxContext = foxCanvas.getContext('2d');
  let nightContext;
  const [behind, fox, front] = group.querySelectorAll('.hero__plane');
  const video = group.querySelector('.hero__video-source');
  let foxAlpha;
  const foliageLayer = group.querySelector('[data-hero-foliage-canvas]');
  const foliageVideo = group.querySelector('[data-hero-foliage-video]');
  const sleepingFox = group.querySelector('.hero__sleep-source');
  const nightImages = [sleepingFox, ...document.querySelectorAll('.hero__night-plane')];
  const buttons = [...document.querySelectorAll('[data-scene-theme]')];
  const nightButton = buttons.find(button => button.dataset.sceneTheme === 'night');
  const status = document.querySelector('#scene-status');
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const phoneScreen=matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
  const menuBlocked=()=>phoneScreen.matches&&root.classList.contains('woodland-menu-open');
  const useVideoFrames = 'requestVideoFrameCallback' in video;
  // Give the new daytime clip room to move; keep the saved nighttime composition.
  const placement = { x: 920, y: 215, width: 740, height: 740 };
  const sleepWidth = 793.2456747404844;
  const sleepPlacement = { x: 950.3034602076125, y: 941 - sleepWidth * sleepingFox.height / sleepingFox.width, width: sleepWidth, height: sleepWidth * sleepingFox.height / sleepingFox.width };
  const tailPadding = 24;
  const tailEdge = document.createElement('canvas');
  tailEdge.width = 1;
  const tailContext = tailEdge.getContext('2d', { willReadFrequently: true });
  const tailByFrame = new Map();
  // Frames from the original 24 fps packed clip whose left alpha column can
  // cross the tail threshold. The other frames do not need a GPU readback.
  const tailEdgeFrames = [[31, 36], [55, 58], [77, 82], [99, 105], [123, 127], [144, 156]];
  const lowerFoliageY = 500;
  // Integer clip edges contain every sampled pixel of the fractional video
  // placement. The original decoded PNGs remain our cached static planes;
  // clipping their unchanged draws avoids an extra alpha-rasterisation pass.
  const dirty = {
    x: Math.max(0, Math.floor(placement.x - tailPadding)),
    y: Math.max(0, Math.floor(placement.y)),
    right: Math.min(dayCanvas.width, Math.ceil(placement.x + placement.width)),
    bottom: Math.min(dayCanvas.height, Math.ceil(placement.y + placement.height))
  };
  dirty.width = dirty.right - dirty.x;
  dirty.height = dirty.bottom - dirty.y;
  const introActive = () => root.classList.contains('is-intro-loading') ||
    (root.classList.contains('is-leaf-transitioning') && root.dataset.introPhase !== 'opening');
  let theme = root.dataset.theme === 'night' ? 'night' : 'day';
  let initialized = false, nightReady = false, nightPreparation, frameHandle = 0, dayVideoComposited = false;
  let paintedFoliageFrame, lastVideoFrame, dayPlayPending = false, retryDayPlay = false;
  const movingFoliage = () => !reduced.matches && foliageLayer?.dataset.foliageActive === 'true' && foliageLayer.width > 0;
  let wasIntroActive = introActive()||menuBlocked();
  let inView = false, retired = false;
  const canPlay = () => inView && !retired && theme === 'day' && !document.hidden && !reduced.matches && !introActive() && !menuBlocked();

  function syncControls() {
    root.dataset.theme = theme;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sceneTheme === theme)));
    document.querySelector('meta[name="theme-color"]').content = theme === 'night' ? '#0756A6' : '#F3E6C8';
  }
  function drawTailTip(context, source, mediaTime) {
    // A few supplied frames crop the cream tail at the clip's left boundary.
    // Continue that frame's painted edge into a small curved tip before drawing
    // the original video. All pixels come from the same moving tail.
    const height = source.height;
    const frameIndex = Math.round(mediaTime * 24);
    const knownFrame = frameIndex >= 0 && frameIndex < 193 && Math.abs(mediaTime * 24 - frameIndex) < .01;
    if (knownFrame && !tailEdgeFrames.some(([first, last]) => frameIndex >= first && frameIndex <= last)) {
      if (group.dataset.tailEdgeRepaired === 'true') group.dataset.tailEdgeRepaired = 'false';
      return;
    }
    const frameKey = knownFrame ? frameIndex / 24 : mediaTime;
    let edge = tailByFrame.get(frameKey);
    if (!edge) {
      if (tailEdge.height !== height) tailEdge.height = height;
      tailContext.clearRect(0, 0, 1, height);
      tailContext.drawImage(source, 0, 0, 1, height, 0, 0, 1, height);
      const pixels = tailContext.getImageData(0, 0, 1, height).data;
      let top = height, bottom = -1;
      for (let y = Math.floor(height * .35); y < height; y++) {
        if (pixels[y * 4 + 3] > 128) { top = Math.min(top, y); bottom = y; }
      }
      edge = [top, bottom];
      // The same decoded frame returns every loop. Reuse its measured edge
      // instead of waiting for a canvas readback again on the main thread.
      if (Number.isFinite(mediaTime) && tailByFrame.size < 600) tailByFrame.set(frameKey, edge);
    }
    const [top, bottom] = edge;
    const clipped = bottom - top > 6;
    if (group.dataset.tailEdgeRepaired !== String(clipped)) group.dataset.tailEdgeRepaired = String(clipped);
    if (!clipped) return;
    const scale = placement.height / height;
    const y = placement.y + top * scale, h = (bottom - top + 1) * scale;
    const width = Math.min(tailPadding, h * .6);
    context.save();
    context.beginPath();
    context.moveTo(placement.x + 1, y);
    context.quadraticCurveTo(placement.x - width * .6, y + h * .2, placement.x - width, y + h * .78);
    context.quadraticCurveTo(placement.x - width * .5, y + h * .9, placement.x + 1, y + h);
    context.closePath();
    context.clip();
    context.translate(placement.x + 1, y);
    context.scale(-1, 1);
    context.drawImage(source, 0, top, width / scale, bottom - top + 1, 0, 0, width + 1, h);
    context.restore();
  }
  // The phone composition keeps the lower planting, without the three
  // large upper leaves floating above the fox and across the open sky.
  function drawHeroFoliage(context, source) {
    context.save();
    if (phoneScreen.matches) {
      context.beginPath();
      context.rect(0, lowerFoliageY, dayCanvas.width, dayCanvas.height - lowerFoliageY);
      context.clip();
    }
    context.drawImage(source, 0, 0, dayCanvas.width, dayCanvas.height);
    context.restore();
  }
  function drawFrontOcclusion(context) {
    const source = movingFoliage() ? foliageLayer : front;
    const width = source === foliageLayer ? source.width : source.naturalWidth;
    const height = source === foliageLayer ? source.height : source.naturalHeight;
    const top = height * lowerFoliageY / dayCanvas.height;
    context.drawImage(source, 0, top, width, height - top,
      0, lowerFoliageY, dayCanvas.width, dayCanvas.height - lowerFoliageY);
  }
  function drawDay(source, animated = false, mediaTime) {
    // Native looping briefly seeks. Hold the animated frame through that gap.
    if (!animated && dayVideoComposited && canPlay()) return;
    if (animated && video.readyState < 2) return;
    // Sample both clips on the existing fox frame clock. The upper right
    // foliage stays behind the fox; lower leaves still overlap its paws.
    const moving = movingFoliage();
    const foliageFrame = moving ? foliageVideo.dataset.frames : null;
    if (!animated || !dayVideoComposited || paintedFoliageFrame !== foliageFrame) {
      dayContext.clearRect(0, 0, dayCanvas.width, dayCanvas.height);
      if (moving) {
        drawHeroFoliage(dayContext, foliageLayer);
        if (!animated) {
          dayContext.drawImage(source, 0, 0);
          drawFrontOcclusion(dayContext);
        }
      } else {
        drawHeroFoliage(dayContext, behind);
        if (!animated) dayContext.drawImage(source, 0, 0);
        drawHeroFoliage(dayContext, front);
      }
    }
    paintedFoliageFrame = foliageFrame;
    foxContext.clearRect(dirty.x, dirty.y, dirty.width, dirty.height);
    if (foxCanvas.dataset.visible !== String(animated)) foxCanvas.dataset.visible = String(animated);
    if (animated) {
      drawTailTip(foxContext, source, mediaTime);
      foxContext.drawImage(source, placement.x, placement.y, placement.width, placement.height);
      foxContext.save();
      // Only the fox rectangle contains pixels for the leaves to occlude.
      foxContext.beginPath();
      foxContext.rect(dirty.x, lowerFoliageY, dirty.width, dirty.bottom - lowerFoliageY);
      foxContext.clip();
      foxContext.globalCompositeOperation = 'destination-out';
      drawFrontOcclusion(foxContext);
      foxContext.restore();
    }
    dayVideoComposited = animated;
  }

  function drawNight() {
    nightContext.clearRect(0, 0, nightCanvas.width, nightCanvas.height);
    nightContext.filter = 'brightness(0.68) saturate(0.88)';
    if (movingFoliage()) drawHeroFoliage(nightContext, foliageLayer);
    else drawHeroFoliage(nightContext, behind);
    nightContext.filter = 'none';
    nightContext.drawImage(sleepingFox, sleepPlacement.x, sleepPlacement.y, sleepPlacement.width, sleepPlacement.height);
    nightContext.filter = 'brightness(0.68) saturate(0.88)';
    if (movingFoliage()) drawFrontOcclusion(nightContext);
    else drawHeroFoliage(nightContext, front);
    nightContext.filter = 'none';
    nightCanvas.dataset.foxSource = sleepingFox.getAttribute('src');
    nightCanvas.dataset.foxPlacement = JSON.stringify(sleepPlacement);
  }
  async function prepareNight() {
    nightContext ||= nightCanvas.getContext('2d');
    if (phoneScreen.matches || !window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) {
      drawNight(); return;
    }
    let worker;
    let inputs = [];
    try {
      inputs = await Promise.all([behind, front, sleepingFox].map(image => createImageBitmap(image)));
      worker = new Worker('/assets/hero/night-composite-worker.js?v=1');
      const bitmap = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Night compositor deadline')), 4000);
        worker.onmessage = event => {
          clearTimeout(timer);
          if (event.data.bitmap) resolve(event.data.bitmap);
          else reject(new Error(event.data.error || 'Night compositor unavailable'));
        };
        worker.onerror = event => {
          clearTimeout(timer); event.preventDefault();
          reject(new Error('Night compositor unavailable'));
        };
        worker.postMessage({ images: inputs, placement: sleepPlacement, width: nightCanvas.width, height: nightCanvas.height }, inputs);
      });
      try {
        nightContext.clearRect(0, 0, nightCanvas.width, nightCanvas.height);
        nightContext.drawImage(bitmap, 0, 0);
      } finally { bitmap.close(); }
      nightCanvas.dataset.foxSource = sleepingFox.getAttribute('src');
      nightCanvas.dataset.foxPlacement = JSON.stringify(sleepPlacement);
      group.dataset.nightRenderMode = 'worker';
    } catch (_) {
      drawNight();
      group.dataset.nightRenderMode = 'main-thread-fallback';
    } finally {
      worker?.terminate();
      inputs.forEach(image => image.close());
    }
  }
  function ensureNight() {
    if (nightReady) return Promise.resolve(true);
    if (nightPreparation) return nightPreparation;
    nightImages.forEach(image => {
      if (image.dataset.nightSrc && !image.hasAttribute('src')) image.src = image.dataset.nightSrc;
    });
    let deadline;
    nightPreparation = Promise.race([
      Promise.all([behind, front, ...nightImages].map(image => image.decode())),
      new Promise((_, reject) => { deadline = setTimeout(() => reject(new Error('Night artwork deadline')), 4500); })
    ]).then(async () => {
      clearTimeout(deadline);
      await prepareNight();
      nightReady = true;
      return true;
    }).catch(error => {
      console.warn('Night artwork could not load:', error);
      return false;
    }).finally(() => {
      clearTimeout(deadline);
      nightPreparation = undefined;
    });
    return nightPreparation;
  }
  function stopVideo() {
    if (frameHandle) {
      if (useVideoFrames) video.cancelVideoFrameCallback(frameHandle);
      else cancelAnimationFrame(frameHandle);
      frameHandle = 0;
    }
    video.pause();
  }
  function nextFrame() {
    if (frameHandle || !canPlay()) return;
    frameHandle = useVideoFrames ? video.requestVideoFrameCallback(frame) : requestAnimationFrame(frame);
  }
  function frame(_time, metadata) {
    frameHandle = 0;
    if (!canPlay()) return;
    // The packed clip has a constant 24 fps cadence. Older browsers expose
    // playback time between those frames, so use the frame index there.
    const mediaTime = metadata?.mediaTime ?? Math.floor(video.currentTime * 24) / 24;
    if (video.readyState >= 2 && (useVideoFrames || lastVideoFrame !== mediaTime)) {
      const frames = foxAlpha.frames;
      const transparentFox = foxAlpha.draw();
      if (foxAlpha.frames !== frames) {
        lastVideoFrame = mediaTime;
        drawDay(transparentFox, true, mediaTime);
        if (!group.hasAttribute('data-fox-motion-ready')) group.dataset.foxMotionReady = 'true';
      }
    }
    nextFrame();
  }
  function prepareDaySource(preload = 'none') {
    if (preload === 'auto') video.preload = 'auto';
    if (foxAlpha) return;
    foxAlpha = new window.VeluweAlphaVideo(video,{source:'/assets/fox-day-silent-v3-packed.mp4',width:1440,height:1440});
    video.src = video.dataset.src;
  }
  let preparedFox = false;
  addEventListener('veluwe:hero-prepare', ({detail}) => {
    if (theme !== 'day' || reduced.matches) return;
    detail.waitUntil((async () => {
      prepareDaySource('auto');
      await detail.waitForVideo(video);
      if (detail.signal.aborted || reduced.matches) return;
      if (foxAlpha.frames > 0) { preparedFox = true; return; }
      foxAlpha.draw();
      preparedFox = foxAlpha.frames > 0;
      if (!preparedFox) throw new Error('Could not prepare the daytime fox frame');
    })());
  });
  addEventListener('veluwe:hero-present', () => {
    if (theme !== 'day' || !initialized || !preparedFox || reduced.matches) return;
    drawDay(foxAlpha.canvas, true, video.currentTime);
    group.dataset.foxMotionReady = 'true';
  });
  async function playDay() {
    if (introActive()) { stopVideo(); return; }
    if (!initialized || !canPlay()) return;
    if (dayPlayPending) { retryDayPlay = true; return; }
    prepareDaySource();
    if (!video.paused && frameHandle) return;
    dayPlayPending = true;
    try {
      await video.play();
      if (!canPlay()) { stopVideo(); return; }
      group.dataset.foxSource = 'video';
      nextFrame();
    } catch (error) {
      if (canPlay() && error.name !== 'AbortError') console.warn('Using the original daytime fox fallback:', error);
    } finally {
      dayPlayPending = false;
      const retry = retryDayPlay;
      retryDayPlay = false;
      if (canPlay()) {
        if (!video.paused) nextFrame();
        else if (retry) playDay();
      }
    }
  }
  function setTheme(value, persist = true) {
    if (!['day', 'night'].includes(value) || value === 'night' && !nightReady) return;
    theme = value;
    syncControls();
    if (theme === 'night') { stopVideo(); group.dataset.foxSource = 'sleeping-image'; }
    else playDay();
    if (persist) {
      try { localStorage.setItem('veluwe-scene-theme', theme); } catch (_) {}
      const url = new URL(location.href);
      if (url.searchParams.has('theme')) { url.searchParams.set('theme', theme); history.replaceState(null, '', url); }
      status.textContent = theme === 'night' ? 'Nachtweergave' : 'Dagweergave';
    }
  }
  let switching = false;
  buttons.forEach(button => button.addEventListener('click', async () => {
    const nextTheme = button.dataset.sceneTheme;
    if (nextTheme === theme || switching || window.veluweTransition?.busy) return;
    switching = true;
    try {
      // Fetch while the leaves close; commit the theme only when its painting is ready.
      const ready = nextTheme === 'night' ? ensureNight() : Promise.resolve(true);
      const apply = async (current = () => true) => {
        if (await ready && current()) setTheme(nextTheme);
      };
      if (window.veluweTransition) await window.veluweTransition.run(apply, { kind: 'theme' });
      else await apply();
    } finally { switching = false; }
  }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopVideo(); else playDay(); });
  new MutationObserver(() => {
    const active = introActive()||menuBlocked();
    if (active === wasIntroActive) return;
    wasIntroActive = active;
    // The painted scene is revealed under the canopy. Start video when the
    // transition releases it; don't compete with the opening animation.
    if (active) stopVideo();
    else playDay();
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  reduced.addEventListener('change', () => { if (reduced.matches) { stopVideo(); if (initialized) drawDay(fox); } else playDay(); });
  phoneScreen.addEventListener('change', () => {
    if (!initialized) return;
    dayVideoComposited = false;
    drawDay(fox);
    if (nightReady) drawNight();
    playDay();
  });
  new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    inView = entry.isIntersecting && entry.intersectionRatio >= .12;
    if (canPlay()) playDay(); else stopVideo();
  }, {threshold: [0, .12]}).observe(group.closest('.hero'));
  addEventListener('veluwe:page-retired', () => { retired = true; stopVideo(); });
  addEventListener('pagehide', () => { retired = true; stopVideo(); });
  addEventListener('pageshow', () => { retired = false; playDay(); });
  addEventListener('veluwe:foliage-frame', () => {
    if (!initialized) return;
    // Playing fox clips already drive their own compositor. Refresh only
    // still fallbacks here so foliage doesn't add a second full render loop.
    if (theme === 'day' && (video.paused || video.readyState < 2)) drawDay(fox);
    if (theme === 'night' && nightReady && !group.classList.contains('has-sleep-video')) drawNight();
  });
  syncControls();
  const initialNight = theme === 'night' ? ensureNight() : null;
  async function start() {
    try {
      await Promise.all([behind, fox, front].map(image => image.decode()));
      drawDay(fox);
      initialized = true;
      group.dataset.playback = 'native-loop';
      group.dataset.videoPlacement = JSON.stringify(placement);
      group.dataset.renderMode = 'cached-foliage-separate-fox';
      group.dataset.dirtyRectangle = JSON.stringify(dirty);
      if (initialNight && !await initialNight) theme = 'day';
      group.classList.add('is-composited');
      setTheme(theme, false);
    } catch (error) {
      console.warn('Using the original fox fallback:', error);
    } finally {
      nightButton.disabled = false;
      // Incoming transitions need only the current scene, not both themes.
      root.dataset.sceneReady = 'true';
    }
  }
  start();
})();
