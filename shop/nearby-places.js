(() => {
  'use strict';

  const PLACES = [
    {
      tag: 'Hill Station',
      name: 'Mussoorie',
      desc: 'The Queen of the Hills — a scenic mountain getaway above Dehradun with misty ridge walks, viewpoints, and cool pine air.',
      href: 'https://www.google.com/search?q=Mussoorie'
    },
    {
      tag: 'Viewpoint & Cafe',
      name: 'Kesharwala View Point & Cafe Kesharwala',
      desc: 'Located along the Theva–Maldevta Road in the Raipur/Kesharwala area of Dehradun.',
      href: 'https://www.google.com/search?kgmid=%2Fg%2F11tdnk_z79'
    },
    {
      tag: 'Natural Water Spot',
      name: "Robber's Cave (Guchhupani)",
      desc: 'Popular natural water spot in Dehradun for a day out.',
      href: 'https://www.google.com/search?kgmid=%2Fg%2F11t7_v372z'
    },
    {
      tag: 'Natural Water Spot',
      name: 'Sahastradhara',
      desc: 'Popular natural water spot in Dehradun for a day out.',
      href: 'https://www.google.com/search?kgmid=%2Fg%2F11cmr0jqvw'
    },
    {
      tag: 'Spiritual Stop',
      name: 'Tapkeshwar Mahadev Temple',
      desc: 'Well-known spiritual stop around Dehradun.',
      href: 'https://www.google.com/search?kgmid=%2Fm%2F0k5wr7h'
    },
    {
      tag: 'Heritage Stop',
      name: 'Forest Research Institute (FRI)',
      desc: 'Well-known heritage stop around Dehradun.',
      href: 'https://www.google.com/search?kgmid=%2Fg%2F11y30876h9'
    }
  ];

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'nearby-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'nearbyPlacesDrawer');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.innerHTML = '<span>Nearby Places</span><span aria-hidden="true">&nearr;</span>';

  const drawer = document.createElement('div');
  drawer.id = 'nearbyPlacesDrawer';
  drawer.className = 'nearby-drawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-labelledby', 'nearbyDrawerTitle');
  drawer.hidden = true;

  drawer.innerHTML = `
    <div class="nearby-drawer__panel">
      <header class="nearby-drawer__header">
        <div>
          <p class="nearby-drawer__eyebrow">Keshrangan Home Stays · Dehradun &amp; Mussoorie</p>
          <h2 class="nearby-drawer__title" id="nearbyDrawerTitle">Nearby Places</h2>
          <p class="nearby-drawer__subtitle">Scenic viewpoints, natural water spots, spiritual landmarks, and heritage stops around Dehradun.</p>
        </div>
        <button class="nearby-drawer__close" type="button" aria-label="Close nearby places">&times;</button>
      </header>
      <div class="nearby-grid">
        ${PLACES.map(p => `
          <article class="nearby-card">
            <div>
              <span class="nearby-card__tag">${p.tag}</span>
              <h3 class="nearby-card__name">${p.name}</h3>
              <p class="nearby-card__desc">${p.desc}</p>
            </div>
            <a class="nearby-card__link" href="${p.href}" target="_blank" rel="noopener noreferrer">View on Google &nearr;</a>
          </article>
        `).join('')}
      </div>
    </div>
  `;

  document.body.append(trigger, drawer);

  const closeBtn = drawer.querySelector('.nearby-drawer__close');

  function openDrawer() {
    drawer.hidden = false;
    requestAnimationFrame(() => drawer.classList.add('is-open'));
    trigger.setAttribute('aria-expanded', 'true');
    closeBtn.focus({ preventScroll: true });
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    setTimeout(() => {
      if (!drawer.classList.contains('is-open')) drawer.hidden = true;
    }, 280);
    trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer) closeDrawer();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
  });
})();
