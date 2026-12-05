(() => {
  'use strict';
  if (!window.Lenis || window.veluweSmoothScroll) return;
  const root = document.documentElement;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const locks = [
    'is-intro-loading', 'woodland-menu-open', 'is-leaf-transitioning',
    'is-door-transitioning', 'is-stay-navigating', 'heidehuis-leaving',
    'cabin-detail-leaving', 'heidehuis-arriving', 'cabin-detail-arriving',
    'leaf-arrival', 'door-arrival'
  ];
  let lenis = null;
  let pageHidden = false;
  let frame = 0;
  let primedAt = 0;

  function wake() {
    if (!frame && lenis?.isScrolling === 'smooth') frame = requestAnimationFrame(advance);
  }

  function advance(time) {
    frame = 0;
    if (lenis?.isScrolling !== 'smooth') return;
    lenis.raf(Math.max(time, primedAt));
    wake();
  }

  function cancelFrame() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function primeClock() {
    if (frame || lenis.isScrolling === 'smooth') return;
    primedAt = performance.now();
    lenis.raf(primedAt);
  }

  function moveTo(target, options) {
    primeClock();
    lenis.scrollTo(target, options);
    wake();
  }

  function locked() {
    return pageHidden || document.hidden || Boolean(document.fullscreenElement) ||
      locks.some(name => root.classList.contains(name)) ||
      ['hidden', 'clip'].includes(document.body.style.overflow) ||
      Boolean(document.querySelector('dialog[open]'));
  }

  function syncLock() {
    if (!lenis) { root.dataset.smoothScroll = 'native'; return; }
    const paused = locked();
    if (paused && !lenis.isStopped) { lenis.stop(); cancelFrame(); }
    else if (!paused && lenis.isStopped) lenis.start();
    const state = paused ? 'paused' : 'active';
    if (root.dataset.smoothScroll !== state) root.dataset.smoothScroll = state;
  }

  function configure() {
    if (reduced.matches) {
      cancelFrame();
      lenis?.destroy(); lenis = null;
    } else if (!lenis) {
      lenis = new Lenis({
        autoRaf: false,
        lerp: .085,
        smoothWheel: true,
        syncTouch: false,
        wheelMultiplier: 1,
        allowNestedScroll: true,
        anchors: false,
        stopInertiaOnNavigate: true,
        // Embedded maps scroll with the page; full-screen maps and dialogs scroll natively.
        prevent: node => node.matches('dialog, [data-native-scroll]') || Boolean(document.fullscreenElement?.contains(node)),
        virtualScroll: ({event}) => {
          if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return false;
          if (event.type === 'wheel' && lenis && !lenis.isStopped && !frame) {
            primeClock();
            // Let Lenis process the wheel event before checking for momentum.
            queueMicrotask(wake);
          }
          return true;
        }
      });
    }
    syncLock();
  }

  // Clicking or using a keyboard must immediately take control from coasting.
  function cancelMomentum() {
    if (!lenis?.isScrolling || lenis.isStopped) return;
    lenis.stop(); lenis.start();
    cancelFrame();
  }
  addEventListener('pointerdown', cancelMomentum, {capture: true, passive: true});
  addEventListener('keydown', event => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab'].includes(event.key)) cancelMomentum();
  }, {capture: true});
  document.addEventListener('focusin', cancelMomentum);

  const stateObserver = new MutationObserver(syncLock);
  stateObserver.observe(root, {attributes: true, attributeFilter: ['class']});
  stateObserver.observe(document.body, {attributes: true, attributeFilter: ['style']});
  const modalObserver = new MutationObserver(syncLock);
  modalObserver.observe(document.body, {subtree: true, attributes: true, attributeFilter: ['open']});
  document.addEventListener('visibilitychange', syncLock);
  document.addEventListener('fullscreenchange', syncLock);
  addEventListener('pagehide', () => { pageHidden = true; syncLock(); });
  addEventListener('pageshow', () => { pageHidden = false; lenis?.resize(); syncLock(); });
  addEventListener('veluwe:page-retired', () => { pageHidden = true; cancelFrame(); lenis?.destroy(); lenis = null; stateObserver.disconnect(); modalObserver.disconnect(); });
  reduced.addEventListener('change', configure);
  window.veluweSmoothScroll = Object.freeze({
    get enabled() { return Boolean(lenis); },
    get paused() { return Boolean(lenis?.isStopped); },
    scrollBy(amount) {
      if(lenis){if(!lenis.isStopped)moveTo(lenis.targetScroll+amount);}
      else window.scrollBy({top:amount,behavior:'instant'});
    },
    scrollTo(target, {immediate = false} = {}) {
      if (lenis) moveTo(target, {immediate, force: true});
      else if (typeof target === 'number') window.scrollTo({top: target, behavior: immediate || reduced.matches ? 'instant' : 'smooth'});
      else target.scrollIntoView({block: 'start', behavior: immediate || reduced.matches ? 'instant' : 'smooth'});
    }
  });
  configure();
})();
