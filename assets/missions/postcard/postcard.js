/* A paper keepsake from the fox. Artwork and controls are separate. */
(() => {
  'use strict';
  if (window.VeluwePostcard) return;
  const assets = '/assets/missions/postcard/';
  if (!document.getElementById('veluwe-postcard-style')) {
    const style = document.createElement('link');
    style.id = 'veluwe-postcard-style'; style.rel = 'stylesheet';
    style.href = assets + 'postcard.css?v=20261102-quest-4'; document.head.append(style);
  }
  window.VeluwePostcard = Object.freeze({create(options = {}) {
    const scope = new AbortController(), signal = scope.signal;
    const on = (node, name, fn, settings = {}) => node.addEventListener(name, fn, {...settings, signal});
    const motion = window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const t = (en, nl) => (document.documentElement.lang || 'en').startsWith('nl') ? nl : en;
    const dialog = document.createElement('dialog');
    dialog.className = 'postcard-award'; dialog.id = 'woodland-postcard';
    dialog.setAttribute('translate', 'no'); dialog.setAttribute('aria-labelledby', 'postcard-title');
    dialog.innerHTML = `<button class="postcard-close" type="button" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      <section class="postcard-room is-loading">
      <header class="postcard-heading"><h2 id="postcard-title"></h2></header>
      <div class="postcard-stage" data-cursor-effects="none">
        <div class="postcard-shadow" aria-hidden="true"></div>
        <div class="postcard-tilt">
          <button class="postcard-card" type="button" aria-describedby="postcard-help">
            <span class="postcard-paper postcard-paper--one" aria-hidden="true"></span>
            <span class="postcard-paper postcard-paper--two" aria-hidden="true"></span>
            <span class="postcard-paper postcard-paper--three" aria-hidden="true"></span>
            <span class="postcard-face postcard-face--front"><img width="1536" height="1024" draggable="false" alt=""></span>
            <span class="postcard-face postcard-face--back" aria-hidden="true"><img width="1536" height="1024" draggable="false" alt=""></span>
          </button>
        </div>
        <span class="postcard-loading" aria-hidden="true"></span>
      </div>
      <nav class="postcard-actions" aria-label="Postcard controls">
        <button class="postcard-turn" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0-2 8M20 4v6h-6"/></svg><span></span></button>
        <a class="postcard-print" href="${assets}veluwe-postcard-print.pdf" download="Veluwe-postcard.pdf"></a>
      </nav>
      <p id="postcard-help" class="postcard-help"></p>
      <p class="postcard-live" role="status"></p>
    </section>`;
    document.body.append(dialog);
    const room = dialog.querySelector('.postcard-room'), stage = dialog.querySelector('.postcard-stage');
    const tilt = dialog.querySelector('.postcard-tilt'), card = dialog.querySelector('.postcard-card');
    const faces = [...dialog.querySelectorAll('.postcard-face')], images = [...dialog.querySelectorAll('.postcard-face img')];
    const turnButton = dialog.querySelector('.postcard-turn'), printLink = dialog.querySelector('.postcard-print');
    const closeButton = dialog.querySelector('.postcard-close'), live = dialog.querySelector('.postcard-live');
    const cursorParents = new Map();
    let back = false, turn = 0, drag = null, blockedClickUntil = 0;
    let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0;
    let ready = false, loading = null, closing = false, destroyed = false, opener = null;
    let entrance = null, exit = null, closeVersion = 0;
    function setLanguage() {
      room.classList.toggle('has-reduced-motion', motion.matches);
      dialog.querySelector('h2').textContent = t('Yours to keep.', 'Voor jou, om te bewaren.');
      closeButton.setAttribute('aria-label', t('Close postcard', 'Sluit de kaart'));
      turnButton.querySelector('span').textContent = t('Turn card', 'Draai de kaart');
      printLink.textContent = t('Print postcard', 'Print de kaart');
      printLink.setAttribute('aria-label', t('Download the printable postcard PDF', 'Download de printbare ansichtkaart als PDF'));
      dialog.querySelector('.postcard-actions').setAttribute('aria-label', t('Postcard controls', 'Bediening van de kaart'));
      dialog.querySelector('.postcard-loading').textContent = t('Unwrapping your postcard…', 'Je kaart wordt uitgepakt…');
      dialog.querySelector('.postcard-help').textContent = fine.matches
        ? t('Move to tilt · drag or use Turn card', 'Beweeg om te kantelen · sleep of gebruik Draai de kaart')
        : t('Swipe the card or use Turn card', 'Veeg over de kaart of gebruik Draai de kaart');
      images[0].alt = t('A painted orange fox asleep beside a moonlit woodland pond.', 'Een geschilderde oranje vos slaapt bij een vijver in het maanlicht.');
      images[1].alt = t('Well, well. You found every little adventure. I suppose you’ve earned this. Take a little of the woods with you. — The fox. All four found: fire, berry, oak leaf and fox.', 'Een handgeschreven bedankje van de vos: je hebt alle avonturen gevonden. Alle vier de stempels: vuur, bes, eikenblad en vos.');
      updateSide();
    }
    function updateSide() {
      room.dataset.side = back ? 'back' : 'front';
      card.setAttribute('aria-label', back ? images[1].alt + ' ' + t('Turn to see the sleeping fox.', 'Draai de kaart om de slapende vos te zien.') : images[0].alt + ' ' + t('Turn to read the fox’s note and see your four badges.', 'Draai de kaart voor het berichtje van de vos en je vier stempels.'));
      faces[0].setAttribute('aria-hidden', String(back)); faces[1].setAttribute('aria-hidden', String(!back));
      turnButton.setAttribute('aria-label', back ? t('Turn card to the front', 'Draai naar de voorkant') : t('Turn card to the back', 'Draai naar de achterkant'));
    }
    function drawTilt() {
      frame = 0;
      x += (targetX - x) * .16; y += (targetY - y) * .16;
      tilt.style.setProperty('--tilt-x', x.toFixed(3) + 'deg');
      tilt.style.setProperty('--tilt-y', y.toFixed(3) + 'deg');
      // The broad highlight moves with the same eased light angle as the card.
      tilt.style.setProperty('--shine-x', (38 + y * 4).toFixed(2) + '%');
      tilt.style.setProperty('--shine-y', (30 - x * 4).toFixed(2) + '%');
      tilt.style.setProperty('--shine-angle', (118 + y * 2 - x).toFixed(2) + 'deg');
      tilt.style.setProperty('--shine-opacity', (.17 + Math.min(1, (Math.abs(x) + Math.abs(y)) / 13.5) * .08).toFixed(3));
      if (Math.abs(targetX - x) + Math.abs(targetY - y) > .015 && dialog.open && !destroyed) frame = requestAnimationFrame(drawTilt);
    }
    function aim(nextX = 0, nextY = 0) {
      targetX = motion.matches ? 0 : nextX; targetY = motion.matches ? 0 : nextY;
      if (!frame && dialog.open) frame = requestAnimationFrame(drawTilt);
    }
    function mountCursor() {
      if (!dialog.open) return;
      document.querySelectorAll('.veluwe-cursor-burst,.veluwe-cursor').forEach(layer => {
        if (!cursorParents.has(layer)) cursorParents.set(layer, layer.parentElement);
        if (layer.parentElement !== dialog) dialog.append(layer);
      });
    }
    function restoreCursor() {
      for (const [layer, parent] of cursorParents) {
        if (layer.parentElement === dialog) (parent?.isConnected && !parent.closest('dialog:not([open])') ? parent : document.body).append(layer);
      }
      cursorParents.clear();
    }
    function preload() {
      if (ready) return Promise.resolve();
      if (loading) return loading;
      loading = Promise.all(images.map((image, i) => {
        image.src = assets + (i ? 'back.png' : 'front.png');
        return image.decode ? image.decode() : new Promise((resolve, reject) => {
          if (image.complete && image.naturalWidth) resolve();
          else { image.onload = resolve; image.onerror = reject; }
        });
      })).then(() => {
        ready = true; room.classList.remove('is-loading'); card.disabled = false; turnButton.disabled = false;
      }).catch(error => { loading = null; throw error; });
      return loading;
    }
    function flip(direction = 1) {
      if (!ready || closing || !dialog.open) return;
      back = !back; turn += direction * 180; card.style.setProperty('--turn', turn + 'deg');
      card.style.setProperty('--drag', '0deg'); updateSide(); aim(); options.onFlip?.();
    }
    function releaseDrag(event, cancelled = false) {
      if (!drag || event.pointerId !== drag.id) return;
      const {startX, moved, id} = drag, distance = event.clientX - startX;
      drag = null; room.classList.remove('is-dragging');
      if (card.hasPointerCapture(id)) card.releasePointerCapture(id);
      if (moved) blockedClickUntil = performance.now() + 400;
      card.style.setProperty('--drag', '0deg'); aim();
      if (!cancelled && Math.abs(distance) > Math.max(38, card.clientWidth * .09)) flip(distance < 0 ? -1 : 1);
    }
    on(card, 'pointerdown', event => {
      if (!ready || closing || event.button !== 0) return;
      drag = {id: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false};
      card.setPointerCapture(event.pointerId); room.classList.add('is-dragging');
    });
    on(window, 'pointermove', event => {
      if (drag?.id === event.pointerId) {
        const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
        if (Math.hypot(dx, dy) > 8) drag.moved = true;
        if (!motion.matches) card.style.setProperty('--drag', Math.max(-140, Math.min(140, dx / card.clientWidth * 190)) + 'deg');
        aim(Math.max(-10, Math.min(10, -dy / card.clientHeight * 18)), 0);
      } else if (card.contains(event.target) && fine.matches && !motion.matches && !closing) {
        const rect = stage.getBoundingClientRect();
        aim((.5 - (event.clientY - rect.top) / rect.height) * 12, ((event.clientX - rect.left) / rect.width - .5) * 15);
      }
    });
    on(window, 'pointerup', event => releaseDrag(event));
    on(window, 'pointercancel', event => releaseDrag(event, true));
    on(card, 'lostpointercapture', () => { if (drag) { drag = null; room.classList.remove('is-dragging'); card.style.setProperty('--drag', '0deg'); aim(); } });
    on(card, 'pointerleave', () => { if (!drag) aim(); });
    on(card, 'click', event => { if (event.detail === 0 || performance.now() >= blockedClickUntil) flip(); });
    on(turnButton, 'click', () => flip());
    on(printLink, 'click', () => { live.textContent = t('Your printable postcard PDF is downloading.', 'Je printbare ansichtkaart wordt gedownload.'); });
    function cleanup() {
      if (frame) cancelAnimationFrame(frame); frame = 0;
      entrance?.cancel(); exit?.cancel(); entrance = exit = null;
      drag = null; closing = false; room.classList.remove('is-dragging'); restoreCursor();
    }
    async function close() {
      if (!dialog.open || closing) return;
      closing = true; const version = ++closeVersion; aim();
      if (!motion.matches) {
        exit = room.animate([{opacity: 1, transform: 'translateY(0) scale(1)'}, {opacity: 0, transform: 'translateY(14px) scale(.98)'}], {duration: 190, easing: 'ease-in', fill: 'forwards'});
        try { await exit.finished; } catch (_) {}
      }
      if (dialog.open && closing && version === closeVersion) dialog.close();
    }
    on(closeButton, 'click', close);
    on(dialog, 'cancel', event => { event.preventDefault(); close(); });
    on(dialog, 'click', event => { if ((event.target === dialog || event.target === room) && performance.now() >= blockedClickUntil) close(); });
    on(dialog, 'close', () => { cleanup(); options.onClose?.(opener); });
    on(motion, 'change', () => { room.classList.toggle('has-reduced-motion', motion.matches); aim(); card.style.setProperty('--drag', '0deg'); });
    on(fine, 'change', setLanguage);
    async function open(from) {
      if (destroyed) return;
      if (dialog.open) { if (closing) { closeVersion++; exit?.cancel(); closing = false; } return; }
      opener = from || document.activeElement; back = false; turn = 0;
      x = y = targetX = targetY = 0; tilt.style.setProperty('--tilt-x', '0deg'); tilt.style.setProperty('--tilt-y', '0deg');
      ['--shine-x', '--shine-y', '--shine-angle', '--shine-opacity'].forEach(property => tilt.style.removeProperty(property));
      card.style.setProperty('--turn', '0deg'); card.style.setProperty('--drag', '0deg'); setLanguage();
      live.textContent = ''; room.classList.toggle('is-loading', !ready); card.disabled = turnButton.disabled = !ready;
      dialog.showModal(); mountCursor(); requestAnimationFrame(mountCursor);
      if (!motion.matches) entrance = stage.animate([{opacity: 0, transform: 'translateY(28px) scale(.94)'}, {opacity: 1, transform: 'translateY(-5px) scale(1.01)', offset: .72}, {opacity: 1, transform: 'translateY(0) scale(1)'}], {duration: 720, easing: 'cubic-bezier(.2,.75,.2,1)'});
      try { await preload(); } catch (_) { live.textContent = t('The postcard could not load. Close it and try again.', 'De kaart kon niet laden. Sluit de kaart en probeer het opnieuw.'); }
    }
    function destroy() {
      destroyed = true; cleanup(); scope.abort(); if (dialog.open) dialog.close(); dialog.remove();
    }
    setLanguage();
    return Object.freeze({dialog, open, close, preload, setLanguage, destroy});
  }});
})();
