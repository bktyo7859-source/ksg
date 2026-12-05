(() => {
  const section = document.querySelector('.area-map');
  if (!section) return;
  const stage = section.querySelector('.area-map__stage');
  const viewport = section.querySelector('.area-map__viewport');
  const world = section.querySelector('.area-map__canvas');
  const markers = [...section.querySelectorAll('[data-map-point]')];
  const picker = section.querySelector('.area-map__picker');
  const card = section.querySelector('.area-map__card');
  const cardTitle = card.querySelector('h3');
  const cardCopy = card.querySelector('.area-map__card-copy');
  const cardArt = card.querySelector('.area-map__card-art');
  const cardOverline = card.querySelector('.area-map__card-overline');
  const cardLink = card.querySelector('a');
  const cardLook = card.querySelector('.area-map__look');
  const close = card.querySelector('.area-map__close');
  const status = section.querySelector('#area-map-status');
  const zoomOut = section.querySelector('[data-map-zoom="out"]');
  const zoomIn = section.querySelector('[data-map-zoom="in"]');
  const fullscreen = section.querySelector('[data-map-fullscreen]');
  const reducedMotion = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const mapAspect = 16 / 9;
  const mapVideo = section.querySelector('.area-map__video');
  const phone = matchMedia('(max-width: 760px)');
  const root = document.documentElement;
  const chromeState = new Map();
  let overview = null, measuredWidth = 0, measuredHeight = 0;
  section.classList.add('area-map--guide');
  card.insertAdjacentHTML('afterbegin', `<svg class="map-guide__edge" viewBox="0 0 40 1000" preserveAspectRatio="none" aria-hidden="true"><path d="M40 0H15C12 24 20 42 17 68S10 106 15 133S21 180 16 207S12 255 17 287S21 329 15 363S12 405 17 437S19 480 14 513S11 554 17 588S20 633 15 669S10 706 15 742S21 788 16 820S11 859 16 896S20 946 14 973L16 1000H40Z"/></svg><svg class="map-guide__top-edge" viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24V9C37 6 65 13 102 9S162 6 205 10S269 13 310 8S378 6 421 10S487 13 529 9S590 6 636 10S700 13 746 8S812 7 850 10S922 12 960 8L1000 10V24Z"/></svg>`);
  card.insertAdjacentHTML('beforeend', '<nav class="map-guide__nav" aria-label="Places"><button type="button" data-map-prev aria-label="Previous place">←</button><button type="button" data-map-next aria-label="Next place">→</button></nav>');
  const cardContent = document.createElement('div');
  cardContent.className = 'map-guide__content';
  cardContent.append(cardArt, cardTitle, cardCopy, cardLink, cardLook);
  cardOverline.after(cardContent);
  const focusShade = document.createElement('div');focusShade.className='area-map__focus';focusShade.setAttribute('aria-hidden','true');
  const back = document.createElement('button');back.type='button';back.className='map-guide__back';back.hidden=true;
  stage.append(focusShade,back);
  const data = {
    boshuis: {x:.3749,y:.222,type:'house',art:'/verkennen/heidehuis/illustrations/waymarkers-v2/boshuis.webp',href:'/verkennen/boshuis/',en:["THE WOODLAND CABIN", "Tucked among tall pines and soft moss, this little cabin gives you a woodland of your own. Make a slow start on the veranda, then follow the sandy paths through the ferns.", "A place for 2–4 guests, with forest walks from your door and a quiet corner to return to when the day is done."],nl:["HET BOSHUIS", "Tussen hoge dennen en zacht mos ligt een huisje met het bos om je heen. Begin rustig op de veranda en volg daarna de zandpaadjes tussen de varens.", "Een plek voor 2–4 personen, met boswandelingen vanaf je deur en een rustig hoekje om aan het eind van de dag naar terug te keren."]},
    heidehuis: {x:.4135,y:.70,type:'house',art:'/verkennen/heidehuis/illustrations/waymarkers-v2/heidehuis.webp',href:'/verkennen/heidehuis/',en:["THE HEATHLAND COTTAGE", "A little cottage among heather, green pines and winding sandy paths. Step outside for an unhurried wander, or stay on the veranda and watch the light move across the heath.", "Made for 2–4 guests and days without a full itinerary. Pick a path, take your time and let the open landscape set the pace."],nl:["HET HEIDEHUIS", "Een huisje tussen de heide, groene dennen en kronkelende zandpaden. Trek er rustig op uit of blijf op de veranda en kijk hoe het licht over de heide schuift.", "Voor 2–4 personen en dagen zonder volle agenda. Kies een pad, neem de tijd en laat het landschap het tempo bepalen."]},
    waterhuis: {x:.6522,y:.415,type:'house',art:'/verkennen/heidehuis/illustrations/waymarkers-v2/waterhuis.webp',href:'/verkennen/waterhuis/',en:["THE LAKESIDE CABIN", "Wake up beside quiet water, with reeds along the shore and the woods close by. Take the rowing boat out, follow the water’s edge or settle in to watch the ripples.", "A waterside place for 2–4 guests. Leave room for a slow morning and come back as the evening light settles over the lake."],nl:["HET WATERHUIS", "Word wakker aan het stille water, met riet langs de oever en het bos dichtbij. Ga met de roeiboot het water op, volg de waterkant of blijf kijken naar de rimpels.", "Een plek aan het water voor 2–4 personen. Neem de tijd voor een rustige ochtend en kom terug als het avondlicht over het meer valt."]},
    forest: {x:.17,y:.41,type:'nature',art:'/verkennen/heidehuis/illustrations/02-sandy-path-v5.webp',en:["BENEATH THE PINES", "Leave the open heath behind and follow the sandy paths beneath the trees. Ferns, mossy stones and tall green pines make a quieter little world, with something to notice around each bend.", "Walk slowly, pause for birdsong and look at the forest floor. There is no need to turn a wander into a destination."],nl:["DOOR HET BOS", "Laat de open heide achter je en volg de zandpaden onder de bomen. Varens, bemoste stenen en hoge groene dennen vormen een stille wereld, met achter elke bocht iets om op te letten.", "Wandel rustig, luister naar de vogels en kijk ook eens naar de bosgrond. Een wandeling hoeft niet altijd ergens naartoe te gaan."]},
    heath: {x:.54,y:.46,type:'nature',art:'/verkennen/heidehuis/illustrations/01-heather-v5.webp',en:["ACROSS THE HEATH", "The trees give way to open skies and winding paths through the heather. In flowering season, pink and purple soften the landscape; at other times, it is the space and changing light that catch your eye.", "Choose a sandy path and take the long way back. Keep to the paths so the heath can stay a home for the plants and small creatures around you."],nl:["OVER DE HEIDE", "De bomen maken plaats voor een open hemel en kronkelende paden door de heide. In de bloeitijd kleurt het landschap roze en paars; daarbuiten vallen vooral de ruimte en het veranderende licht op.", "Kies een zandpad en neem de lange weg terug. Blijf op de paden, zodat de heide een thuis blijft voor de planten en kleine dieren om je heen."]},
    water: {x:.85,y:.32,type:'nature',art:'/verkennen/heidehuis/illustrations/03-waterside-v5.webp',en:["BY THE WATER", "Find a quiet moment beside the reeds and watch the water change with the breeze. Reflections, small ripples and the light between the trees make this a place worth lingering.", "Follow the shoreline at an easy pace, or simply stop and listen. A little time spent doing very little can be the best part of the day."],nl:["AAN HET WATER", "Zoek een rustig moment tussen het riet en kijk hoe de wind het water verandert. Spiegelingen, kleine rimpels en het licht tussen de bomen maken dit een plek om even te blijven.", "Volg de oever op je gemak of sta gewoon stil en luister. Even helemaal niets doen kan het mooiste moment van de dag zijn."]}
  };
  // The supplied clip trims 1/18 of the old 2:1 map from each side.
  // Preserve every pin's original terrain location inside the narrower crop.
  for (const place of Object.values(data)) place.x = (place.x - 1 / 18) / (8 / 9);
  markers.forEach(marker => {
    const place = data[marker.dataset.mapPoint];
    marker.style.setProperty('--x', `${place.x * 100}%`);
    marker.style.setProperty('--y', `${place.y * 100}%`);
  });
  let active = null;
  let opener = null;
  let zoom = 1;
  let baseWidth = 0;
  let animation;
  let drag;
  let resizeFrame;
  let panFrame=0,pendingPan=null;
  function flushPan(){if(panFrame)cancelAnimationFrame(panFrame);panFrame=0;if(!pendingPan)return;viewport.scrollLeft=pendingPan.left;viewport.scrollTop=pendingPan.top;pendingPan=null;}
  const language = () => document.documentElement.lang === 'nl' ? 'nl' : 'en';
  const text = (en, nl) => language() === 'nl' ? nl : en;

  function renderCard() {
    if (!active) return;
    const place = data[active];
    const [title, ...paragraphs] = place[language()];
    cardTitle.textContent = title;
    cardCopy.replaceChildren(...paragraphs.map(copy => {
      const paragraph = document.createElement('span');
      paragraph.className = 'map-guide__paragraph';
      paragraph.textContent = copy;
      return paragraph;
    }));
    if (cardArt.getAttribute('src') !== place.art) cardArt.src = place.art;
    cardOverline.textContent = text('EXPLORE','ONTDEK');
    card.dataset.placeType=place.type;
    cardLink.hidden = place.type !== 'house';
    cardLook.hidden = true;
    if (place.type === 'house') {
      cardLink.href = place.href === location.pathname ? '#huisje' : place.href;
      cardLink.querySelector('span').textContent = text('View cabin','Bekijk het huisje');
    } else cardLook.querySelector('span').textContent = text('Take a closer look','Bekijk deze plek');
  }

  function translate() {
    section.querySelectorAll('[data-map-en]').forEach(node => { node.textContent = language() === 'nl' ? node.dataset.mapNl : node.dataset.mapEn; });
    markers.forEach(marker => { marker.setAttribute('aria-label', marker.querySelector('.map-marker__label').textContent); });
    viewport.setAttribute('aria-label', text('Interactive illustrated map','Interactieve geïllustreerde kaart'));
    picker.setAttribute('aria-label', text('Choose a place','Kies een plek'));
    picker.querySelector('[data-map-group="houses"]').label = text('Cabins','Huisjes');
    picker.querySelector('[data-map-group="nature"]').label = text('Outside','Buiten');
    section.querySelector('.area-map__tools').setAttribute('aria-label', text('Map controls','Kaartbediening'));
    zoomOut.setAttribute('aria-label', text('Zoom out','Zoom uit'));
    zoomIn.setAttribute('aria-label', text('Zoom in','Zoom in'));
    section.querySelector('[data-map-zoom="fit"]').setAttribute('aria-label', text('Reset map','Herstel de kaart'));
    close.setAttribute('aria-label', text('Close place','Sluit deze plek'));
    fullscreen.setAttribute('aria-label', document.fullscreenElement === stage ? text('Exit full screen','Verlaat volledig scherm') : text('Enter full screen','Volledig scherm'));
    back.textContent=text('← Back to the map','← Terug naar de kaart');
    card.querySelector('[data-map-prev]').setAttribute('aria-label',text('Previous place','Vorige plek'));
    card.querySelector('[data-map-next]').setAttribute('aria-label',text('Next place','Volgende plek'));
    renderCard();
  }

  function spotlight() {
    if(!active)return;
    const place=data[active];
    stage.style.setProperty('--map-focus-x',`${place.x*world.clientWidth-viewport.scrollLeft}px`);
    stage.style.setProperty('--map-focus-y',`${place.y*world.clientHeight-viewport.scrollTop}px`);
    stage.style.setProperty('--map-focus-radius',`${Math.max(115,Math.min(190,viewport.clientWidth*.28))}px`);
  }

  // Move and zoom together from the currently painted frame, including interrupted moves.
  function camera(nextZoom, point, target, animate = true) {
    const before = world.getBoundingClientRect();
    animation?.cancel();
    zoom = Math.max(1, Math.min(3, nextZoom));
    measuredWidth=viewport.clientWidth;measuredHeight=viewport.clientHeight;
    baseWidth = Math.max(measuredWidth, measuredHeight * mapAspect);
    const width = baseWidth * zoom;
    world.style.width = `${width}px`;
    viewport.scrollLeft = point.x * width - target.x;
    viewport.scrollTop = point.y * width / mapAspect - target.y;
    const after = world.getBoundingClientRect();
    if (animate && baseWidth && !reducedMotion.matches && before.width) {
      animation = world.animate([
        {transform:`translate(${before.left-after.left}px,${before.top-after.top}px) scale(${before.width/after.width})`},
        {transform:'none'}
      ], {duration:450,easing:'cubic-bezier(.22,.75,.2,1)'});
    }
    zoomOut.disabled = zoom <= 1.001;
    zoomIn.disabled = zoom >= 2.999;
    spotlight();
  }

  function targetForCard() {
    return {x:viewport.clientWidth*.5,y:viewport.clientHeight*.48};
  }

  function focusPlace(id, nextZoom = zoom, animate = true) {
    camera(nextZoom,data[id],targetForCard(),animate);
  }

  function scrollToSection(target, immediate = false) {
    if (window.veluweSmoothScroll) window.veluweSmoothScroll.scrollTo(target, {immediate});
    else target.scrollIntoView({block:'start',behavior:immediate||reducedMotion.matches?'instant':'smooth'});
  }

  function selectPlace(id, source) {
    if (!data[id]) return;
    if(!active)overview={zoom,x:(viewport.scrollLeft+viewport.clientWidth/2)/world.clientWidth,y:(viewport.scrollTop+viewport.clientHeight/2)/world.clientHeight};
    active = id;
    cardContent.scrollTop = 0;
    cardCopy.scrollTop = 0;
    opener = source || markers.find(marker => marker.dataset.mapPoint === id);
    picker.value = id;
    markers.forEach(marker => {marker.setAttribute('aria-expanded',String(marker.dataset.mapPoint===id));marker.tabIndex=-1;marker.setAttribute('aria-hidden','true');});
    renderCard();
    card.hidden = false;
    stage.classList.add('has-card'); back.hidden=false;root.classList.add('is-area-map-focused');
    for(const item of document.querySelectorAll('.woodland-controls,.woodland-home')){if(!chromeState.has(item))chromeState.set(item,item.inert);item.inert=true;}
    if (document.fullscreenElement !== stage) scrollToSection(stage,true);
    focusPlace(id,Math.max(zoom,2.05));
    status.textContent = data[id][language()][0];
    card.focus({preventScroll:true});
  }

  function closeCard(restoreFocus = true, restoreView = true) {
    const hadSelection=Boolean(active);
    card.hidden = true;
    stage.classList.remove('has-card');back.hidden=true;root.classList.remove('is-area-map-focused');
    for(const [item,inert] of chromeState)item.inert=inert;chromeState.clear();
    markers.forEach(marker => {marker.setAttribute('aria-expanded','false');marker.tabIndex=0;marker.removeAttribute('aria-hidden');});
    active = null;
    picker.value = '';
    status.textContent = '';
    if(hadSelection && restoreView && overview)camera(overview.zoom,overview,{x:viewport.clientWidth/2,y:viewport.clientHeight/2});
    if (restoreFocus) opener?.focus({preventScroll:true});
  }

  function reset(animate = true) {
    closeCard(false,false);
    camera(1,{x:phone.matches ? (data[document.body.dataset.cabin]?.x || .45) : .5,y:.5},{x:viewport.clientWidth/2,y:viewport.clientHeight/2},animate);
  }

  function zoomBy(amount) {
    const next = Math.max(1,Math.min(3,zoom+amount));
    if (active) camera(next,data[active],targetForCard());
    else camera(next,{x:(viewport.scrollLeft+viewport.clientWidth/2)/world.clientWidth,y:(viewport.scrollTop+viewport.clientHeight/2)/world.clientHeight},{x:viewport.clientWidth/2,y:viewport.clientHeight/2});
  }

  markers.forEach(marker => marker.addEventListener('click', () => selectPlace(marker.dataset.mapPoint,marker)));
  picker.addEventListener('change', () => { if (picker.value) selectPlace(picker.value,picker); });
  close.addEventListener('click', () => closeCard());
  back.addEventListener('click',()=>closeCard());
  const placeIds=Object.keys(data);
  card.querySelector('[data-map-prev]').addEventListener('click',()=>selectPlace(placeIds[(placeIds.indexOf(active)+placeIds.length-1)%placeIds.length],opener));
  card.querySelector('[data-map-next]').addEventListener('click',()=>selectPlace(placeIds[(placeIds.indexOf(active)+1)%placeIds.length],opener));
  viewport.addEventListener('scroll',spotlight,{passive:true});
  stage.addEventListener('keydown', event => { if (event.key === 'Escape' && active) { event.preventDefault(); closeCard(); } });
  viewport.addEventListener('keydown', event => {
    if (event.target !== viewport || document.fullscreenElement === stage || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();animation?.finish();
      viewport.scrollLeft += event.key === 'ArrowLeft' ? -80 : 80;
      return;
    }
    const amount={ArrowDown:80,ArrowUp:-80,PageDown:innerHeight*.85,PageUp:-innerHeight*.85,' ':innerHeight*.85*(event.shiftKey?-1:1)}[event.key];
    const target=event.key==='Home'?0:event.key==='End'?document.documentElement.scrollHeight-innerHeight:amount===undefined?null:scrollY+amount;
    if (target===null) return;
    event.preventDefault();
    if (window.veluweSmoothScroll) window.veluweSmoothScroll.scrollTo(target);
    else window.scrollTo({top:target,behavior:reducedMotion.matches?'instant':'smooth'});
  });
  zoomOut.addEventListener('click', () => zoomBy(-.35));
  zoomIn.addEventListener('click', () => zoomBy(.35));
  section.querySelector('[data-map-zoom="fit"]').addEventListener('click', () => reset());
  cardLook.addEventListener('click', () => { if (active) { focusPlace(active,Math.min(3,zoom+.55)); viewport.focus({preventScroll:true}); } });

  cardLink.addEventListener('click', async event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (document.fullscreenElement === stage) {
      event.preventDefault(); event.stopPropagation();
      await document.exitFullscreen();
      cardLink.click();
      return;
    }
    if (cardLink.getAttribute('href') === '#huisje') {
      event.preventDefault();
      closeCard(false);
      scrollToSection(document.querySelector('#huisje'),reducedMotion.matches);
    }
  });

  // Mouse/pen can grab in both directions. On touch, vertical swipes belong
  // to the page and horizontal swipes pan the embedded map. Full screen is native.
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button,a,select')) return;
    const touch = event.pointerType === 'touch';
    if (touch && document.fullscreenElement === stage) return;
    animation?.finish();
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop,touch,started:!touch};
    if (!touch) {
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
      event.preventDefault();
    }
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if (!drag.started) {
      if (Math.hypot(dx,dy)<8) return;
      if (Math.abs(dy)>=Math.abs(dx)) {drag=null;return;}
      drag.started=true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    pendingPan={left:drag.left-dx,top:drag.touch?drag.top:drag.top-dy};
    if(!panFrame)panFrame=requestAnimationFrame(flushPan);
  });
  function stopDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    flushPan();drag = null;
    viewport.classList.remove('is-dragging');
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
  }
  viewport.addEventListener('pointerup',stopDrag);
  viewport.addEventListener('pointercancel',stopDrag);
  viewport.addEventListener('lostpointercapture',event=>{
    // Touch starts with implicit capture on the child canvas. Transferring it
    // to the viewport must not let the child's bubbling event cancel the drag.
    if(event.target===viewport&&!viewport.hasPointerCapture(event.pointerId))stopDrag(event);
  });

  fullscreen.hidden = !stage.requestFullscreen || !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === stage) await document.exitFullscreen();
      else await stage.requestFullscreen();
    } catch (_) { status.textContent = text('This map already fills your screen.','Deze kaart vult je scherm al.'); }
  });
  document.addEventListener('fullscreenchange',translate);
  document.addEventListener('veluwe:language-change',translate);
  // History traversal may restore a select value after startup; keep it in step with the card.
  addEventListener('pageshow', () => requestAnimationFrame(() => { picker.value = active || ''; }));
  new ResizeObserver(() => {
    if(viewport.clientWidth===measuredWidth&&viewport.clientHeight===measuredHeight)return;
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      if (active) focusPlace(active,zoom,false);
      else camera(zoom,{x:phone.matches ? (data[document.body.dataset.cabin]?.x || .45) : .5,y:.5},{x:viewport.clientWidth/2,y:viewport.clientHeight/2},false);
    });
  }).observe(viewport);
  addEventListener('veluwe:page-retired',()=>{closeCard(false,false);flushPan();cancelAnimationFrame(resizeFrame);animation?.cancel();});
  if (mapVideo) {
    let visible = false, retired = false, pending = false;
    let retryTimer = 0, watchTimer = 0, playRevision = 0, reloads = 0;
    let lastTime = -1, lastProgress = performance.now();
    mapVideo.muted = true;
    mapVideo.playsInline = true;
    mapVideo.loop = true;
    const canPlay = () => visible && !retired && !document.hidden && !reducedMotion.matches;
    const loadVideo = () => {
      if (mapVideo.hasAttribute('src')) return;
      mapVideo.preload = 'auto';
      mapVideo.src = mapVideo.dataset.src;
      mapVideo.load();
    };
    function retrySoon() {
      if (!canPlay() || retryTimer) return;
      retryTimer = setTimeout(() => {retryTimer = 0;syncVideo();}, 300);
    }
    function reloadVideo() {
      // A stalled decoder/network request gets a bounded fresh attempt.
      // Ordinary pauses and loop boundaries never reload the clip.
      if (reloads >= 2) return;
      reloads++;
      playRevision++;pending = false;
      lastProgress = performance.now();
      delete mapVideo.dataset.ready;
      mapVideo.load();
      retrySoon();
    }
    function watchProgress() {
      if (!canPlay()) return;
      if (Math.abs(mapVideo.currentTime - lastTime) > .01) {
        lastTime = mapVideo.currentTime;lastProgress = performance.now();reloads = 0;
      } else if (performance.now() - lastProgress > 6000) reloadVideo();
      syncVideo();
    }
    function syncVideo() {
      if (!canPlay()) {
        clearTimeout(retryTimer);retryTimer = 0;
        clearInterval(watchTimer);watchTimer = 0;
        // Invalidate an outstanding play promise before pausing it.
        playRevision++;pending = false;
        mapVideo.pause();
        return;
      }
      loadVideo();
      if (!watchTimer) {
        lastTime = mapVideo.currentTime;lastProgress = performance.now();
        watchTimer = setInterval(watchProgress, 1500);
      }
      if (mapVideo.paused && !pending) {
        const revision = ++playRevision;
        pending = true;
        mapVideo.play().then(() => {
          if (!canPlay()) mapVideo.pause();
        }).catch(() => {}).finally(() => {
          if (revision !== playRevision) return;
          pending = false;
          if (canPlay() && mapVideo.paused) retrySoon();
        });
      }
    }
    mapVideo.addEventListener('loadeddata', () => {mapVideo.dataset.ready = 'true';syncVideo();});
    mapVideo.addEventListener('canplay', syncVideo);
    mapVideo.addEventListener('playing', () => {
      mapVideo.dataset.ready = 'true';lastProgress = performance.now();
    });
    mapVideo.addEventListener('pause', retrySoon);
    mapVideo.addEventListener('ended', () => {
      if (canPlay()) {mapVideo.currentTime = 0;syncVideo();}
    });
    mapVideo.addEventListener('error', () => {
      delete mapVideo.dataset.ready;
      if (canPlay()) reloadVideo();
    });
    const preload = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting) || reducedMotion.matches) return;
      loadVideo();preload.disconnect();
    }, {rootMargin:'500px'});
    preload.observe(stage);
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      syncVideo();
    }).observe(stage);
    reducedMotion.addEventListener('change', syncVideo);
    document.addEventListener('visibilitychange', syncVideo);
    // User input also retries autoplay if the browser previously blocked it.
    stage.addEventListener('pointerdown', syncVideo, {passive:true});
    stage.addEventListener('keydown', syncVideo);
    addEventListener('focus', syncVideo);
    addEventListener('online', () => {reloads = 0;if(canPlay() && mapVideo.error)reloadVideo();else syncVideo();});
    addEventListener('veluwe:page-retired', () => {retired = true;preload.disconnect();syncVideo();});
    addEventListener('pagehide', () => {retired = true;syncVideo();});
    addEventListener('pageshow', () => {retired = false;syncVideo();});
  }
  translate();
  reset(false);
})();
