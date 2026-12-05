(() => {
  'use strict';
  const section = document.querySelector('#huisjes');
  if (!section || section.dataset.stayEntranceReady) return;
  section.dataset.stayEntranceReady = 'true';
  const heading = section.querySelector('.stay-section__heading');
  const cards = [...section.querySelectorAll('.stay-card')];
  const targets = [heading, ...cards].filter(Boolean);
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const mobile = matchMedia('(max-width:700px)');
  const timers = new Map();
  let observer;

  function reveal(target, immediate = false) {
    if (target.dataset.stayEntrance !== 'pending' && !immediate) return;
    observer?.unobserve(target);
    clearTimeout(timers.get(target));timers.delete(target);
    target.dataset.stayEntrance = immediate ? 'shown' : 'revealing';
    if (!immediate) {
      const duration = target === heading ? 600 : 750;
      const delay = Number(target.dataset.stayEntranceDelay || 0);
      timers.set(target, setTimeout(() => {
        target.dataset.stayEntrance = 'shown';timers.delete(target);
      }, duration + delay + 60));
    }
  }
  function showAll() {
    observer?.disconnect();
    targets.forEach(target => reveal(target, true));
  }
  function updateDelays() {
    cards.forEach((card, index) => {
      const delay = mobile.matches ? 0 : index * 90;
      card.dataset.stayEntranceDelay = String(delay);
      card.style.setProperty('--stay-entry-delay', `${delay}ms`);
    });
  }
  updateDelays();
  mobile.addEventListener('change', updateDelays);

  // Default HTML/CSS is visible; only enhance when observing is supported.
  if (!reduced.matches && 'IntersectionObserver' in window) {
    try {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting && (entry.intersectionRatio >= .08 || entry.boundingClientRect.top < 0)) reveal(entry.target);
        }
      }, {rootMargin:'0px 0px -32px 0px', threshold:[0,.08]});
      for (const target of targets) {
        if (target.getBoundingClientRect().bottom <= 0) {
          // A restored scroll position must not hide content already passed.
          reveal(target, true);
        } else {
          target.dataset.stayEntrance = 'pending';observer.observe(target);
        }
      }
    } catch (_) { showAll(); }
  } else showAll();

  section.addEventListener('focusin', event => {
    const target = event.target.closest('.stay-card, .stay-section__heading');
    if (target && targets.includes(target)) reveal(target, true);
  });
  reduced.addEventListener('change', () => { if (reduced.matches) showAll(); });
  addEventListener('pagehide', showAll);
  addEventListener('veluwe:page-retired', showAll);
})();
