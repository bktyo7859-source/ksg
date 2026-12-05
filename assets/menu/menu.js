(() => {
  'use strict';
  if (document.querySelector('#woodland-menu')) return;
  const root = document.documentElement;
  const designParams = new URLSearchParams(location.search);
  const selectedDesign = designParams.get('menu-design');
  if (['1', '2', '3'].includes(selectedDesign)) root.dataset.menuDesign = selectedDesign;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const links = [
    ['Home', '/?intro=0'],
    ['Onze huisjes', '/?intro=0#huisjes'],
    ['De boswinkel', '/shop/']
  ];
  const toggle = document.createElement('button');
  toggle.className = 'woodland-toggle';
  toggle.type = 'button';
  toggle.setAttribute('aria-label', 'Menu openen');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'woodland-menu');
  toggle.setAttribute('aria-haspopup', 'dialog');
  toggle.innerHTML = '<span class="woodland-burger" aria-hidden="true"><i></i><i></i></span><span data-menu-label>Menu</span>';
  const dialog = document.createElement('dialog');
  dialog.id = 'woodland-menu';
  dialog.className = 'woodland-menu';
  dialog.setAttribute('aria-label', 'Hoofdnavigatie');
  dialog.innerHTML = `<div class="woodland-menu__inner">
    <img class="woodland-menu__art" loading="lazy" src="/assets/menu/daytime-menu.webp" alt="" width="1672" height="941" decoding="async" fetchpriority="low" draggable="false">
    <nav class="woodland-menu__nav" aria-label="Pagina’s"></nav>
  </div>`;
  const nav = dialog.querySelector('nav');
  links.forEach(([title, href], index) => {
    const link = document.createElement('a');
    link.href = href;
    if (root.dataset.menuDesign) { const url = new URL(link.href); url.searchParams.set('menu-design', root.dataset.menuDesign); link.href = url.href; }
    link.style.setProperty('--menu-order', index);
    const text = document.createElement('span');
    text.textContent = title;
    const arrow = document.createElement('i');
    arrow.className = 'woodland-menu__arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';
    link.append(text, arrow);
    nav.append(link);
  });
  const dock = document.createElement('div');
  dock.className = 'woodland-controls';
  dock.setAttribute('role', 'group');
  dock.setAttribute('aria-label', 'Weergave, geluid en menu');
  let themeSwitch = document.querySelector('.theme-switch');
  const hasHero = Boolean(document.querySelector('.hero__foreground'));
  if (!themeSwitch) {
    themeSwitch = document.createElement('div');
    themeSwitch.className = 'theme-switch';
    themeSwitch.setAttribute('role', 'group');
    themeSwitch.setAttribute('aria-label', 'Dag- of nachtweergave');
    themeSwitch.innerHTML = '<button type="button" data-scene-theme="day" aria-pressed="true">Dag</button><button type="button" data-scene-theme="night" aria-pressed="false">Nacht</button>';
    try { root.dataset.theme = window.veluweIncomingTheme || (localStorage.getItem('veluwe-scene-theme') === 'night' ? 'night' : 'day'); } catch (_) { root.dataset.theme = 'day'; }
    themeSwitch.addEventListener('click', async event => {
      const button = event.target.closest('[data-scene-theme]');
      if (!button || button.dataset.sceneTheme === root.dataset.theme) return;
      const nextTheme = button.dataset.sceneTheme;
      if (root.dataset.stayPage && window.veluweTransition?.busy) return;
      const apply = () => {
        root.dataset.theme = nextTheme;
        try { localStorage.setItem('veluwe-scene-theme', nextTheme); } catch (_) {}
        if (root.dataset.stayPage) {
          window.veluweIncomingTheme = nextTheme;
          window.veluweSyncStayArtwork?.();
          const url = new URL(location.href);
          if (url.searchParams.has('theme')) {
            url.searchParams.set('theme', nextTheme);
            history.replaceState(null, '', url);
          }
        }
        syncTheme();
      };
      if (/^\/shop\/?$/.test(location.pathname) && window.veluweJourney?.run) {
        await window.veluweJourney.run(apply);
      } else if (root.dataset.stayPage && window.veluweTransition?.run) {
        await window.veluweTransition.run(async current => {
          await window.veluwePrepareStayTheme?.(nextTheme);
          if (current()) apply();
        }, {kind:'theme'});
      } else apply();
    });
  }
  themeSwitch.querySelectorAll('button').forEach(button => {
    const icon = document.createElement('i');
    icon.className = 'woodland-theme-icon woodland-theme-icon--' + button.dataset.sceneTheme;
    icon.setAttribute('aria-hidden', 'true');
    button.prepend(icon);
    button.title = button.dataset.sceneTheme === 'day' ? 'Dagweergave' : 'Nachtweergave';
  });
  function syncTheme() {
    themeSwitch.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sceneTheme === root.dataset.theme)));
  }
  if (!hasHero) syncTheme();
  const themeToggle = document.createElement('button');
  themeToggle.type = 'button'; themeToggle.className = 'woodland-theme-toggle';
  themeToggle.innerHTML = '<i class="woodland-theme-icon" aria-hidden="true"></i><span data-theme-label></span>';
  function syncThemeToggle() {
    const night = root.dataset.theme === 'night';
    const english = root.lang.startsWith('en');
    themeToggle.querySelector('i').className = 'woodland-theme-icon woodland-theme-icon--' + (night ? 'night' : 'day');
    themeToggle.querySelector('[data-theme-label]').textContent = english ? (night ? 'Night' : 'Day') : (night ? 'Nacht' : 'Dag');
    themeToggle.setAttribute('aria-label', english ? (night ? 'Switch to day' : 'Switch to night') : (night ? 'Dagweergave inschakelen' : 'Nachtweergave inschakelen'));
    themeToggle.title = english ? (night ? 'Switch to day' : 'Switch to night') : (night ? 'Wissel naar dag' : 'Wissel naar nacht');
    const next = themeSwitch.querySelector('[data-scene-theme="' + (night ? 'day' : 'night') + '"]');
    themeToggle.disabled = Boolean(next?.disabled);
  }
  themeToggle.addEventListener('click', () => themeSwitch.querySelector('[data-scene-theme="' + (root.dataset.theme === 'night' ? 'day' : 'night') + '"]')?.click());
  new MutationObserver(syncThemeToggle).observe(root, {attributes: true, attributeFilter: ['data-theme', 'lang']});
  new MutationObserver(syncThemeToggle).observe(themeSwitch, {attributes: true, subtree: true, attributeFilter: ['disabled']});
  syncThemeToggle();
  const soundGroup = document.createElement('div');
  soundGroup.className = 'woodland-sound';
  let sound = document.querySelector('.sound-toggle');
  const needsAudio = !sound;
  if (!sound) {
    sound = document.createElement('button');
    sound.type = 'button'; sound.className = 'sound-toggle';
    sound.setAttribute('aria-pressed', 'false');
    sound.setAttribute('aria-label', 'Geluid inschakelen');
  }
  sound.innerHTML = '<span class="woodland-sound-bars" aria-hidden="true"><i></i><i></i><i></i></span><span data-sound-label>Geluid uit</span>';
  const volumeButton = document.createElement('button');
  volumeButton.type = 'button'; volumeButton.className = 'woodland-volume-toggle';
  volumeButton.setAttribute('aria-label', 'Volume aanpassen');
  volumeButton.setAttribute('aria-expanded', 'false');
  volumeButton.setAttribute('aria-controls', 'woodland-volume');
  volumeButton.title = 'Volume aanpassen';
  volumeButton.innerHTML = '<svg class="woodland-volume-speaker" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4Z"/><path class="woodland-volume-speaker__wave" d="M15 8a6 6 0 0 1 0 8"/><path class="woodland-volume-speaker__wave" d="M18 5a10 10 0 0 1 0 14"/></svg>';
  if (!root.dataset.menuDesign && !designParams.has('menu-behavior')) {
    sound.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="sound-toggle__speaker" d="M11 5 6 9H3v6h3l5 4Z"/><path class="sound-toggle__waves" d="M15 8a6 6 0 0 1 0 8"/><path class="sound-toggle__waves sound-toggle__waves--outer" d="M18 5a10 10 0 0 1 0 14"/><path class="sound-toggle__mute" d="m16 9 6 6m0-6-6 6"/></svg><span data-sound-label>Geluid uit</span>';
    volumeButton.innerHTML = '<svg class="woodland-volume-speaker woodland-volume-sliders" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 7h18M3 17h18"/><circle class="woodland-volume-knob woodland-volume-knob--upper" cx="9.5" cy="7" r="2.5" fill="#f3e6c8"/><circle class="woodland-volume-knob woodland-volume-knob--lower" cx="14.5" cy="17" r="2.5" fill="#f3e6c8"/></svg>';
  }
  const volumePanel = document.createElement('div');
  volumePanel.className = 'woodland-volume'; volumePanel.id = 'woodland-volume'; volumePanel.hidden = true;
  volumePanel.innerHTML = '<label for="woodland-volume-range">Volume <output for="woodland-volume-range"></output></label><div class="woodland-volume__adjust"><button type="button" class="woodland-volume-step" data-volume-step="-10" aria-label="Zachter">−</button><input id="woodland-volume-range" aria-label="Volume" type="range" min="0" max="100" step="1"><button type="button" class="woodland-volume-step" data-volume-step="10" aria-label="Harder">+</button></div><div class="woodland-volume__ends"><span>Zacht</span><span>Harder</span></div>';
  if (window.veluweMotion) {
    const motionSetting = document.createElement('div');
    motionSetting.className = 'woodland-motion-setting';
    motionSetting.setAttribute('translate', 'no');
    motionSetting.innerHTML = '<button class="woodland-motion-toggle" type="button" aria-pressed="false" aria-describedby="woodland-motion-help"></button><p class="woodland-motion-help" id="woodland-motion-help"></p>';
    const motionButton = motionSetting.querySelector('button');
    function motionLabels() {
      const nl = root.lang.startsWith('nl'), motion = window.veluweMotion;
      const paused = motion.query.matches;
      motionButton.setAttribute('aria-pressed', String(paused));
      motionButton.disabled = motion.systemReduced;
      motionButton.textContent = motion.systemReduced ? (nl ? 'Minder beweging actief' : 'Reduced motion is on')
        : paused ? (nl ? 'Animaties hervatten' : 'Resume animations') : (nl ? 'Animaties pauzeren' : 'Pause animations');
      motionSetting.querySelector('p').textContent = motion.systemReduced
        ? (nl ? 'Volgt de bewegingsvoorkeur van je apparaat.' : 'Following your device’s motion preference.')
        : (nl ? 'Bewegende schilderijen en decoratie. Spelbesturing blijft werken.' : 'Moving paintings and decoration. Game controls stay available.');
      volumeButton.setAttribute('aria-label', nl ? 'Geluid en beweging instellen' : 'Sound and motion settings');
      volumeButton.title = volumeButton.getAttribute('aria-label');
    }
    motionButton.addEventListener('click', () => window.veluweMotion.setPaused(!window.veluweMotion.paused));
    addEventListener('veluwe:motion-change', motionLabels);
    document.addEventListener('veluwe:language-change', motionLabels);
    volumePanel.append(motionSetting); motionLabels();
  }
  const range = volumePanel.querySelector('input');
  let volume = .65;
  try { const saved = localStorage.getItem('veluwe-master-volume'); if (saved !== null && Number.isFinite(Number(saved))) volume = Math.max(0, Math.min(1, Number(saved))); } catch (_) {}
  range.value = Math.round(volume * 100);
  function renderVolume() {
    volumePanel.querySelector('output').textContent = range.value + '%';
    range.style.setProperty('--volume', range.value + '%');
    range.setAttribute('aria-valuetext', range.value + ' procent');
  }
  renderVolume();
  range.addEventListener('input', () => {
    renderVolume();
    const value = Number(range.value) / 100;
    try { localStorage.setItem('veluwe-master-volume', String(value)); } catch (_) {}
    document.dispatchEvent(new CustomEvent('veluwe:volume-change', {detail: {volume: value}}));
  });
  volumePanel.addEventListener('click', event => {
    const step = event.target.closest('[data-volume-step]');
    if (!step) return;
    range.value = Math.max(0, Math.min(100, Number(range.value) + Number(step.dataset.volumeStep)));
    range.dispatchEvent(new Event('input', {bubbles:true}));
  });
  function setVolumeOpen(open, focus = false) {
    volumePanel.hidden = !open;
    volumeButton.setAttribute('aria-expanded', String(open));
    if (focus) (open ? range : volumeButton).focus({preventScroll: true});
  }
  volumeButton.addEventListener('click', () => setVolumeOpen(volumePanel.hidden));
  dock.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !volumePanel.hidden) { event.preventDefault(); event.stopPropagation(); setVolumeOpen(false, true); }
  });
  document.addEventListener('pointerdown', event => { if (!soundGroup.contains(event.target)) setVolumeOpen(false); });
  const credits = document.querySelector('[data-music-credits]');
  if (credits) volumePanel.append(credits);
  // Keep language beside the sound controls, using the existing translator.
  if (window.veluweI18n || document.querySelector('script[src^="/assets/i18n/language.js"]')) {
    const languageButton=document.createElement('button');
    languageButton.type='button';languageButton.className='woodland-language-toggle';
    languageButton.setAttribute('data-language-switch','');
    function syncLanguageButton(){
      const dutch=root.lang.startsWith('nl');
      languageButton.textContent=dutch?'NL':'EN';
      const label=dutch?'Wissel naar Engels':'Switch to Dutch';
      languageButton.setAttribute('aria-label',label);languageButton.title=label;
    }
    languageButton.addEventListener('click',()=>window.veluweI18n?.setLanguage(root.lang.startsWith('nl')?'en':'nl'));
    new MutationObserver(syncLanguageButton).observe(root,{attributes:true,attributeFilter:['lang']});
    syncLanguageButton();soundGroup.append(languageButton);
  }
  soundGroup.append(sound, volumeButton, volumePanel);
  dock.append(themeToggle, themeSwitch, soundGroup, toggle);
  // Other pages use the same scene audio and saved volume as the homepage.
  if (needsAudio) {
    const audioSettings = document.createElement('div');
    audioSettings.hidden = true;
    audioSettings.innerHTML = '<span id="sound-status" role="status" aria-live="polite"></span><div id="scene-ambience" data-day-src="/assets/audio/day-bees-v3.wav" data-night-src="/assets/audio/night-sleeping-fox.wav"></div><div id="scene-music" data-day-src="/assets/audio/music/almost-new.mp3" data-night-src="/assets/audio/music/midvinter.mp3" data-day-volume="0.035" data-night-volume="0.02875"></div>';
    const isShop = document.body.classList.contains('woodland-shop');
    if (isShop) {
      audioSettings.querySelector('#scene-ambience').dataset.disabled = 'true';
      const shopMusic = audioSettings.querySelector('#scene-music');
      Object.assign(shopMusic.dataset, {daySrc:'/assets/audio/music/furniture-shop.mp3',dayVolume:'0.024',dayTitle:'Furniture Shop',nightTitle:'Midvinter'});
    }
    const audioStatus = audioSettings.querySelector('#sound-status');
    audioStatus.className = 'sr-only';
    audioStatus.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    document.body.append(audioStatus, audioSettings);
    const attribution = document.createElement('div');
    attribution.className = 'woodland-volume__credits';
    attribution.innerHTML = 'Muziek: <a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1800008" target="_blank" rel="noopener">Almost New · Kevin MacLeod</a> / <a href="https://www.scottbuckley.com.au/library/midvinter/" target="_blank" rel="noopener">Midvinter · Scott Buckley</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>';
    if (isShop) attribution.innerHTML = 'Shop: <a href="https://opengameart.org/content/furniture-shop" target="_blank" rel="noopener">Furniture Shop · SkyleTheFrench</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a><br>Night: <a href="https://www.scottbuckley.com.au/library/midvinter/" target="_blank" rel="noopener">Midvinter · Scott Buckley</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>';
    volumePanel.append(attribution);
    const loadScript = src => new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = src; script.onload = resolve; script.onerror = reject; document.head.append(script); });
    loadScript('/assets/audio/loop-player.js?v=20261029-launch-1').then(() => loadScript('/assets/audio/sound.js?v=20261029-launch-1')).catch(() => { sound.disabled = true; sound.title = 'Geluid kon niet laden'; });
  }
  // Cabin information remains available in its view controls, outside the header.
  const about = document.querySelector('#about-cabin');
  if (about) document.querySelector('.view-dock')?.append(about);
  document.body.append(dock, dialog);
  if (['/','/shop/','/verkennen/boshuis/','/verkennen/heidehuis/','/verkennen/waterhuis/','/water/'].includes(location.pathname)) {
    const missionStyle=document.createElement('link');missionStyle.rel='stylesheet';missionStyle.href='/assets/missions/missions.css?v=20261102-quest-4';document.head.append(missionStyle);
    const missionScript=document.createElement('script');missionScript.src='/assets/missions/missions.js?v=menu-2';document.head.append(missionScript);
  }
  document.body.classList.add('has-woodland-menu');
  // Keep the fixed toolbar from covering the phone's reading column.
  const phoneToolbar=matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
  let toolbarY=scrollY,toolbarTravel=0,toolbarFrame=0;
  function syncPhoneToolbar(){
    toolbarFrame=0;
    const delta=scrollY-toolbarY;toolbarY=scrollY;
    toolbarTravel=Math.sign(delta)===Math.sign(toolbarTravel)?toolbarTravel+delta:delta;
    if(!phoneToolbar.matches||scrollY<140||dialog.open||!volumePanel.hidden||dock.querySelector(':focus-visible')){
      root.classList.toggle('woodland-mobile-resting',false);toolbarTravel=0;return;
    }
    if(toolbarTravel>18)root.classList.toggle('woodland-mobile-resting',true);
    if(toolbarTravel < -12)root.classList.toggle('woodland-mobile-resting',false);
  }
  function wakePhoneToolbar(){if(!toolbarFrame)toolbarFrame=requestAnimationFrame(syncPhoneToolbar);}
  function onPhoneScroll(){
    if(phoneToolbar.matches)wakePhoneToolbar();
    else toolbarY=scrollY;
  }
  addEventListener('scroll',onPhoneScroll,{passive:true});
  phoneToolbar.addEventListener('change',wakePhoneToolbar);
  dock.addEventListener('focusin',()=>root.classList.remove('woodland-mobile-resting'));
  document.addEventListener('veluwe:menu-open',()=>root.classList.remove('woodland-mobile-resting'));
  addEventListener('veluwe:page-retired',()=>{
    removeEventListener('scroll',onPhoneScroll);phoneToolbar.removeEventListener('change',wakePhoneToolbar);
    if(toolbarFrame)cancelAnimationFrame(toolbarFrame);
  },{once:true});
  let picker = null;
  if (root.dataset.menuDesign && !designParams.has('menu-capture')) {
    picker = document.createElement('div'); picker.className = 'woodland-design-picker';
    picker.setAttribute('role', 'group'); picker.setAttribute('aria-label', 'Menuontwerp vergelijken');
    picker.innerHTML = '<button type="button" data-design-choice="1">01 · Licht</button><button type="button" data-design-choice="2">02 · Letters</button><button type="button" data-design-choice="3">03 · Rand</button><a href="/menu-options/">Overzicht ↗</a>';
    function syncDesignPicker() { picker.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.designChoice === root.dataset.menuDesign))); }
    picker.addEventListener('click', event => {
      const button = event.target.closest('[data-design-choice]'); if (!button) return;
      root.dataset.menuDesign = button.dataset.designChoice;
      const url = new URL(location.href); url.searchParams.set('menu-design', root.dataset.menuDesign); history.replaceState(null, '', url);
      nav.querySelectorAll('a').forEach(link => { const url = new URL(link.href); url.searchParams.set('menu-design', root.dataset.menuDesign); link.href = url.href; });
      setVolumeOpen(false); syncDesignPicker();
    });
    syncDesignPicker(); document.body.append(picker);
  }
  let behaviorPicker = null;
  const requestedBehavior = designParams.get('menu-behavior');
  if (['1', '2', '3'].includes(requestedBehavior)) {
    // Preview the existing toolbar, independently of the earlier visual studies.
    delete root.dataset.menuDesign;
    root.dataset.menuBehavior = requestedBehavior;
    themeSwitch.querySelectorAll('button').forEach(button => {
      [...button.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()).forEach(node => {
        const label = document.createElement('span'); label.className = 'woodland-control-label';
        label.textContent = node.textContent; node.replaceWith(label);
      });
    });
    let arrivalTimer = null, engagementTimer = null, scrollFrame = 0;
    let arrivalUntil = 0, manualQuiet = false;
    function updateBehavior() {
      const arrived = performance.now() >= arrivalUntil;
      const canScroll = document.documentElement.scrollHeight > innerHeight + 90;
      const quiet = manualQuiet || (arrived && (root.dataset.menuBehavior !== '2' || scrollY > 90 || !canScroll));
      dock.classList.toggle('is-resting', quiet);
      if (behaviorPicker) {
        behaviorPicker.querySelectorAll('[data-behavior-choice]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.behaviorChoice === root.dataset.menuBehavior)));
        behaviorPicker.querySelector('[data-behavior-status]').textContent = quiet ? 'Quiet state · hover to reveal' : 'Full toolbar · easy to notice';
      }
    }
    function replayArrival() {
      clearTimeout(arrivalTimer); manualQuiet = false;
      dock.classList.remove('is-engaged');
      arrivalUntil = performance.now() + 4000;
      updateBehavior(); arrivalTimer = setTimeout(updateBehavior, 4000);
    }
    dock.addEventListener('pointerdown', () => {
      dock.classList.add('is-engaged'); clearTimeout(engagementTimer);
      engagementTimer = setTimeout(() => dock.classList.remove('is-engaged'), 3500);
    });
    addEventListener('scroll', () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; updateBehavior(); });
    }, {passive:true});
    if (!designParams.has('menu-capture')) {
      behaviorPicker = document.createElement('div'); behaviorPicker.className = 'woodland-behavior-picker';
      behaviorPicker.setAttribute('aria-label', 'Compare toolbar behaviour');
      behaviorPicker.innerHTML = '<div class="woodland-behavior-picker__choices"><button type="button" data-behavior-choice="1">01 · Settle</button><button type="button" data-behavior-choice="2">02 · Compact</button><button type="button" data-behavior-choice="3">03 · Menu first</button><a href="/menu-behaviors/">Overview ↗</a></div><div class="woodland-behavior-picker__actions"><span data-behavior-status role="status"></span><button type="button" data-behavior-replay>Replay arrival</button><button type="button" data-behavior-quiet>Preview quiet state</button></div>';
      behaviorPicker.addEventListener('click', event => {
        const choice = event.target.closest('[data-behavior-choice]');
        if (choice) {
          root.dataset.menuBehavior = choice.dataset.behaviorChoice;
          const url = new URL(location.href); url.searchParams.set('menu-behavior', root.dataset.menuBehavior); history.replaceState(null, '', url);
          nav.querySelectorAll('a').forEach(link => { const url = new URL(link.href); url.searchParams.delete('menu-design'); url.searchParams.set('menu-behavior', root.dataset.menuBehavior); link.href = url.href; });
          setVolumeOpen(false); replayArrival();
        }
        if (event.target.closest('[data-behavior-replay]')) replayArrival();
        if (event.target.closest('[data-behavior-quiet]')) { manualQuiet = true; arrivalUntil = 0; dock.classList.remove('is-engaged'); clearTimeout(arrivalTimer); updateBehavior(); }
      });
      document.body.append(behaviorPicker);
    }
    nav.querySelectorAll('a').forEach(link => { const url = new URL(link.href); url.searchParams.delete('menu-design'); url.searchParams.set('menu-behavior', root.dataset.menuBehavior); link.href = url.href; });
    replayArrival();
    addEventListener('veluwe:intro-complete', replayArrival);
    addEventListener('pageshow', event => { if(event.persisted) replayArrival(); });
  }

  let menuReady = Promise.resolve();
  let opening = false;
  let openingPaint = null;
  let closing = null;
  let paintedHandoff = false;
  let previousFocus = null;
  let cursor = null;
  let cursorParent = null;
  function syncCurrent() {
    nav.querySelectorAll('a').forEach(link => {
      const url = new URL(link.href);
      const current = url.pathname === location.pathname && url.hash === location.hash;
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }
  function release() {
    paintedHandoff=false;
    root.classList.remove('woodland-menu-open');
    dialog.classList.remove('is-painted-closing');dialog.style.removeProperty('visibility');
    resetFlourish(toggle);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Menu openen');
    toggle.querySelector('[data-menu-label]').textContent = 'Menu';
    if (dock.parentElement !== document.body) document.body.append(dock);
    if (picker) document.body.append(picker);
    if (behaviorPicker) document.body.append(behaviorPicker);
    if (cursor && cursorParent?.isConnected) cursorParent.append(cursor);
    cursor = cursorParent = null;
  }
  async function openMenu() {
    if (dialog.open || opening || closing || root.classList.contains('is-intro-loading') || window.veluweTransition?.busy || window.veluweJourney?.busy) return;
    opening = true;
    toggle.setAttribute('aria-busy','true');
    try {
      await menuReady;
      await window.veluweSignpost?.prepare();
      if (root.classList.contains('is-intro-loading') || window.veluweTransition?.busy || window.veluweJourney?.busy) return;
      const origin = toggle.getBoundingClientRect();
      dialog.style.setProperty('--menu-origin-x',origin.left+origin.width/2+'px');
      dialog.style.setProperty('--menu-origin-y',origin.top+origin.height/2+'px');
      previousFocus = document.activeElement;
      syncCurrent();
      // The custom cursor must share the modal top layer to remain visible.
      cursor = document.querySelector('.veluwe-cursor');
      if (cursor) { cursorParent = cursor.parentElement; dialog.append(cursor); }
      setVolumeOpen(false);
      dialog.append(dock);
      if (picker) dialog.append(picker);
      if (behaviorPicker) dialog.append(behaviorPicker);
      const painted=dialog.classList.contains('signpost-menu') && !reduced.matches && window.veluweWoodlandPortal?.openMenu;
      if(painted) {
        dialog.classList.add('uses-painted-opening','is-painted-opening');
        dialog.style.visibility='hidden';
        openingPaint=new AbortController();
      }
      toggle.removeAttribute('aria-busy');
      dialog.showModal();
      root.classList.add('woodland-menu-open');
      resetFlourish(toggle);
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Menu sluiten');
      toggle.querySelector('[data-menu-label]').textContent = 'Sluit';
      toggle.focus({preventScroll: true});
      document.dispatchEvent(new CustomEvent('veluwe:menu-open'));
      if(painted)await window.veluweWoodlandPortal.openMenu(dialog,origin,openingPaint.signal);
    } finally {
      toggle.removeAttribute('aria-busy');
      openingPaint=null;dialog.classList.remove('is-painted-opening');
      dialog.style.removeProperty('visibility');opening=false;
      if(dialog.open && [document.body,dialog].includes(document.activeElement))toggle.focus({preventScroll:true});
    }
  }
  async function closeMenu({restoreFocus = true, animate = true, force = false} = {}) {
    if (window.veluweWoodlandPortal?.busy && !force) return;
    openingPaint?.abort();
    if (closing) return closing;
    if (!dialog.open) return;
    closing = (async () => {
      if (animate && !reduced.matches) {
        if(dialog.classList.contains('signpost-menu') && window.veluweWoodlandPortal?.closeMenu) {
          const box=toggle.getBoundingClientRect();
          const origin={x:parseFloat(dialog.style.getPropertyValue('--menu-origin-x')) || box.x+box.width/2,
            y:parseFloat(dialog.style.getPropertyValue('--menu-origin-y')) || box.y+box.height/2,width:0,height:0};
          dialog.classList.add('is-painted-closing');
          try {await window.veluweWoodlandPortal.closeMenu(dialog,origin);}
          catch(error){console.warn('Painted menu close recovery:',error);}
        } else {
          await dialog.querySelector('.woodland-menu__inner').animate(
            [{clipPath:'inset(0 0 0% 0)'},{clipPath:'inset(0 0 100% 0)'}],
            {duration:340,easing:'cubic-bezier(.65,0,.35,1)',fill:'forwards'}).finished.catch(()=>{});
        }
      }
      if (dialog.open) dialog.close();
      dialog.querySelector('.woodland-menu__inner').getAnimations().forEach(animation => animation.cancel());
      release();
      if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({preventScroll: true});
      document.dispatchEvent(new CustomEvent('veluwe:menu-close'));
    })();
    await closing;
    closing = null;
  }
  document.addEventListener('veluwe:navigation-start', () => closeMenu({restoreFocus:false,animate:false}));
  toggle.addEventListener('click', () => dialog.open ? closeMenu() : openMenu());
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeMenu(); });
  dialog.addEventListener('close',()=>{if(!paintedHandoff)release();});
  document.addEventListener('keydown', event => {
    if (!dialog.open) return;
    if (event.key === 'Escape' && !volumePanel.hidden) {
      event.preventDefault(); event.stopImmediatePropagation(); setVolumeOpen(false, true); return;
    }
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopImmediatePropagation(); closeMenu(); return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), [tabindex="0"]')].filter(el => el.getClientRects().length);
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }, true);
  nav.addEventListener('click', async event => {
    const link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(link.href);
    const samePage = url.pathname === location.pathname;
    await closeMenu({restoreFocus: samePage});
    if (!samePage) {
      if (window.veluweTransition) await window.veluweTransition.navigate(url);
      else if (window.veluweNavigation) await window.veluweNavigation.navigate(url.href);
      else location.assign(url.href);
      return;
    }
    history.pushState(null, '', url.pathname + url.search + url.hash);
    if (!url.hash) { scrollTo({top: 0, behavior: reduced.matches ? 'instant' : 'smooth'}); return; }
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (target) {
      target.scrollIntoView({behavior: reduced.matches ? 'instant' : 'smooth', block: 'start'});
      const heading = target.querySelector('h1,h2,h3') || target;
      if (!heading.hasAttribute('tabindex')) { heading.tabIndex = -1; heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), {once: true}); }
      heading.focus({preventScroll: true});
    }
  });
  addEventListener('pagehide', () => { if (dialog.open) dialog.close(); release(); });
  addEventListener('pageshow', event => { if (event.persisted) { if (dialog.open) dialog.close(); release(); } });
  // Finish each little flourish even if the pointer leaves quickly. Re-entering
  // during a cycle does not restart it, and hovering never changes the setting.
  const hoverTimers = new WeakMap();
  function flourish(target, restart = false) {
    if (!target || target.disabled || reduced.matches) return;
    if (restart) {
      resetFlourish(target);
      // Commit the resting frame so an activation can replay a hover flourish.
      void target.offsetWidth;
    }
    if (hoverTimers.has(target)) return;
    target.classList.add('is-hover-animating');
    hoverTimers.set(target, setTimeout(() => {
      target.classList.remove('is-hover-animating'); hoverTimers.delete(target);
    }, 1120));
  }
  function resetFlourish(target) {
    clearTimeout(hoverTimers.get(target)); hoverTimers.delete(target);
    target.classList.remove('is-hover-animating');
  }
  for (const target of [...dock.querySelectorAll('button'), ...nav.querySelectorAll('a')]) {
    target.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') flourish(target);
    });
    if (target.tagName === 'BUTTON') target.addEventListener('click', () => flourish(target, true));
    target.addEventListener('focusin', () => {
      if (target.matches(':focus-visible')) flourish(target);
    });
  }
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    for (const target of [...dock.querySelectorAll('.is-hover-animating'), ...nav.querySelectorAll('.is-hover-animating')]) {
      clearTimeout(hoverTimers.get(target)); hoverTimers.delete(target); target.classList.remove('is-hover-animating');
    }
  });


  window.veluweMenu = {open: openMenu, close: closeMenu, finishOpening:()=>openingPaint?.abort(), preparePaintedHandoff(){
    if(!dialog.open)return;
    openingPaint?.abort();paintedHandoff=true;
    // Leave the modal top layer so the destination iframe can paint above it.
    dialog.close();dialog.show();dialog.style.zIndex='2147483645';
  }, get isClosing(){return Boolean(closing);}, get isOpen() {return dialog.open;}};
  // Every normal page uses the selected menu. Older comparison links stay opt-in.
  if (!root.dataset.menuDesign && !root.dataset.menuBehavior) {
    menuReady = new Promise(resolve => {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = '/assets/menu/signpost/signpost-menu.css?v=20261103-seamless-menu-1&images=webp86-1';
      style.onerror = resolve;
      style.onload = () => {
        const script = document.createElement('script');
        script.src = '/assets/menu/signpost/signpost-menu.js?v=20261103-seamless-menu-1&images=webp86-1&loading=20261029-1';
        script.onerror = resolve;
        script.onload = () => Promise.resolve(window.veluweSignpostReady).catch(()=>{}).finally(resolve);
        document.head.append(script);
      };
      document.head.append(style);
    });
  }
  if (designParams.get('menu-open') === '1') requestAnimationFrame(openMenu);
})();
