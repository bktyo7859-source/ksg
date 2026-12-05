/* Shared visitor motion preference. Load before scene scripts. */
(() => {
  'use strict';
  if (window.veluweMotion) return;
  const root = document.documentElement;
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey = 'veluwe-motion-paused-v1';
  let paused = false, retired = false;
  try { paused = localStorage.getItem(storageKey) === 'true'; } catch (_) {}
  class MotionQuery extends EventTarget {
    get matches() { return paused || system.matches; }
    get media() { return system.media; }
  }
  const query = new MotionQuery();
  let previous = query.matches;
  function sync() {
    root.dataset.motion = query.matches ? 'paused' : 'running';
    root.dataset.motionPreference = paused ? 'paused' : 'system';
    if (previous !== query.matches) {
      previous = query.matches;
      const event = new Event('change');
      Object.defineProperties(event, {matches: {value: query.matches}, media: {value: query.media}});
      query.dispatchEvent(event);
    }
    window.dispatchEvent(new CustomEvent('veluwe:motion-change', {
      detail: {paused, reduced: query.matches, systemReduced: system.matches}
    }));
  }
  function setPaused(value) {
    paused = Boolean(value);
    try { localStorage.setItem(storageKey, String(paused)); } catch (_) {}
    sync();
  }
  function activity() {
    root.dataset.sceneActivity = retired || document.hidden ? 'inactive' : 'active';
  }
  system.addEventListener('change', sync);
  addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      try { paused = localStorage.getItem(storageKey) === 'true'; } catch (_) {}
      sync();
    }
  });
  document.addEventListener('visibilitychange', activity);
  addEventListener('veluwe:page-retired', () => { retired = true; activity(); });
  addEventListener('pagehide', () => { retired = true; activity(); });
  addEventListener('pageshow', () => { retired = false; activity(); });
  window.veluweMotion = Object.freeze({query, setPaused,
    get paused() { return paused; }, get systemReduced() { return system.matches; }});
  sync(); activity();
})();
