(() => {
  'use strict';

  const gallery = document.querySelector('[data-cabin-editorial]');
  if (!gallery || gallery.dataset.editorialBound) return;
  gallery.dataset.editorialBound = 'true';

  const motion = window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || !CSS.supports('clip-path', 'inset(0 0 0 100%)')) return;

  const pending = new Map();
  for (const crop of gallery.querySelectorAll('.cabin-editorial__frame > .cabin-editorial__crop')) {
    crop.setAttribute('data-editorial-reveal', '');
    pending.set(crop, 0);
  }
  if (!pending.size) return;

  const listeners = new AbortController();
  const {signal} = listeners;
  const layout = new ResizeObserver(schedule);
  let frame = 0;

  function finish(crop) {
    pending.delete(crop);
    crop.removeAttribute('data-editorial-reveal');
    crop.style.removeProperty('--editorial-hidden');
    crop.style.removeProperty('--editorial-drift');
    crop.style.removeProperty('--editorial-scale');
  }

  function update() {
    frame = 0;
    const start = innerHeight * .88;
    const distance = innerHeight * .46;
    const positions = [...pending].map(([crop, previous]) => {
      const top = crop.getBoundingClientRect().top;
      const progress = Math.min(1, Math.max(previous, (start - top) / distance));
      return {crop, previous, progress};
    });

    for (const {crop, previous, progress} of positions) {
      if (progress >= 1) {
        finish(crop);
      } else if (progress > previous) {
        // Keep the furthest reveal when the visitor scrolls back up.
        pending.set(crop, progress);
        const remaining = 1 - progress * progress * (3 - 2 * progress);
        crop.style.setProperty('--editorial-hidden', `${remaining * 100}%`);
        crop.style.setProperty('--editorial-drift', `${remaining * 8}px`);
        crop.style.setProperty('--editorial-scale', 1 + remaining * .08);
      }
    }
    if (!pending.size) stop();
  }

  function schedule() {
    if (!frame && !signal.aborted && !document.hidden) frame = requestAnimationFrame(update);
  }

  function cancelFrame() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function stop() {
    cancelFrame();
    layout.disconnect();
    listeners.abort();
  }

  function finishAll() {
    for (const crop of pending.keys()) finish(crop);
    stop();
  }

  addEventListener('scroll', schedule, {passive: true, signal});
  addEventListener('resize', schedule, {passive: true, signal});
  addEventListener('pageshow', schedule, {signal});
  addEventListener('pagehide', cancelFrame, {signal});
  addEventListener('veluwe:page-retired', finishAll, {once: true, signal});
  document.addEventListener('visibilitychange', schedule, {signal});
  document.addEventListener('veluwe:language-change', schedule, {signal});
  motion.addEventListener('change', () => {
    if (motion.matches) finishAll();
  }, {signal});
  gallery.addEventListener('focusin', ({target}) => {
    const crop = target.closest('.cabin-editorial__frame')?.querySelector('.cabin-editorial__crop');
    if (pending.has(crop)) finish(crop);
    if (!pending.size) stop();
  }, {signal});
  layout.observe(gallery);
  update();
})();
