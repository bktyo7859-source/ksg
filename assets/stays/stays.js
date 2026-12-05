(() => {
  'use strict';
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const key = 'veluwe-stay-arrival-v2';
  const cabins = {
    boshuis: {src: '/assets/stays/houses/boshuis-painted-v01.webp', position: '23% 50%'},
    heidehuis: {src: '/assets/stays/houses/heidehuis-painted-v01.webp', position: '23% 50%'},
    waterhuis: {src: '/assets/stays/houses/waterhuis-painted-v01.webp', position: '78% 50%'}
  };
  let cover, backdrop, leaving = false;
  const root = document.documentElement;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  function clearCover() {
    cover?.remove(); backdrop?.remove(); cover = backdrop = null; leaving = false;
    root.classList.remove('is-stay-navigating');
  }
  function bounds() {
    const mobile = innerWidth <= 760;
    const margin = mobile ? 16 : 28;
    const top = mobile ? 90 : 96;
    const bottom = mobile ? 205 : 178;
    const width = innerWidth - margin * 2;
    const height = Math.max(80, innerHeight - top - bottom);
    const scale = Math.min(width / 1672, height / 941);
    return {left: (innerWidth - 1672 * scale) / 2, top: top + (height - 941 * scale) / 2, width: 1672 * scale, height: 941 * scale};
  }
  function frame(rect) {
    return Object.fromEntries(Object.entries(rect).map(([k, v]) => [k, `${v}px`]));
  }
  function makeCover(slug) {
    backdrop = document.createElement('div'); backdrop.className = 'stay-page-backdrop'; backdrop.setAttribute('aria-hidden', 'true');
    cover = document.createElement('div'); cover.className = 'stay-page-cover'; cover.setAttribute('aria-hidden', 'true');
    const img = new Image(); img.src = window.veluweStayArtwork?.(cabins[slug].src) || cabins[slug].src; img.style.objectPosition = cabins[slug].position;
    cover.append(img); document.body.append(backdrop, cover);
    return img;
  }
  async function arrive() {
    let record;
    try { record = JSON.parse(sessionStorage.getItem(key)); sessionStorage.removeItem(key); } catch (_) {}
    if (!record || !cabins[record.slug] || record.path !== location.pathname || Date.now() - record.at > 15000 || reduced.matches) return;
    const img = makeCover(record.slug);
    Object.assign(cover.style, frame(bounds()));
    const target = document.querySelector('#cabin-art');
    await Promise.race([Promise.all([img.decode().catch(() => {}), target?.decode().catch(() => {})]), wait(1800)]);
    if (!cover) return;
    const options = {duration: 380, easing: 'ease-out', fill: 'forwards'};
    await Promise.all([cover.animate([{opacity: 1}, {opacity: 0}], options).finished.catch(() => {}), backdrop.animate([{opacity: 1}, {opacity: 0}], options).finished.catch(() => {})]);
    clearCover();
  }
  arrive();
  addEventListener('pagehide', clearCover);
  addEventListener('pageshow', event => { if (event.persisted) clearCover(); });
  document.querySelector('.stay-section')?.addEventListener('click', async event => {
    const link = event.target.closest('[data-stay-link]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
    if (leaving) { event.preventDefault(); return; }
    if (reduced.matches) return;
    const slug = link.closest('[data-stay]')?.dataset.stay;
    const art = link.querySelector('[data-stay-art]');
    if (!cabins[slug] || !art) return;
    event.preventDefault(); leaving = true;
    const url = new URL(link.href);
    const rect = art.getBoundingClientRect();
    const start = {left: rect.left, top: rect.top, width: rect.width, height: rect.height};
    const img = makeCover(slug);
    Object.assign(cover.style, frame(start));
    backdrop.style.opacity = '0'; cover.style.opacity = '0';
    try {
      await Promise.race([img.decode().catch(() => {}), wait(1200)]);
      cover.style.opacity = '1';
      root.classList.add('is-stay-navigating');
      backdrop.animate([{opacity: 0}, {opacity: 1}], {duration: 480, fill: 'forwards'});
      const organic = 'polygon(1.6% 3.2%,16% 2%,32% 3.2%,53% 2.6%,75% 2.1%,98.4% 3.2%,98% 30%,98.4% 56%,98.4% 97.2%,72% 98%,50% 97%,18% 98%,1.6% 97.2%,2% 70%,1.6% 55%,2% 28%)';
      const straight = 'polygon(0% 0%,16% 0%,32% 0%,53% 0%,75% 0%,100% 0%,100% 30%,100% 56%,100% 100%,72% 100%,50% 100%,18% 100%,0% 100%,0% 70%,0% 55%,0% 28%)';
      await cover.animate([{...frame(start), clipPath: organic}, {...frame(bounds()), clipPath: straight}], {duration: 980, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'forwards'}).finished;
      await wait(160);
      try { sessionStorage.setItem(key, JSON.stringify({slug, path: url.pathname, at: Date.now()})); } catch (_) {}
      await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));
    } catch (_) { await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href))); }
    setTimeout(clearCover, 2500);
  });
})();
