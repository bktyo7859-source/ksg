(() => {
  'use strict';
  const root = document.documentElement;
  const section = document.querySelector('[data-cabin-editorial]');
  if (!section || section.dataset.nightShowcaseBound) return;
  section.dataset.nightShowcaseBound = 'true';

  const houses = {
    boshuis: {folder: 'woodland-story', en: 'the woodland cabin', nl: 'het Boshuis'},
    heidehuis: {folder: 'heathland-story-v1', en: 'the heathland cottage', nl: 'het Heidehuis'},
    waterhuis: {folder: 'lakeside-story-v1', en: 'the lakeside cabin', nl: 'het Waterhuis'}
  };
  const house = root.dataset.stayPage || document.body.dataset.cabin;
  if (!houses[house]) return;
  const scenes = ['01-arrive', '02-doorway', '03-living', '04-kitchen',
    '05-bedroom', '06-bathroom', '07-veranda', '08-dusk'];
  const sourceSet = (source, image) => [640, 960, 1280]
    .map(width => `${source.replace(/\.webp$/, `-${width}.webp`)} ${width}w`)
    .concat(`${source} 1672w`).join(', ');
  const entries = scenes.map(scene => ({
    day: `/assets/stays/${houses[house].folder}/${scene}.webp`,
    night: `/assets/stays/night/showcase-v01/${house}/${scene}.webp`,
    scene
  }));
  const images = [...section.querySelectorAll('.cabin-editorial__image'),
    ...document.querySelectorAll('.stay-dates__art img')].flatMap(image => {
      const path = new URL(image.getAttribute('src'), location.href).pathname;
      const entry = entries.find(item => item.day === path || item.night === path);
      if (!entry || image.hasAttribute('data-fireplace-owned')) return [];
      image.dataset.showcaseDay = entry.day;
      image.dataset.showcaseNight = entry.night;
      return [{image, ...entry, dayAlt: image.alt}];
    });
  const nightAlt = {
    en: [
      'A painted night view of HOUSE with warmly glowing windows and softly moonlit surroundings.',
      'The open doorway of HOUSE at night, with warm lamps and firelight inside.',
      'The living room of HOUSE at night, softly lit by lamps and the wood stove.',
      'The kitchen and dining space of HOUSE under warm lamplight, with night outside the windows.',
      'The bedroom of HOUSE at night, with warm bedside lamps and a dark view outside.',
      'The bathroom of HOUSE at night, with soft warm lighting and darkness beyond the window.',
      'The veranda of HOUSE at night, with warm light spilling outside and quiet moonlit surroundings.',
      'HOUSE glowing warmly after dark, surrounded by a quiet moonlit landscape.'
    ],
    nl: [
      'Een geschilderd nachtzicht op HOUSE met warm verlichte ramen en zacht maanlicht rondom.',
      'De open deur van HOUSE in de nacht, met warm lamplicht en haardvuur binnen.',
      'De woonkamer van HOUSE in de nacht, zacht verlicht door lampen en de houtkachel.',
      'De keuken en eethoek van HOUSE bij warm lamplicht, met de nacht buiten de ramen.',
      'De slaapkamer van HOUSE in de nacht, met warme bedlampjes en een donker uitzicht.',
      'De badkamer van HOUSE in de nacht, met zachte warme verlichting en duisternis buiten het raam.',
      'De veranda van HOUSE in de nacht, met warm licht vanuit het huisje en rustig maanlicht rondom.',
      'HOUSE met warm verlichte ramen in een rustig landschap onder het maanlicht.'
    ]
  };
  const dayAltNL = [
    'Een geschilderd buitenaanzicht van HOUSE in het omringende landschap.',
    'De open deur van HOUSE met uitzicht op de gezellige woonkamer en keuken.',
    'De woonkamer van HOUSE met een bank, houtkachel en natuurlijk daglicht.',
    'De keuken en eethoek van HOUSE met een houten tafel en natuurlijk daglicht.',
    'De slaapkamer van HOUSE met zacht beddengoed en daglicht door het raam.',
    'De badkamer van HOUSE met douche, wastafel en natuurlijk daglicht.',
    'De veranda van HOUSE met houten stoelen en uitzicht op het landschap.',
    'HOUSE met warm verlichte ramen in het avondlicht.'
  ];

  function sizeImages() {
    for (const {image} of images) {
      const rect = image.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const ratio = Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
      // Portrait frames crop a wide painting: budget for its full covered width,
      // including the existing parallax scale, rather than just the frame width.
      const width = Math.ceil(Math.max(rect.width, rect.height * ratio));
      const sizes = `${width}px`;
      if (image.sizes !== sizes) image.sizes = sizes;
    }
  }
  function sync() {
    const night = root.dataset.theme === 'night';
    const language = root.lang === 'nl' ? 'nl' : 'en';
    sizeImages();
    for (const entry of images) {
      const {image, day, night: nightSource, scene, dayAlt} = entry;
      const source = night ? nightSource : day;
      const candidates = sourceSet(source, image);
      if (image.srcset !== candidates) image.srcset = candidates;
      if (image.getAttribute('src') !== source) image.setAttribute('src', source);
      image.dataset.showcaseTheme = night ? 'night' : 'day';
      // The date panel image is decorative; keep its empty accessible name.
      if (image.getAttribute('aria-hidden') === 'true') continue;
      const index = scenes.indexOf(scene);
      const description = night ? nightAlt[language][index] : language === 'nl' ? dayAltNL[index] : dayAlt;
      image.alt = description.replace('HOUSE', houses[house][language]);
    }
  }
  function onLanguageChange() { queueMicrotask(sync); }

  // Decode only paintings visible at the theme swap, while the shared leaf canopy
  // covers the page. Offscreen paintings retain native lazy loading.
  const prepareStayTheme = window.veluwePrepareStayTheme;
  window.veluwePrepareStayTheme = async nextTheme => {
    const visible = images.filter(({image}) => {
      const rect = image.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
    });
    const sources = new Map(visible.map(entry => [
      nextTheme === 'night' ? entry.night : entry.day, entry.image
    ]));
    let deadline;
    const decode = [...sources].map(([source, target]) => {
      const image = new Image();
      image.sizes = target.sizes;
      image.srcset = sourceSet(source, target);
      image.src = source;
      return image.decode();
    });
    try {
      await Promise.all([
        prepareStayTheme?.(nextTheme),
        Promise.race([
          Promise.allSettled(decode),
          new Promise(resolve => { deadline = setTimeout(resolve, 5000); })
        ])
      ]);
    } finally { clearTimeout(deadline); }
  };

  const observer = new MutationObserver(sync);
  const sizesObserver = new ResizeObserver(sizeImages);
  images.forEach(({image}) => sizesObserver.observe(image));
  observer.observe(root, {attributes: true, attributeFilter: ['data-theme', 'lang']});
  document.addEventListener('veluwe:language-change', onLanguageChange);
  addEventListener('veluwe:page-retired', () => {
    observer.disconnect();
    sizesObserver.disconnect();
    document.removeEventListener('veluwe:language-change', onLanguageChange);
  }, {once: true});
  sync();
})();
