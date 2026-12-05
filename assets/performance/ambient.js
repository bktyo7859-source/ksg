(() => {
  'use strict';
  const clouds = document.querySelector('.pond-clouds');
  if (!clouds) return;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  let visible = false, retired = false;
  function sync() {
    clouds.classList.toggle('is-ambient-paused', !visible || retired || document.hidden || reduced.matches);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(clouds);
  } else visible = true;
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  addEventListener('veluwe:page-retired', () => { retired = true; sync(); });
  addEventListener('pagehide', () => { retired = true; sync(); });
  addEventListener('pageshow', () => { retired = false; sync(); });
  sync();
})();
