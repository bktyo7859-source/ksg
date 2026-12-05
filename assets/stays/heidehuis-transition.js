(() => {
  'use strict';
  const root = document.documentElement;
  const destination = '/verkennen/heidehuis/';
  const source = '/assets/stays/houses/heidehuis-painted-v01.webp';
  const storageKey = 'veluwe-heidehuis-arrival-v1';
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  let leaving = false;
  let imageCover, backdrop;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  function clearArrival() {
    root.classList.remove('heidehuis-arriving', 'heidehuis-arrival-ready');
    root.style.removeProperty('--heidehuis-arrival-width');
    try {sessionStorage.removeItem(storageKey);} catch (_) {}
  }
  function clearDeparture() {
    imageCover?.remove(); backdrop?.remove();
    imageCover = backdrop = null;
    leaving = false;
    root.classList.remove('heidehuis-leaving');
  }
  async function arrive() {
    if (location.pathname !== destination) return;
    let record;
    try {record = JSON.parse(sessionStorage.getItem(storageKey)); sessionStorage.removeItem(storageKey); sessionStorage.removeItem('veluwe-stay-arrival-v2');} catch (_) {}
    if (!record || record.path !== destination || Date.now() - record.at > 15000 || reduced.matches) {clearArrival();return;}
    const hero = document.querySelector('#cabin-art');
    if (!hero || Math.abs(hero.getBoundingClientRect().width - record.width) > 1) {clearArrival();return;}
    try {
      const mask = new Image(); mask.src = './illustrations/landscape-botanical-mask-v2.webp';
      const paper = document.querySelector('.booking-note__paper');
      await Promise.race([Promise.all([hero.decode(), mask.decode(), paper?.decode(), document.fonts.ready]), wait(2200)]);
      await paint();
      await window.veluweNavigation?.reveal();
      root.classList.add('heidehuis-arrival-ready');
      await wait(300);
    } catch (_) {} finally {clearArrival();}
  }
  arrive();
  // Capture only this cabin before the legacy gallery handler sees the click.
  document.addEventListener('click', async event => {
    const link = event.target.closest?.('a[data-stay-link]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.pathname !== destination) return;
    event.preventDefault();
    if (leaving) return;
    if (reduced.matches) {await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));return;}
    const art = link.querySelector('[data-stay-art]');
    const painting = art?.querySelector('image');
    if (!art || !painting) {await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));return;}
    leaving = true;
    try {
      const opening = window.veluweCabinOpening.create(window.veluweStayArtwork?.(source) || source, 'heidehuis-transition-image');
      imageCover = opening.element;
      await Promise.race([opening.ready, wait(4000).then(() => { throw new Error('Cabin opening timed out.'); })]);
      // Read both after decoding: this includes the current SVG hover scale and exact crop.
      const crop = art.getBoundingClientRect();
      const image = painting.getBoundingClientRect();
      const width = root.clientWidth;
      const height = width * 941 / 1672;
      const startScale = image.width / width;
      const transform = `translate3d(${image.left}px,${image.top}px,0) scale(${startScale})`;
      const inset = [(crop.top-image.top)/image.height*100,(image.right-crop.right)/image.width*100,(image.bottom-crop.bottom)/image.height*100,(crop.left-image.left)/image.width*100].map(value => Math.max(0,value));
      const clip = `inset(${inset.map(value=>value+'%').join(' ')} round .6%)`;
      Object.assign(imageCover.style,{width:`${width}px`,height:`${height}px`,transform,clipPath:clip});
      backdrop = document.createElement('div'); backdrop.className = 'heidehuis-transition-backdrop'; backdrop.setAttribute('aria-hidden', 'true'); backdrop.style.opacity = '0';
      document.body.append(backdrop, imageCover);
      root.classList.add('heidehuis-leaving');
      await paint();
      backdrop.animate([{opacity:0},{opacity:1}],{duration:360,fill:'forwards',easing:'ease-out'});
      await opening.expand([{transform,clipPath:clip},{transform:'translate3d(0,0,0) scale(1)',clipPath:'inset(0% 0% 0% 0% round 0%)'}],{duration:900,easing:'cubic-bezier(.22,.61,.36,1)',fill:'forwards'});
      try {sessionStorage.setItem(storageKey,JSON.stringify({path:destination,width,theme:root.dataset.theme,at:Date.now()}));} catch (_) {}
      await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));
    } catch (_) {clearDeparture();await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));}
  }, true);
  // Keep the current scroll position and scrollbar geometry unchanged while covered.
  const preventScroll = event => {if (leaving) event.preventDefault();};
  addEventListener('wheel', preventScroll, {passive:false,capture:true});
  addEventListener('touchmove', preventScroll, {passive:false,capture:true});
  addEventListener('keydown', event => {if(leaving && [' ','PageUp','PageDown','Home','End','ArrowUp','ArrowDown','Tab','Enter'].includes(event.key))event.preventDefault();},true);
  // Do not tear down the last painted frame on pagehide: it must survive until navigation commits.
  addEventListener('pageshow', event => {if(event.persisted){clearDeparture();clearArrival();}});
})();
