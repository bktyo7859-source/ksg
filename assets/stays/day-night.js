(() => {
  'use strict';
  const root = document.documentElement;
  const houses = ['boshuis', 'heidehuis', 'waterhuis'];
  const nightSources = Object.fromEntries(houses.map(house => [
    `/assets/stays/houses/${house}-painted-v01.webp`,
    `/assets/stays/houses/${house}-night-v02.webp`
  ]));
  nightSources['/verkennen/heidehuis/illustrations/area-map-v1/map-with-houses-lossless.svg'] = '/assets/stays/night/map-filtered-glow-v03.webp';
  nightSources['/verkennen/waterhuis/illustrations/waterhuis-03-evening.webp'] = '/assets/stays/night/lakeside-evening-night-v01.webp';
  const nightActivities = {
    "/verkennen/heidehuis/illustrations/01-heather-v5.webp": {
      "file": "01-count-the-stars.webp",
      "dayTitle": {"en": ["STEP INTO", "THE HEATHLAND"], "nl": ["STAP NAAR", "DE HEIDE"]},
      "nightTitle": {"en": ["COUNT THE", "STARS"], "nl": ["TEL DE", "STERREN"]},
      "dayAlt": {"en": "Painted pink heather, green leaves and a mossy stone", "nl": "Geschilderde roze heide, groene bladeren en een bemoste steen"},
      "nightAlt": {"en": "A cream crescent moon and stars above pink heather, a sandy path and a folded blanket", "nl": "Een roomwitte maansikkel en sterren boven roze heide, een zandpad en een opgevouwen deken"},
      "src": "/verkennen/heidehuis/illustrations/night-activities-v01/01-count-the-stars.webp"
    },
    "/verkennen/heidehuis/illustrations/02-sandy-path-v5.webp": {
      "file": "02-listen-to-the-night.webp",
      "dayTitle": {"en": ["FOLLOW THE", "SANDY PATHS"], "nl": ["VOLG DE", "ZANDPADEN"]},
      "nightTitle": {"en": ["LISTEN TO", "THE NIGHT"], "nl": ["LUISTER NAAR", "DE NACHT"]},
      "dayAlt": {"en": "A winding sandy path among pink heather and green pines", "nl": "Een slingerend zandpad tussen roze heide en groene dennen"},
      "nightAlt": {"en": "A cream and tawny owl perched on an oak branch among amber leaves and pink heather", "nl": "Een roomwitte en warmbruine uil op een eikentak tussen amberkleurige bladeren en roze heide"},
      "src": "/verkennen/heidehuis/illustrations/night-activities-v01/02-listen-to-the-night.webp"
    },
    "/verkennen/heidehuis/illustrations/03-waterside-v5.webp": {
      "file": "03-stay-a-little-longer.webp",
      "dayTitle": {"en": ["DISCOVER HIDDEN", "PLACES"], "nl": ["ONTDEK VERBORGEN", "PLEKKEN"]},
      "nightTitle": {"en": ["STAY A", "LITTLE LONGER"], "nl": ["BLIJF NOG", "EVEN"]},
      "dayAlt": {"en": "A quiet blue pond with mossy stones, heather and trees along the shore", "nl": "Een rustig blauw ven met mosstenen, heide en bomen langs de oever"},
      "nightAlt": {"en": "Two cream mugs of hot drinks beside a glowing lantern and an orange blanket on a wooden bench", "nl": "Twee roomwitte mokken met warme drank naast een brandende lantaarn en een oranje deken op een houten bank"},
      "src": "/verkennen/heidehuis/illustrations/night-activities-v01/03-stay-a-little-longer.webp"
    },
    "/verkennen/boshuis/illustrations/boshuis-01-forest-walk.webp": {
      "src": "/verkennen/boshuis/illustrations/night-activities-v01/01-look-up-through-the-pines.webp",
      "dayTitle": {"en": ["WANDER BENEATH", "THE PINES"], "nl": ["WANDEL TUSSEN", "DE DENNEN"]},
      "nightTitle": {"en": ["LOOK UP", "THROUGH THE PINES"], "nl": ["KIJK OMHOOG", "TUSSEN DE DENNEN"]},
      "dayAlt": {"en": "A painted forest path through ferns, green pines and mossy stones", "nl": "Een geschilderd bospad tussen varens, groene dennen en bemoste stenen"},
      "nightAlt": {"en": "A warm cream moon and stars framed by amber-lit pine trunks and branches above a folded blanket", "nl": "Een warme roomwitte maan en sterren tussen goudverlichte dennenstammen en takken boven een opgevouwen deken"}
    },
    "/verkennen/boshuis/illustrations/boshuis-02-birdsong.webp": {
      "src": "/verkennen/boshuis/illustrations/night-activities-v01/02-watch-for-night-visitors.webp",
      "dayTitle": {"en": ["LISTEN TO", "THE BIRDS"], "nl": ["LUISTER NAAR", "DE VOGELS"]},
      "nightTitle": {"en": ["WATCH FOR", "NIGHT VISITORS"], "nl": ["KIJK UIT NAAR", "NACHTELIJKE GASTEN"]},
      "dayAlt": {"en": "A painted robin perched on a leafy oak branch with moss and ferns", "nl": "Een geschilderd roodborstje op een eikentak met bladeren, mos en varens"},
      "nightAlt": {"en": "A tawny hedgehog exploring warm fallen oak leaves beside amber ferns and a pale woodland stone", "nl": "Een warmbruine egel tussen gevallen eikenbladeren, amberkleurige varens en een lichte bossteen"}
    },
    "/verkennen/boshuis/illustrations/boshuis-03-veranda.webp": {
      "src": "/verkennen/boshuis/illustrations/night-activities-v01/03-read-by-lantern-light.webp",
      "dayTitle": {"en": ["SLOW DOWN ON", "THE VERANDA"], "nl": ["KOM TOT RUST", "OP DE VERANDA"]},
      "nightTitle": {"en": ["READ BY", "LANTERN LIGHT"], "nl": ["LEES BIJ", "LANTAARNLICHT"]},
      "dayAlt": {"en": "A painted wooden lounge chair and a warm mug on a small veranda", "nl": "Een geschilderde houten loungestoel en een warme mok op een kleine veranda"},
      "nightAlt": {"en": "An open cream book beside a glowing brass lantern, a warm mug and a rust-orange blanket on a small wooden table", "nl": "Een opengeslagen roomwit boek naast een brandende messing lantaarn, een warme mok en een roestoranje deken op een houten tafeltje"}
    },
    "/verkennen/waterhuis/illustrations/waterhuis-01-rowing.webp": {
      "src": "/verkennen/waterhuis/illustrations/night-activities-v01/01-watch-the-moonlit-water.webp",
      "dayTitle": {"en": ["TAKE THE", "ROWING BOAT"], "nl": ["STAP IN", "DE ROEIBOOT"]},
      "nightTitle": {"en": ["WATCH THE", "MOONLIT WATER"], "nl": ["GENIET VAN", "HET MAANLICHT"]},
      "dayAlt": {"en": "A painted wooden rowing boat and oars on quiet water among reeds and lily pads", "nl": "Een geschilderde houten roeiboot met roeispanen op rustig water tussen riet en waterlelies"},
      "nightAlt": {"en": "A cream moon reflected in pale blue rippling water between golden reeds and light shoreline stones", "nl": "Een roomwitte maan weerspiegeld in lichtblauw kabbelend water tussen gouden rietstengels en lichte oeverstenen"}
    },
    "/verkennen/waterhuis/illustrations/waterhuis-02-shore.webp": {
      "src": "/verkennen/waterhuis/illustrations/night-activities-v01/02-listen-to-the-reeds.webp",
      "dayTitle": {"en": ["FOLLOW THE", "WATER’S EDGE"], "nl": ["WANDEL LANGS", "DE WATERKANT"]},
      "nightTitle": {"en": ["LISTEN TO", "THE REEDS"], "nl": ["LUISTER NAAR", "HET RIET"]},
      "dayAlt": {"en": "A painted sandy shoreline path with reeds, mossy stones and blue-green water", "nl": "Een geschilderd zandpad langs de oever met riet, bemoste stenen en blauwgroen water"},
      "nightAlt": {"en": "A warm brown frog resting on a pale stone among golden reeds, cream water lilies and gentle blue ripples", "nl": "Een warmbruine kikker op een lichte steen tussen gouden rietstengels, roomwitte waterlelies en zachte blauwe rimpelingen"}
    },
    "/verkennen/waterhuis/illustrations/waterhuis-03-evening.webp": {
      "src": "/verkennen/waterhuis/illustrations/night-activities-v01/03-linger-on-the-jetty.webp",
      "dayTitle": {"en": ["WATCH THE", "EVENING LIGHT"], "nl": ["GENIET VAN", "HET AVONDLICHT"]},
      "nightTitle": {"en": ["LINGER ON", "THE JETTY"], "nl": ["BLIJF NOG EVEN", "OP DE STEIGER"]},
      "dayAlt": {"en": "A painted golden evening sun reflected in still water beside pines and reeds", "nl": "Een geschilderde gouden avondzon weerspiegeld in stil water naast dennen en riet"},
      "nightAlt": {"en": "A small golden wooden jetty with a glowing lantern, two cream mugs and an orange blanket above pale blue water", "nl": "Een kleine goudkleurige houten steiger met een brandende lantaarn, twee roomwitte mokken en een oranje deken boven lichtblauw water"}
    }
  };
  for (const [day, activity] of Object.entries(nightActivities)) nightSources[day] = activity.src;
  const nightIntros = {"heidehuis":{"heading":{"en":"THE HEATH AFTER DARK","nl":"DE HEIDE IN DE NACHT"},"copy":{"en":"When the heath grows quiet, watch the stars above the heather, listen for an owl, or settle outside with a lantern and a warm drink.","nl":"Als de heide stil wordt, kijk je naar de sterren, luister je naar een uil of blijf je buiten zitten met een lantaarn en een warme drank."}},"boshuis": {"heading": {"en": "THE WOODS AFTER DARK", "nl": "HET BOS IN DE NACHT"}, "copy": {"en": "As the woods grow quiet, look up through the pines, watch for little night visitors, or settle on the veranda with a book and a warm light.", "nl": "Als het bos stil wordt, kijk je omhoog tussen de dennen, speur je vanaf de veranda naar nachtelijke gasten of kruip je met een boek bij het lantaarnlicht."}}, "waterhuis": {"heading": {"en": "THE LAKE AFTER DARK", "nl": "DE NACHT AAN HET WATER"}, "copy": {"en": "When the lake grows quiet, watch the moonlight on the water, listen to the reeds, or settle on the jetty with a warm drink.", "nl": "Als het meer stil wordt, geniet je van het maanlicht op het water, luister je naar het riet of blijf je met een warme drank op de steiger zitten."}}};
  const currentHouse = houses.find(house => location.pathname === `/verkennen/${house}/`);
  if (currentHouse) root.dataset.stayPage = currentHouse;
  try {
    const requested = new URLSearchParams(location.search).get('theme');
    const arrival = ['veluwe-heidehuis-arrival-v1', 'veluwe-cabin-detail-arrival-v1']
      .map(key => JSON.parse(sessionStorage.getItem(key)))
      .find(record => record?.path === location.pathname && Date.now() - record.at < 15000 && ['day', 'night'].includes(record.theme));
    root.dataset.theme = ['day', 'night'].includes(requested) ? requested :
      arrival?.theme || window.veluweIncomingTheme || (localStorage.getItem('veluwe-scene-theme') === 'night' ? 'night' : 'day');
  } catch (_) {}
  // The shared menu honours this boot value before it creates its own switch.
  if (currentHouse) window.veluweIncomingTheme = root.dataset.theme;

  // The gallery, its expanding painting and the destination share one source.
  const artwork = source => root.dataset.theme === 'night' ? nightSources[new URL(source, location.href).pathname] || source : source;
  window.veluweStayArtwork = artwork;
  function syncArtwork() {
    const hero = document.querySelector('#cabin-art');
    if (hero && currentHouse) hero.dataset.stayDay = `/assets/stays/houses/${currentHouse}-painted-v01.webp`;
    document.querySelectorAll('.area-map__art, .journey-stop__art img').forEach(image => {
      if (!image.dataset.stayDay) image.dataset.stayDay = image.getAttribute('src');
    });
    document.querySelectorAll('[data-stay-day]').forEach(image => {
      const attribute = image.tagName.toLowerCase() === 'image' ? 'href' : 'src';
      const source = artwork(image.dataset.stayDay);
      if (image.getAttribute(attribute) !== source) image.setAttribute(attribute, source);
      const activity = image.closest('.journey-stop') && nightActivities[new URL(image.dataset.stayDay, location.href).pathname];
      if (activity) {
        const night = root.dataset.theme === 'night';
        const language = root.lang === 'nl' ? 'nl' : 'en';
        image.dataset.nightActivity = currentHouse;
        image.alt = activity[night ? 'nightAlt' : 'dayAlt'][language];
        const figure = image.closest('.journey-stop');
        // This theme-aware copy owns both translations instead of the global text walker.
        figure.setAttribute('translate', 'no');
        const caption = figure.querySelector('.journey-stop__title');
        const lines = activity[night ? 'nightTitle' : 'dayTitle'][language];
        if (caption.textContent !== lines.join('')) caption.replaceChildren(
          document.createTextNode(lines[0]), document.createElement('br'), document.createTextNode(lines[1]));
      }
      if (!activity && image.dataset.stayDay.endsWith('waterhuis-03-evening.webp')) {
        const dutch = root.lang === 'nl';
        image.alt = root.dataset.theme === 'night'
          ? (dutch ? 'Een geschilderde maan weerspiegeld in stil water tussen dennen en riet' : 'A painted cream moon reflected in still water beside pines and reeds')
          : (image.getAttribute(dutch ? 'data-cabin-alt-nl' : 'data-cabin-alt-en') || 'A painted golden evening sun reflected in still water beside pines and reeds');
      }
    });
    if (nightIntros[currentHouse]) {
      const night = root.dataset.theme === 'night';
      const language = root.lang === 'nl' ? 'nl' : 'en';
      for (const [selector, key] of [['.outside-copy h2', 'heading'], ['.outside-copy>p', 'copy']]) {
        const node = document.querySelector(selector);
        if (!node) continue;
        node.setAttribute('translate', 'no');
        const text = night ? nightIntros[currentHouse][key][language] : node.getAttribute(`data-cabin-${language}`);
        if (text && node.textContent !== text) node.textContent = text;
      }
    }
    if (currentHouse) {
      const source = artwork(`/assets/stays/houses/${currentHouse}-painted-v01.webp`);
      root.style.setProperty('--stay-arrival-art', `url("${source}")`);
    }
  }
  // Prepare the visible destination artwork while the leaf canopy is closed.
  window.veluwePrepareStayTheme = async nextTheme => {
    if (!currentHouse) return;
    syncArtwork();
    const sources = new Set([...document.querySelectorAll('img[data-stay-day]')]
      .filter(image => {
        const rect = image.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < innerHeight;
      })
      .map(image => {
        const day = image.dataset.stayDay;
        return nextTheme === 'night' ? nightSources[new URL(day, location.href).pathname] || day : day;
      }));
    const decoding = [...sources].map(source => {
      const image = new Image(); image.src = source;
      return image.decode();
    });
    let deadline;
    try {
      await Promise.race([
        Promise.allSettled(decoding),
        new Promise(resolve => { deadline = setTimeout(resolve, 5000); })
      ]);
    } finally { clearTimeout(deadline); }
  };
  // The opening helper also calls this before any destination decode begins.
  window.veluweSyncStayArtwork = syncArtwork;
  syncArtwork();
  document.addEventListener('veluwe:language-change', () => queueMicrotask(syncArtwork));
  new MutationObserver(syncArtwork).observe(root, {attributes: true, attributeFilter: ['data-theme']});
  document.addEventListener('DOMContentLoaded', () => {
    syncArtwork();
    const gallery = document.querySelector('.stay-gallery');
    // Phones fetch the other theme only when the visitor switches to it.
    const phone = matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)').matches;
    if (!gallery || phone || navigator.connection?.saveData || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      houses.forEach(house => {
        const image = new Image(); image.fetchPriority = 'low';
        image.src = nightSources[`/assets/stays/houses/${house}-painted-v01.webp`];
      });
    }, {rootMargin: '700px'});
    observer.observe(gallery);
  }, {once: true});
})();
