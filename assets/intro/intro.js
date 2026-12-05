(() => {
  'use strict';
  if (window.veluweIntro) return;
  const root = document.documentElement;
  const intro = document.querySelector('#veluwe-intro');
  if (!intro) { root.classList.remove('is-intro-loading', 'intro-mounted', 'is-intro-welcome'); return; }
  const boot = window.__veluweIntroBoot || { active: false, started: performance.now() };
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const storageKey = 'veluwe-intro-seen-v1';
  const progressBar = intro.querySelector('[role="progressbar"]');
  const digits = intro.querySelector('[data-intro-digits]');
  const frontDigit = intro.querySelector('[data-intro-front-digit]');
  const announcement = intro.querySelector('[data-intro-announcement]');
  const runner = intro.querySelector('[data-intro-runner]');
  const welcome = intro.querySelector('[data-welcome]');
  const welcomeArt = welcome?.querySelector('.veluwe-welcome__art');
  const loadingView = intro.querySelector('[data-intro-loading-view]');
  const soundEntry = welcome?.querySelector('[data-welcome-sound="true"]');
  let accepted = false;
  const NS = 'http://www.w3.org/2000/svg';
  // Veluwe Display currently contains letters only. These condensed vector
  // numerals share its heavy silhouette and narrow counters at every size.
  const numeralPaths = {
    '0': 'M16 1Q2 2 2 18L1 82Q1 99 16 100L47 99Q61 99 61 82L62 18Q62 1 47 0ZM28 19Q24 19 24 25L24 76Q24 82 29 82L34 82Q39 82 39 76L40 25Q40 19 35 19Z',
    '1': 'M4 14L24 1L47 0L46 80L60 80L61 99L3 100L3 81L19 81L20 28L4 35Z',
    '2': 'M2 17Q3 1 20 1L43 0Q61 0 62 19L62 35Q62 47 50 57L24 80L62 80L61 99L1 100L2 77L35 44Q40 40 40 33L40 25Q40 18 33 19L28 19Q23 19 23 26L23 34L2 34Z',
    '3': 'M2 2L43 0Q61 0 62 18L62 33Q62 45 51 49Q62 54 62 67L61 82Q61 99 43 100L1 99L2 80L32 81Q40 81 40 74L40 65Q40 59 32 59L16 59L17 40L32 40Q40 40 40 33L40 25Q40 19 32 19L2 20Z',
    '4': 'M30 1L58 0L57 58L64 58L64 78L57 78L57 99L35 100L35 78L1 78L1 60ZM36 24L18 59L35 59Z',
    '5': 'M3 1L61 1L61 20L24 20L24 39L44 39Q62 39 62 58L61 82Q61 100 43 100L1 99L2 80L32 81Q40 81 40 74L40 65Q40 59 32 59L2 59Z',
    '6': 'M24 0L58 1L58 20L31 19Q23 19 23 27L23 39L44 39Q62 39 62 57L61 81Q61 99 44 100L18 99Q1 99 1 81L2 20Q2 1 24 0ZM23 59L23 74Q23 81 30 81L33 81Q40 81 40 74L40 65Q40 59 33 59Z',
    '7': 'M2 1L63 0L62 21L32 100L7 99L38 21L1 21Z',
    '8': 'M19 1L45 0Q62 0 62 18L62 32Q62 44 52 49Q62 53 62 68L61 82Q61 100 43 100L18 100Q1 100 1 82L1 67Q1 54 11 49Q1 44 2 31L2 19Q2 2 19 1ZM29 18Q24 18 24 24L24 34Q24 40 30 40L34 40Q40 40 40 34L40 24Q40 18 34 18ZM29 59Q23 59 23 66L23 75Q23 82 29 82L34 82Q40 82 40 75L40 66Q40 59 34 59Z',
    '9': 'M19 1L45 0Q62 1 62 19L61 80Q61 99 41 100L4 99L4 80L33 81Q40 81 40 73L40 61L19 61Q1 61 1 43L2 19Q2 1 19 1ZM30 19Q24 19 24 26L24 35Q24 42 30 42L40 42L40 25Q40 19 34 19Z',
    '%': 'M11 0L27 0Q38 0 38 12L38 32Q38 43 26 43L10 43Q0 43 0 32L0 12Q0 0 11 0ZM15 12L15 31L23 31L23 12ZM59 1L77 1L19 99L1 99ZM52 57L68 57Q79 57 79 69L79 88Q79 100 68 100L52 100Q41 100 41 88L41 69Q41 57 52 57ZM56 69L56 88L64 88L64 69Z'
  };
  let phase = 'idle', percentage = 0, operation = 0, animationFrame = 0;
  let started = 0, lastTime = 0, visibleElapsed = 0, lastAnnouncement = -1;
  let assets = null, settled = 0, failed = 0;
  let allSettled = false, finishing = false, restoreLock = null, originalFocus = null;
  let watchdog = 0, ready = false;
  let heroWarmup, heroController, heroSettled = false;
  // Deferred scene scripts subscribe before DOMContentLoaded.
  const sceneScripts = document.readyState === 'complete' ? Promise.resolve() : new Promise(resolve => {
    addEventListener('DOMContentLoaded', resolve, {once:true});
    addEventListener('load', resolve, {once:true});
  });
  let runImage = null, runnerReady = false;
  let presentation = null;
  let runnerWasMoving=false,runnerCycleStart=0,runnerSoundFrame=0;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  function bounded(promise, ms = 7500) {
    let timer;
    return Promise.race([
      promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Intro asset deadline')), ms); })
    ]).finally(() => clearTimeout(timer));
  }
  const setPhase = value => {
    phase = value; intro.dataset.phase = value; root.dataset.introPhase = value;
    syncRunner();
  };
  function syncRunner() {
    const moving = runnerReady && !reduced.matches && !document.hidden && !intro.hidden &&
      (phase === 'loading' || phase === 'finishing' || phase === 'covering');
    if (runnerReady && runImage) runImage.hidden = !moving;
    if(moving!==runnerWasMoving){
      runnerWasMoving=moving;cancelAnimationFrame(runnerSoundFrame);runnerSoundFrame=0;
      if(moving){
        runnerSoundFrame=requestAnimationFrame(time=>{
          runnerSoundFrame=0;if(!runnerWasMoving)return;
          if(!runnerCycleStart)runnerCycleStart=performance.timeOrigin+time;
          intro.dataset.runnerCycleStart=String(runnerCycleStart);
          window.dispatchEvent(new CustomEvent('veluwe:intro-running',{detail:{moving:true,at:runnerCycleStart,cycleMs:1000}}));
        });
      }else window.dispatchEvent(new CustomEvent('veluwe:intro-running',{detail:{moving:false}}));
    }
  }
  async function prepareRunner() {
    const load = async animated => {
      const image = new Image();
      image.className = 'veluwe-intro__run-image';
      image.alt = ''; image.decoding = 'async';
      image.src = animated ? '/assets/intro/fox-running-v2.webp' : '/assets/intro/fox-running-hd-poster-v2.webp';
      try { await bounded(image.decode(), 5000); }
      catch (error) { image.removeAttribute('src'); throw error; }
      return {image, animated};
    };
    if (reduced.matches) return load(false);
    try { return await load(true); }
    catch (_) { return load(false); }
  }
  function hydrateDeferredImages() {
    document.querySelectorAll('[data-after-intro-href]').forEach(image => {
      const source = image.dataset.afterIntroHref;
      if (image.dataset.afterIntroDay) {
        image.dataset.stayDay = image.dataset.afterIntroDay;
        delete image.dataset.afterIntroDay;
      }
      image.setAttribute('href', window.veluweStayArtwork?.(source) || source);
      delete image.dataset.afterIntroHref;
    });
  }
  function renderCount(value) {
    const number = Math.max(0, Math.min(100, Math.floor(value)));
    if (intro.dataset.progress === String(number)) return;
    intro.dataset.progress = String(number);
    progressBar.setAttribute('aria-valuenow', String(number));
    progressBar.setAttribute('aria-valuetext', `${number}% geladen`);
    const text = `${number}%`;
    const width = [...text].reduce((sum, char) => sum + (char === '%' ? 87 : 70), -8);
    // A fixed artboard keeps each numeral the same size at 9, 10 and 100.
    digits.setAttribute('viewBox', '0 0 289 100');
    digits.replaceChildren();
    frontDigit?.setAttribute('viewBox', '0 0 289 100');
    frontDigit?.replaceChildren();
    let x = (289 - width) / 2;
    for (const [index, char] of [...text].entries()) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', numeralPaths[char]); path.setAttribute('fill-rule', 'evenodd');
      path.setAttribute('transform', `translate(${x} 0)`);
      digits.append(path);
      if (index === 0 && frontDigit) {
        const foregroundPath = document.createElementNS(NS, 'path');
        foregroundPath.setAttribute('d', numeralPaths[char]);
        foregroundPath.setAttribute('fill-rule', 'evenodd');
        foregroundPath.setAttribute('transform', `translate(${x} 0)`);
        frontDigit.append(foregroundPath);
      }
      x += char === '%' ? 87 : 70;
    }
    const milestone = number === 100 ? 100 : Math.floor(number / 25) * 25;
    if (milestone > lastAnnouncement) {
      lastAnnouncement = milestone;
      announcement.textContent = number === 100 ? 'Veluwe is klaar. Welkom buiten.' : `Veluwe wordt geladen: ${milestone} procent.`;
    }
  }
  function lock() {
    originalFocus = document.activeElement;
    const state = new Map();
    const lockChild = el => {
      if (el === intro || el.classList.contains('leaf-curtain') || ['SCRIPT','STYLE','LINK'].includes(el.tagName) || state.has(el)) return;
      state.set(el, el.inert);
      if (!el.inert) { el.inert = true; el.dataset.introInert = 'true'; }
    };
    [...document.body.children].forEach(lockChild);
    // The intro now starts before deferred menu code appends its controls.
    const additions = new MutationObserver(records => records.forEach(record => {
      record.addedNodes.forEach(el => { if (el.nodeType === 1) lockChild(el); });
    }));
    additions.observe(document.body, { childList: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    restoreLock = () => {
      additions.disconnect();
      state.forEach((was, el) => { el.inert = was; delete el.dataset.introInert; });
      document.body.style.overflow = overflow;
      restoreLock = null;
    };
  }
  function restoreFocus() {
    if (originalFocus?.isConnected && originalFocus !== document.body && !intro.contains(originalFocus)) originalFocus.focus({ preventScroll: true });
    else if (intro.contains(document.activeElement)) {
      const main = document.querySelector('main');
      if (main) { main.setAttribute('tabindex', '-1'); main.focus({ preventScroll: true }); main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true }); }
    }
  }
  function watch(check, timeout = 11500) {
    if (check()) return Promise.resolve(true);
    return new Promise(resolve => {
      const observer = new MutationObserver(() => { if (check()) finish(true); });
      const timer = setTimeout(() => finish(false), timeout);
      const finish = value => { clearTimeout(timer); observer.disconnect(); resolve(value); };
      observer.observe(root, { attributes: true, attributeFilter: ['data-scene-ready'] });
    });
  }
  function waitForVideo(video, signal) {
    return new Promise((resolve, reject) => {
      const events = ['loadeddata', 'canplay', 'canplaythrough', 'progress', 'error'];
      const finish = (error) => {
        events.forEach(event => video.removeEventListener(event, check));
        signal.removeEventListener('abort', abort);
        if (error) reject(error); else resolve();
      };
      const abort = () => finish(signal.reason || new Error('Hero preparation cancelled'));
      function check() {
        if (video.error) { finish(new Error('Hero video could not load')); return; }
        const buffered = video.buffered;
        const current = video.currentTime;
        const target = Math.min(video.duration || current + .75, current + .75);
        let hasLead = false;
        for (let i = 0; i < buffered.length && !hasLead; i++) {
          hasLead = buffered.start(i) <= current + .05 && buffered.end(i) >= target;
        }
        if (video.readyState >= 4 || video.readyState >= 3 && hasLead) finish();
      }
      if (signal.aborted) { abort(); return; }
      events.forEach(event => video.addEventListener(event, check));
      signal.addEventListener('abort', abort, {once:true});
      check();
    });
  }
  function prepareHeroMotion() {
    if (heroWarmup) return heroWarmup;
    const token = operation;
    heroController = new AbortController();
    const {signal} = heroController;
    root.dataset.heroPreload = 'loading';
    heroWarmup = sceneScripts.then(() => {
      if (signal.aborted) return [];
      const tasks = [];
      dispatchEvent(new CustomEvent('veluwe:hero-prepare', {detail:{
        signal, waitForVideo: video => waitForVideo(video, signal),
        waitUntil: task => tasks.push(task)
      }}));
      return Promise.allSettled(tasks);
    }).then(results => {
      if (signal.aborted || token !== operation) return;
      heroSettled = true;
      root.dataset.heroPreload = results.some(result => result.status === 'rejected') ? 'fallback' : 'ready';
    });
    return heroWarmup;
  }
  async function prepareInk() {
    // Shared precomputed mask avoids runtime canvas/base64 work.
    const ink = new Image();
    ink.src = '/assets/lettering/intro-ink-v03.webp';
    await ink.decode();
  }
  function prepareAssets() {
    if (assets) return assets;
    const token = operation;
    const layerGroups = new Map();
    intro.querySelectorAll('[data-intro-layer]').forEach(image => {
      image.src = image.dataset.introLayer;
      layerGroups.set(image.dataset.introLayer, image);
    });
    const layers = [...layerGroups.values()].map(image => bounded(image.decode()));
    const runnerAsset = prepareRunner();
    const ink = bounded(prepareInk());
    presentation = Promise.all([runnerAsset, ...layers, ink]).then(([candidate]) => candidate);
    // The welcome stays visible until this is ready. A rejection is handled
    // after the choice, even when the visitor leaves the welcome open.
    presentation.catch(() => {});
    const theme = root.dataset.theme === 'night' ? 'night' : 'day';
    const hero = [...document.querySelectorAll(`.hero__scene .hero__${theme}-plane, .hero__foreground .hero__plane`)];
    const tasks = [runnerAsset, ...layers, ink,
      ...hero.filter(image => image.hasAttribute('src')).map(image => bounded(image.decode())),
      watch(() => root.dataset.sceneReady === 'true', 7500).then(ok => { if (!ok) throw new Error('Scene deadline'); })];
    if (document.fonts?.load) tasks.push(bounded(document.fonts.load('400 80px "Veluwe Display Clean"', 'VELUWE')));
    intro.dataset.assetsTotal = String(tasks.length);
    assets = Promise.allSettled(tasks.map(promise => Promise.resolve(promise).then(() => true, () => false).then(ok => {
      if (token !== operation) return;
      if (!ok) failed++;
      intro.dataset.assetsSettled = String(++settled); intro.dataset.assetsFailed = String(failed);
    }))).then(() => { if (token === operation) { allSettled = true; ready = true; } });
    return assets;
  }
  function hideOverlay() {
    intro.hidden = true;
    root.classList.remove('is-intro-loading', 'intro-mounted', 'is-intro-welcome');
    root.dataset.introVisible = 'false';
  }
  function clean({ focus = false } = {}) {
    cancelAnimationFrame(animationFrame); animationFrame = 0;
    clearTimeout(watchdog);
    heroController?.abort();
    heroController = heroWarmup = null;
    hideOverlay(); restoreLock?.();
    hydrateDeferredImages();
    intro.dataset.elapsedMs = String(Math.round(performance.now() - started));
    if (welcome) { welcome.hidden = true; welcome.classList.remove('is-leaving'); welcome.inert = true; }
    loadingView?.removeAttribute('aria-hidden');
    if (focus) restoreFocus();
    try { sessionStorage.setItem(storageKey, 'true'); } catch (_) {}
    setPhase('complete');
    runImage?.remove();
    runImage = null; runnerReady = false; assets = presentation = null;
    intro.querySelectorAll('[data-intro-layer]').forEach(image => image.removeAttribute('src'));
    window.dispatchEvent(new CustomEvent('veluwe:intro-complete'));
  }
  function dismiss() { operation++; finishing = false; clean({ focus: true }); return true; }
  async function finish(token) {
    if (finishing || token !== operation) return;
    finishing = true; percentage = 100; renderCount(100); setPhase('finishing');
    await pause(reduced.matches ? 80 : 380);
    if (token !== operation) return;
    setPhase('covering');
    const reveal = () => {
      if (token !== operation) return;
      setPhase('opening');
      dispatchEvent(new Event('veluwe:hero-present'));
      hideOverlay();
    };
    // The canopy snapshots body inert state. Release this lock first, while
    // the opaque intro still hides and intercepts the prepared home page.
    restoreLock?.();
    try {
      if (window.veluweTransition?.ready && !window.veluweTransition.busy) {
        await window.veluweTransition.run(reveal, {kind:'intro'});
      } else reveal();
    } catch (error) { console.warn('Intro canopy fallback:', error); }
    finally { if (token === operation) clean({ focus: true }); }
  }
  function tick(now, token) {
    if (token !== operation || intro.hidden) return;
    // A callback's shared rAF timestamp can precede performance.now() from a
    // replay gesture in that same frame. Never run the gait clock backwards.
    const dt = document.hidden ? 0 : Math.max(0, Math.min(100, now - lastTime));
    lastTime = now;
    visibleElapsed += dt;
    const elapsed = visibleElapsed;
    const minimum = reduced.matches ? 350 : 1800;
    if (!finishing && phase === 'loading') {
      // Whole-file completion is not byte progress: using it as a hard cap
      // stalled the old count around 60%. Ease forward while readiness settles,
      // reserving 100% for the prepared hero and respecting the visible run time.
      const loadingTarget = 94 * (1 - Math.exp(-elapsed / 2000));
      const prepared = allSettled && heroSettled;
      const target = prepared ? Math.min(100, elapsed / minimum * 100) : loadingTarget;
      percentage = Math.max(percentage, percentage + (target - percentage) * (1 - Math.exp(-dt / 105)));
      if (prepared && elapsed >= minimum && percentage > 99.5) percentage = 100;
      renderCount(percentage);
    }
    if (percentage === 100 && !finishing) finish(token);
    if (phase !== 'complete') animationFrame = requestAnimationFrame(time => tick(time, token));
  }
  function translateWelcome() {
    const language = root.lang === 'nl' ? 'nl' : 'en';
    welcome?.querySelectorAll('[data-welcome-en]').forEach(node => {
      node.textContent = node.getAttribute(`data-welcome-${language}`);
    });
  }
  function syncSoundEntry() {
    if (soundEntry) soundEntry.disabled = !window.veluweAudio?.setEnabled;
  }
  function beginLoading(withSound) {
    if (phase !== 'welcome' || accepted) return false;
    if (withSound && !window.veluweAudio?.setEnabled) return false;
    accepted = true;
    // Resume the real audio contexts inside this click, before any transition.
    const storage = root.dataset.audioOutput === 'silent' ? 'veluwe-sound-verification' : 'veluwe-sound-enabled';
    try { sessionStorage.setItem(storage, String(Boolean(withSound))); } catch (_) {}
    window.veluweAudio?.setEnabled(Boolean(withSound));
    const token = operation;
    const choiceAt = performance.now();
    welcome.inert = true;
    welcome.setAttribute('aria-hidden', 'true');
    setPhase('preparing');
    intro.setAttribute('tabindex', '-1'); intro.focus({preventScroll:true});
    renderCount(0);
    bounded(presentation, 5400).then(({image, animated}) => {
      if (token !== operation || phase !== 'preparing') return;
      if (animated && reduced.matches) { dismiss(); return; }
      prepareHeroMotion();
      runImage = image; runnerReady = animated;
      intro.dataset.runner = animated ? 'animated-webp' : 'poster';
      runner.append(runImage);
      welcome.classList.add('is-leaving');
      loadingView.removeAttribute('aria-hidden');
      root.classList.remove('is-intro-welcome');
      setTimeout(() => { if (token === operation) welcome.hidden = true; }, reduced.matches ? 0 : 320);
      visibleElapsed = 0; lastTime = performance.now();
      intro.dataset.startupMs = String(Math.round(lastTime - choiceAt));
      setPhase('loading');
    }).catch(() => {
      if (token === operation && phase === 'preparing') { intro.dataset.runner = 'skipped'; dismiss(); }
    });
    // The deadline starts after the visitor chooses, never while reading.
    watchdog = setTimeout(() => {
      if (token !== operation) return;
      allSettled = true; heroSettled = true; intro.dataset.deadline = 'true';
      if (root.dataset.heroPreload === 'loading') {
        root.dataset.heroPreload = 'timed-out';
        heroController?.abort();
      }
      if (document.hidden) return;
      finish(token);
      setTimeout(() => { if (token === operation && phase !== 'complete' && !document.hidden && !window.veluweTransition?.busy) dismiss(); }, 3600);
    }, 16000);
    lastTime = performance.now();
    animationFrame = requestAnimationFrame(time => tick(time, token));
    return true;
  }
  function start() {
    if (phase !== 'idle' && phase !== 'complete' || window.veluweTransition?.busy) return false;
    ++operation;
    runnerCycleStart=0;
    finishing = false; accepted = false; percentage = 0; visibleElapsed = 0; lastAnnouncement = -1;
    delete intro.dataset.progress; delete intro.dataset.deadline;
    delete intro.dataset.runner; delete intro.dataset.startupMs;
    clearTimeout(watchdog);
    intro.hidden = false; root.classList.add('is-intro-loading', 'intro-mounted', 'is-intro-welcome');
    root.dataset.introVisible = 'true';
    setPhase('welcome'); lock();
    loadingView.setAttribute('aria-hidden', 'true');
    announcement.textContent = '';
    if (welcomeArt && !welcomeArt.hasAttribute('src')) welcomeArt.src = welcomeArt.dataset.src;
    welcome.hidden = false; welcome.inert = false; welcome.classList.remove('is-leaving'); welcome.removeAttribute('aria-hidden');
    translateWelcome(); syncSoundEntry();
    started = performance.now(); lastTime = started;
    if (!assets) { settled = failed = 0; allSettled = ready = false; }
    heroSettled = false;
    prepareAssets();
    const token = operation;
    // Give the runner its own head start, then warm the hero while the sound
    // choice is on screen. An immediate choice starts the same work sooner.
    presentation.then(() => {
      if (operation === token && phase === 'welcome') prepareHeroMotion();
    }).catch(() => {});
    intro.querySelectorAll('[data-intro-track]').forEach(track => track.getAnimations?.().forEach(animation => { animation.currentTime = 0; }));
    window.dispatchEvent(new CustomEvent('veluwe:intro-start'));
    // Do not steal focus later if the visitor has already made their choice.
    requestAnimationFrame(() => {
      if (phase === 'welcome') welcome.focus({preventScroll:true});
    });
    return true;
  }
  welcome?.addEventListener('click', event => {
    const button = event.target.closest('[data-welcome-sound]');
    if (button) beginLoading(button.dataset.welcomeSound === 'true');
  });
  document.addEventListener('veluwe:language-change', translateWelcome);
  window.addEventListener('veluwe:audio-ready', syncSoundEntry);
  document.addEventListener('keydown', event => {
    if (!root.classList.contains('is-intro-loading')) return;
    if (phase === 'welcome') {
      if (event.key === 'Escape') { event.preventDefault(); beginLoading(false); }
      if (event.key === 'Tab') {
        const buttons = [...welcome.querySelectorAll('button:not(:disabled)')];
        const index = buttons.indexOf(document.activeElement);
        event.preventDefault();
        const next = index < 0 ? (event.shiftKey ? buttons.length - 1 : 0) : (index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }
      return;
    }
    if (event.key === 'Escape') { event.preventDefault(); if (!finishing) finish(operation); }
    if (event.key === 'Tab') event.preventDefault();
  }, true);
  window.addEventListener('pagehide', () => { if (phase !== 'idle' && phase !== 'complete') dismiss(); });
  window.addEventListener('pageshow', event => { if (event.persisted) dismiss(); });
  document.addEventListener('visibilitychange', () => {
    intro.dataset.paused = String(document.hidden);
    lastTime = performance.now();
    syncRunner();
  });
  reduced.addEventListener('change', syncRunner);
  window.veluweIntro = Object.freeze({ replay: start, dismiss, get progress() { return Math.floor(percentage); }, get phase() { return phase; }, get ready() { return ready; }, version: '2.3-running-steps' });
  try { if (boot.active) start(); else { intro.hidden = true; root.classList.remove('is-intro-loading', 'intro-mounted', 'is-intro-welcome'); hydrateDeferredImages(); } }
  catch (error) { console.warn('Intro fallback:', error); dismiss(); }
})();
