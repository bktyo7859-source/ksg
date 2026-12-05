(() => {
  'use strict';
  const videos = [...document.querySelectorAll('[data-stay-card-video]')];
  if (!videos.length) return;
  const root = document.documentElement;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  let retired = false, preloadAllowed = false, preloadTimer;
  const theme = () => root.dataset.theme === 'night' ? 'night' : 'day';
  const enabled = () => !retired && !reduced.matches && !document.hidden &&
    !root.classList.contains('is-intro-loading') && !root.classList.contains('is-leaf-transitioning');
  const cards = videos.map(video => {
    video.muted = true;
    video.defaultPlaybackRate = .7;
    video.playbackRate = .7;
    return {video, card:video.closest('.stay-card__visual').querySelector('[data-stay-art]'),
      motion:video.closest('.stay-card__motion'), near:false, exposed:false, visible:false,
      source:null, decoded:false, pending:false, revision:0, failed:new Set()};
  });
  function sourceFor(state) {
    return theme() === 'night' ? state.video.dataset.nightSrc : state.video.dataset.daySrc;
  }
  const shouldPlay = state => enabled() && state.visible && state.motion.classList.contains('is-ready') &&
    state.source === sourceFor(state) && !state.failed.has(state.source);
  function presentFirstFrame(state) {
    if (!state.source || state.source !== sourceFor(state) || state.failed.has(state.source) ||
        !state.decoded || state.video.readyState < 2 || state.motion.classList.contains('is-ready')) return;
    const entering = state.card.closest('.stay-card')?.dataset.stayEntrance === 'pending';
    // If a slow download missed the entrance, keep the original painting
    // for this visit. The decoded video takes over after the card leaves view.
    if (!state.exposed || entering || root.classList.contains('is-leaf-transitioning')) {
      state.motion.classList.add('is-ready');
    }
  }
  function sync(state) {
    const source = sourceFor(state);
    if (state.source !== source) {
      state.motion.classList.remove('is-ready');
      state.video.pause();
    }
    if (enabled() && (state.visible || state.near && preloadAllowed) && source && !state.failed.has(source) && state.source !== source) {
      state.source = source;
      state.revision++;
      state.pending = false;
      state.decoded = false;
      // Buffer the short loop as the card approaches; playback is still
      // restricted to cards in view. A matching still covers slow networks.
      state.video.preload = 'auto';
      state.video.src = source;
      state.video.playbackRate = .7;
    }
    presentFirstFrame(state);
    if (shouldPlay(state)) {
      if (!state.pending && state.video.paused) {
        state.pending = true;
        const revision = state.revision;
        state.video.play().catch(() => {}).finally(() => {
          if (revision !== state.revision) return;
          state.pending = false;
          if (!shouldPlay(state)) state.video.pause();
        });
      }
    } else state.video.pause();
  }
  function syncAll() { cards.forEach(sync); }
  function allowPreload() {
    if (preloadAllowed || preloadTimer || !enabled()) return;
    // Visible cards always load immediately. Speculative downloads wait
    // briefly for the hero to start, then warm nearby cards while scrolling.
    preloadTimer = setTimeout(() => {
      preloadTimer = undefined;
      if (enabled()) { preloadAllowed = true; syncAll(); }
    }, 1200);
  }
  for (const state of cards) {
    state.video.addEventListener('loadeddata', () => { state.decoded = true; sync(state); });
    state.video.addEventListener('error', () => {
      state.failed.add(state.source);
      state.motion.classList.remove('is-ready');
      state.video.pause();
    });
  }
  if ('IntersectionObserver' in window) {
    const byElement = new Map(cards.map(state => [state.card, state]));
    const preload = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const state = byElement.get(entry.target);
        state.near = entry.isIntersecting;
        sync(state);
      }
    }, {rootMargin:'600px 100px'});
    const playback = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const state = byElement.get(entry.target);
        state.exposed = entry.isIntersecting && entry.intersectionRatio > 0;
        state.visible = entry.isIntersecting && entry.intersectionRatio >= .1;
        sync(state);
      }
    }, {threshold:[0,.1]});
    cards.forEach(state => {preload.observe(state.card);playback.observe(state.card);});
  } else cards.forEach(state => {state.near = state.visible = true;});
  function syncActivity() { syncAll(); allowPreload(); }
  let wasEnabled = enabled();
  new MutationObserver(records => {
    const active = enabled();
    if (active !== wasEnabled || records.some(record => record.attributeName === 'data-theme')) syncActivity();
    wasEnabled = active;
  }).observe(root, {attributes:true, attributeFilter:['data-theme','class']});
  reduced.addEventListener('change', syncActivity);
  document.addEventListener('visibilitychange', syncActivity);
  addEventListener('veluwe:intro-complete', syncActivity);
  addEventListener('veluwe:page-retired', () => {retired = true;syncAll();});
  addEventListener('pagehide', () => {retired = true;syncAll();});
  addEventListener('pageshow', () => {retired = false;syncActivity();});
  syncActivity();
})();
