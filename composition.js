(() => {
  'use strict';
  const scene = document.querySelector('.hero__scene');
  if (!scene) return;

  const applyPlacement = (element, placement) => {
    if (!element || !placement || ![placement.x, placement.y, placement.scale].every(Number.isFinite)) {
      throw new Error('Invalid saved composition.');
    }
    element.style.setProperty('--landscape-x', (placement.x / 1672 * 100) + '%');
    element.style.setProperty('--landscape-y', (placement.y / 941 * 100) + '%');
    element.style.setProperty('--landscape-scale', placement.scale);
  };
  fetch('/assets/hero-composition.json', { cache: 'no-store' })
    .then(response => {
      if (!response.ok) throw new Error('Composition could not load.');
      return response.json();
    })
    .then(({ landscape, day_landscape, night_landscape }) => {
      applyPlacement(scene, landscape);
      if (day_landscape) applyPlacement(scene.querySelector('.hero__landscape.hero__day-plane'), day_landscape);
      if (night_landscape) applyPlacement(scene.querySelector('.hero__landscape.hero__night-plane'), night_landscape);
    })
    .catch(error => console.warn(error));
})();
