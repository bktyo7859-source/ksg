/* Keep audio in the top document; swap fully painted page documents beneath it.
 * Each page retains its existing scripts, CSS and transitions in an isolated frame.
 * The outgoing document is never removed before the incoming cover is painted. */
(() => {
  'use strict';
  if (window.veluweNavigation) return;
  const routes = new Set(['/', '/shop/', '/verkennen/boshuis/',
    '/verkennen/heidehuis/', '/verkennen/waterhuis/', '/water/', '/art/', '/art/references/', '/privacy/', '/cookies/']);
  // The pond lives on the homepage; old links and bookmarks use the same scene.
  const destinationURL = (input, base = location.href) => {
    const url = new URL(String(input), base);
    if (url.origin === location.origin && /^\/water(?:\/(?:index\.html)?)?$/.test(url.pathname)) {
      url.pathname = '/';
      url.searchParams.set('intro', '0');
      url.hash = 'water';
    }
    // Retired Explore overview: older links lead to the homepage cabins.
    if (url.origin === location.origin && /^\/verkennen(?:\/(?:index\.html)?)?$/.test(url.pathname)) {
      url.pathname = '/';
      url.searchParams.set('intro', '0');
      url.hash = 'huisjes';
    }
    return url;
  };
  const supports = url => url.origin === location.origin && routes.has(url.pathname);
  const root = document.documentElement;
  const framed = window.parent !== window && window.parent.veluweNavigationHost;
  if (framed && new URL(location.href).searchParams.has('__veluwe_page')) {
    const cleanURL = new URL(location.href);
    cleanURL.searchParams.delete('__veluwe_page');
    // Restore the normal URL before arrival/theme scripts read it.
    history.replaceState(history.state, '', cleanURL.href);
  }
  const incomingTheme=framed?.incomingTheme?.(window);
  if(['day','night'].includes(incomingTheme)){window.veluweIncomingTheme=incomingTheme;root.dataset.theme=incomingTheme;}
  const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  if (!framed) {
    const push = history.pushState.bind(history), replace = history.replaceState.bind(history);
    const players = new Map(), controllers = new Map(), cursors = new Map();
    let cursorPosition = null;
    let activeWindow = window, activeFrame = null, pending = null;
    let activeURL = location.href;
    history.scrollRestoration = 'manual';
    function state(url, scroll) {
      return {...history.state, veluwePage: url, veluweScroll: scroll};
    }
    replace(state(activeURL, scrollY), '', activeURL);
    function rememberScroll() {
      replace(state(activeURL, activeWindow.scrollY), '', activeURL);
    }
    function activate(win) {
      const previous = controllers.get(activeWindow);
      const previousCursor = cursors.get(activeWindow);
      cursorPosition = previousCursor?.position() || cursorPosition;
      if (activeWindow !== win) {
        previous?.deactivate();
        previousCursor?.deactivate();
      }
      activeWindow = win;
      controllers.get(win)?.activate();
      cursors.get(win)?.activate(cursorPosition);
      win.dispatchEvent(new win.CustomEvent('veluwe:page-active'));
    }
    async function changePage(input, source, {pop = false, scroll = 0, painted = null, preserve = false, restoreAnchor = false} = {}) {
      const url = destinationURL(input, source.location.href);
      if (!supports(url)) { location.assign(url.href); return; }
      // Preserve the language without rewriting the URL used by arrival records.
      // Leaf/cabin/door transitions match the exact destination path and query.
      const language = source.document.documentElement.lang;
      try { if (['en', 'nl'].includes(language)) source.localStorage.setItem('veluwe-language', language); } catch (_) {}
      if (pending) return pending.done;
      if (!pop) rememberScroll();
      const frame = document.createElement('iframe');
      frame.className = 'veluwe-page-frame';
      frame.dataset.navigationPage = 'pending';
      frame.title = 'Veluwe';
      frame.allow = 'autoplay; fullscreen';
      frame.inert = true;
      // Opacity keeps the new document renderable without exposing a blank frame.
      frame.style.cssText = 'position:fixed!important;top:0!important;bottom:0!important;left:var(--veluwe-stage-left,0px)!important;width:var(--veluwe-stage-width,100%)!important;height:100%!important;border:0!important;margin:0!important;max-width:none!important;z-index:2147483646!important;opacity:0;pointer-events:none;background:#f3e6c8;';
      let resolveReady, resolveCommit;
      const ready = new Promise(resolve => { resolveReady = resolve; });
      const committed = new Promise(resolve => { resolveCommit = resolve; });
      const entry = {frame, theme:source.document.documentElement.dataset.theme, ready: resolveReady, committed, resolveCommit, scroll, done: null};
      pending = entry;
      entry.done = (async () => {
        try {
          document.body.append(frame);
          // Refresh the page document so shared navigation stays current on every
          // route. Artwork/audio keep their normal cache; the frame removes this key.
          const documentURL = new URL(url.href);
          documentURL.searchParams.set('__veluwe_page', Date.now().toString(36));
          // replace() avoids adding the frame's URL to the joint browser history.
          frame.contentWindow.location.replace(documentURL.href);
          let deadline;
          try {
            await Promise.race([ready, new Promise((_, reject) => {
              deadline = setTimeout(() => reject(new Error('The next page did not become ready.')), 20000);
            })]);
          } finally { clearTimeout(deadline); }
          const next = frame.contentWindow;
          const old = activeWindow, oldFrame = activeFrame;
          let preservedFocus=null,preservedMap=false;
          if(preserve){
            // A resize may promote the first page into the centred viewport.
            // Keep unsaved form choices, selected dates and the active field.
            for(const input of source.document.querySelectorAll('input[id],select[id],textarea[id]')){
              const target=next.document.getElementById(input.id);
              if(!target||input.type==='file')continue;
              target.value=input.value;if('checked' in input)target.checked=input.checked;
            }
            const selectedPlace=source.document.querySelector('.area-map__picker')?.value;
            const nextPicker=next.document.querySelector('.area-map__picker');
            if(selectedPlace&&nextPicker){nextPicker.value=selectedPlace;nextPicker.dispatchEvent(new next.Event('change',{bubbles:true}));preservedMap=true;}
            const focused=source.document.activeElement;
            if(focused?.id)preservedFocus=next.document.getElementById(focused.id);
          }
          const anchor = url.hash ? next.document.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
          if(preservedMap)next.veluweSmoothScroll.scrollTo(next.document.querySelector('.area-map__stage'),{immediate:true});
          else if ((!pop || restoreAnchor) && anchor) {if(!(anchor.id==='water'&&(next.veluwePondAnchor||next.veluwePhonePondAnchor)?.()))anchor.scrollIntoView({block:'start',behavior:'instant'});}
          else next.scrollTo({top: scroll, behavior: 'instant'});
          await paint();
          frame.title = next.document.title || 'Veluwe';
          document.title = frame.title;
          activeURL = url.href;
          if (!pop) push(state(activeURL, next.scrollY), '', activeURL);
          else replace(state(activeURL, next.scrollY), '', activeURL);
          // Keep the outgoing menu visible beneath the real, ready document.
          // Commit/retire only after the brush has revealed the complete live page.
          if(painted && source.veluweWoodlandPortal?.revealDocument){
            source.veluweMenu?.preparePaintedHandoff();
            await source.veluweWoodlandPortal.revealDocument(frame,painted.origin);
          }
          // All style changes commit in one paint: old covered scene → new cover.
          frame.style.opacity = '1'; frame.style.pointerEvents = 'auto'; frame.inert = false;
          frame.dataset.navigationPage = 'active';
          if (oldFrame) { oldFrame.style.opacity = '0'; oldFrame.inert = true; }
          else {
            root.dataset.navigationHost = 'true';
            for (const child of document.body.children) if (child !== frame) child.inert = true;
          }
          activate(next);
          activeFrame = frame;
          window.veluweWideLayout?.setPage(next);
          old.dispatchEvent(new old.CustomEvent('veluwe:page-retired'));
          old.document.querySelectorAll('video').forEach(video => video.pause());
          frame.focus({preventScroll: true});
          // Place keyboard navigation inside the new document after the handoff.
          // A booking dialog opened by the URL keeps its own focus.
          if (!next.document.querySelector('dialog[open]')) {
            const destination = preservedFocus || anchor || next.document.querySelector('main') || next.document.querySelector('h1');
            if (destination) {
              if (!destination.hasAttribute('tabindex')) destination.tabIndex = -1;
              destination.focus({preventScroll: true});
            }
          }
          await paint();
          resolveCommit();
          if (oldFrame) {
            controllers.delete(old); cursors.delete(old); oldFrame.remove();
          }
        } catch (error) {
          controllers.delete(frame.contentWindow); cursors.delete(frame.contentWindow); frame.remove(); resolveCommit();
          throw error;
        } finally { if (pending === entry) pending = null; }
      })();
      return entry.done;
    }
    window.veluweNavigationHost = {
      navigate: changePage,
      ensureFrame: ({restoreAnchor=false}={}) => activeFrame ? Promise.resolve() : changePage(activeURL,activeWindow,{pop:true,scroll:activeWindow.scrollY,preserve:true,restoreAnchor}),
      get framed() { return Boolean(activeFrame); },
      isActive: win => activeWindow === win,
      isPending: win => pending?.frame.contentWindow === win,
      incomingTheme: win => pending?.frame.contentWindow === win ? pending.theme : null,
      audio(kind, options) {
        const key = kind + (options.silent ? ':silent' : ':speakers');
        if (!players.has(key)) players.set(key, new window.VeluweLoopPlayer(options));
        return players.get(key);
      },
      registerAudio(win, controller) {
        controllers.set(win, controller);
        if (activeWindow === win) controller.activate();
      },
      registerCursor(win, controller) {
        cursors.set(win, controller);
        if (activeWindow === win) controller.activate(cursorPosition);
      },
      reveal(win) {
        if (!pending || pending.frame.contentWindow !== win) return Promise.resolve();
        pending.ready(); return pending.committed;
      },
      updateURL(win, url, adding) {
        if (win !== activeWindow) return;
        activeURL = url;
        (adding ? push : replace)(state(url, win.scrollY), '', url);
      },
      get activeWindow() { return activeWindow; },
      get busy() { return Boolean(pending); }
    };
    window.veluweWideLayout?.connect(window.veluweNavigationHost);
    addEventListener('popstate', event => {
      const target = location.href;
      if (new URL(target).pathname === new URL(activeURL).pathname &&
          new URL(target).search === new URL(activeURL).search) {
        activeURL = target;
        if (activeWindow !== window) activeWindow.history.replaceState(null, '', target);
        activeWindow.scrollTo({top: event.state?.veluweScroll || 0, behavior: 'instant'});
        return;
      }
      changePage(target, activeWindow, {pop: true, scroll: event.state?.veluweScroll || 0})
        .catch(() => location.assign(target));
    });
  }

  const host = framed || window.veluweNavigationHost;
  window.veluweNavigation = Object.freeze({
    navigate: (input, options) => host.navigate(input, window, options),
    reveal: () => host.reveal(window),
    isActive: () => host.isActive(window),
    audio: (kind, options) => host.audio(kind, options),
    registerAudio: controller => host.registerAudio(window, controller),
    registerCursor: controller => host.registerCursor?.(window, controller)
  });
  if (framed) {
    // All route changes belong to the outer address bar, including local anchors.
    const replace = history.replaceState.bind(history);
    for (const [method, adding] of [['pushState', true], ['replaceState', false]]) {
      history[method] = (data, unused, input) => {
        replace(data, unused, input);
        if (host.isActive(window)) host.updateURL(window, location.href, adding);
      };
    }
    if (window.parent.document.documentElement.dataset.audioOutput === 'silent') root.dataset.audioOutput = 'silent';
  }

  // Existing specialized transitions prevent their clicks first. Ordinary links
  // use the same persistent handoff; new tabs, downloads and external links stay native.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.download || link.target && link.target !== '_self') return;
    const url = destinationURL(link.href);
    if (!supports(url)) {
      if (framed && ['http:', 'https:'].includes(url.protocol)) { event.preventDefault(); window.top.location.assign(url.href); }
      return;
    }
    if (url.pathname === location.pathname && url.search === location.search) {
      if (framed && url.hash) {
        const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
        if (target) {
          event.preventDefault(); history.pushState(null, '', url.href);
          if(!(target.id==='water'&&(window.veluwePondAnchor||window.veluwePhonePondAnchor)?.()))target.scrollIntoView({block:'start',behavior:(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)')).matches?'instant':'smooth'});
        }
      }
      return;
    }
    event.preventDefault();
    const utility=['/privacy/','/cookies/'].includes(url.pathname)||document.body.classList.contains('utility-page');
    const navigation=utility
      ? window.veluweNavigation.navigate(url.href,(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)')).matches?{}:{painted:{origin:link.getBoundingClientRect()}})
      : window.veluweTransition && url.searchParams.get('intro') !== '1' ? window.veluweTransition.navigate(url) : window.veluweNavigation.navigate(url.href);
    navigation.catch(() => window.top.location.assign(url.href));
  });

  let preparing = false;
  async function ready() {
    if (preparing) return;
    if (!framed || !host.isPending(window)) return;
    // Covered arrivals explicitly release themselves immediately before opening.
    if (['leaf-arrival', 'door-arrival', 'heidehuis-arriving', 'cabin-detail-arriving', 'woodland-dream-arriving']
      .some(name => root.classList.contains(name))) return;
    preparing = true;
    await document.fonts.ready;
    const images = [...document.images].filter(image => {
      const rect = image.getBoundingClientRect();
      return image.loading !== 'lazy' && rect.bottom > 0 && rect.top < innerHeight;
    });
    await Promise.all(images.map(image => image.decode().catch(() => {})));
    if (document.querySelector('.hero__foreground') && !root.classList.contains('is-intro-loading')) {
      const start = performance.now();
      while (root.dataset.sceneReady !== 'true' && performance.now() - start < 8000) await wait(30);
    }
    await paint(); await host.reveal(window);
  }
  const preparePage = () => { ready().catch(() => host.reveal(window)); };
  document.addEventListener('DOMContentLoaded', preparePage, {once: true});
  if (framed) {
    // An interrupted/failed arrival may remove its cover without opening it.
    // Still wait for the actual page artwork before releasing the outgoing page.
    const recovery = new MutationObserver(() => {
      if (!host.isPending(window)) { recovery.disconnect(); return; }
      if (document.readyState !== 'loading') preparePage();
    });
    recovery.observe(root, {attributes: true, attributeFilter: ['class']});
    addEventListener('veluwe:page-retired', () => recovery.disconnect(), {once: true});
  }
})();
