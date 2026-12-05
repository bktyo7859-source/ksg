/* Keep every shop camera position inside the painting, including during zooms. */
(() => {
  'use strict';
  const shop = document.querySelector('.shop');
  const scene = document.querySelector('#wideScene');
  if (!shop || !scene) return;
  const body = document.body;
  function frame() {
    const width = shop.clientWidth, height = shop.clientHeight;
    const artWidth = scene.offsetWidth, artHeight = scene.offsetHeight;
    let scale = 1, shiftX = 0, shiftY = 0;
    switch (body.dataset.view) {
      case 'merch-entering': case 'merch':
        scale = 1.8;
        shiftX = (parseFloat(shop.style.getPropertyValue('--merch-shift-x')) || 0) / 100;
        shiftY = (parseFloat(shop.style.getPropertyValue('--merch-shift-y')) || 0) / 100;
        break;
      case 'berry-entering': case 'berries':
        scale = 1.65; shiftX = .42; shiftY = .01; break;
      case 'arcade':
        scale = 1.45; shiftX = -.22; shiftY = -.09; break;
      case 'close':
        scale = 1.26; break;
    }
    // Preserve the old 53% / 43% focal origin, then constrain the resulting edges.
    let x = (shiftX + (1 - scale) * .03) * artWidth;
    let y = (shiftY + (1 - scale) * -.07) * artHeight;
    scale = Math.max(scale, width / artWidth, height / artHeight);
    const limitX = Math.max(0, (artWidth * scale - width) / 2);
    const limitY = Math.max(0, (artHeight * scale - height) / 2);
    x = Math.max(-limitX, Math.min(limitX, x));
    y = Math.max(-limitY, Math.min(limitY, y));
    scene.style.setProperty('--shop-camera-x', `${x}px`);
    scene.style.setProperty('--shop-camera-y', `${y}px`);
    scene.style.setProperty('--shop-camera-scale', String(scale));
  }
  const resize = new ResizeObserver(frame);
  resize.observe(shop); resize.observe(scene);
  const views = new MutationObserver(frame);
  views.observe(body, {attributes:true, attributeFilter:['data-view']});
  addEventListener('veluwe:page-retired', () => { resize.disconnect(); views.disconnect(); }, {once:true});
  frame();
})();
