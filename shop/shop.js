(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const body = document.body;
  const wideControls = $('#wideControls');
  const conversation = $('#conversation');
  const replies = $('#replies');
  const text = $('#dialogueText');
  const announcement = $('#dialogueAnnouncement');
  const reward = $('#reward');
  const loadStatus = $('#loadStatus');
  const inventory = window.veluweShopInventory;
  const arcadeView = $('#arcadeView');
  const arcadeCamera = $('#arcadeCamera');
  const arcadeImages = [...document.querySelectorAll('[data-arcade-image]')];
  let arcadeActive = false, arcadeEntering = false, arcadeOperation = 0;
  let arcadeOpener = null;
  function frameArcade() {
    const viewport = document.querySelector('.shop').getBoundingClientRect();
    const cover = Math.max(viewport.width / 1536, viewport.height / 1024);
    // Move closer on desktop while keeping both painted controls reachable on phones.
    const scale = Math.max(cover, Math.min(cover * 1.34, (viewport.width - 24) / 430));
    const x=Math.max(viewport.width-1536*scale,Math.min(0,viewport.width/2-768*scale));
    const y=Math.max(viewport.height-1024*scale,Math.min(0,viewport.height*.48-470*scale));
    arcadeCamera.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    document.querySelector('.shop').style.setProperty('--arcade-camera-transform', arcadeCamera.style.transform);
  }
  function prepareArcade() {
    arcadeImages.forEach(image => { if(image.dataset.arcadeSrc) image.src=image.dataset.arcadeSrc; });
    return Promise.all([...arcadeImages.map(imageReady), window.veluweBerryRun?.prepare()]);
  }
  for(const trigger of document.querySelectorAll('[data-open-arcade]'))for(const event of ['pointerenter','focusin','pointerdown']) {
    trigger.addEventListener(event,()=>{if(!retired)prepareArcade().catch(()=>{});},{passive:true});
  }
  async function openArcade(event) {
    if (document.documentElement.dataset.theme === 'night') return;
    if (arcadeActive || arcadeEntering || entering) return;
    if (active) leave();
    arcadeOpener = event?.currentTarget || $('.arcade-hotspot');
    arcadeEntering = true;
    const operation = ++arcadeOperation;
    document.querySelectorAll('[data-open-arcade]').forEach(button => { button.disabled = true; });
    try {
      await prepareArcade();
      if (retired || operation !== arcadeOperation || document.documentElement.dataset.theme === 'night') return;
      frameArcade(); syncArcadeAccess(); arcadeActive = true; arcadeEntering = false;
      body.dataset.view = 'arcade';
      wideControls.inert = true; wideControls.style.opacity = '0'; wideControls.style.pointerEvents = 'none';
      arcadeView.hidden = false; arcadeView.inert = false;
      document.querySelectorAll('[data-open-arcade]').forEach(button => button.setAttribute('aria-expanded', 'true'));
      $('#leaveArcade').focus({preventScroll:true});
      setTimeout(() => { if (arcadeActive && operation === arcadeOperation) wideControls.hidden = true; }, reducedMotion.matches ? 0 : 750);
    } catch (_) {
      loadStatus.textContent = rootLanguage() === 'en' ? 'The games corner could not load. Please try again.' : 'De speelhoek kon niet laden. Probeer het opnieuw.';
      loadStatus.hidden = false;
      arcadeEntering = false;
    } finally {
      document.querySelectorAll('[data-open-arcade]').forEach(button => { button.disabled = false; });
    }
  }
  function rootLanguage() { return document.documentElement.lang.startsWith('en') ? 'en' : 'nl'; }
  function syncArcadeAccess() {
    const unlocked = inventory.state.arcadeUnlocked;
    const access = $('#arcadeAccess');
    access.dataset.unlocked = String(unlocked);
    arcadeView.dataset.arcadeUnlocked = String(unlocked);
    $('#arcadeAccessText').textContent = window.veluweI18n?.t(unlocked ? 'Klaar om te spelen' : 'Zoek een gouden munt') ?? (unlocked ? 'Klaar om te spelen' : 'Zoek een gouden munt');
    $('#arcadeAccessCoin').hidden = !unlocked;
    $('#askFoxForCoin').hidden = unlocked;
  }
  document.addEventListener('veluwe:inventory-change', syncArcadeAccess);
  document.addEventListener('veluwe:language-change', syncArcadeAccess);
  $('#askFoxForCoin').addEventListener('click', () => enter({currentTarget: $('.fox-hotspot')}));
  syncArcadeAccess();

  function leaveArcade({restoreFocus = true} = {}) {
    if (!arcadeActive && !arcadeEntering) return;
    ++arcadeOperation; arcadeActive = false; arcadeEntering = false;
    body.dataset.view = 'wide';
    arcadeView.inert = true; arcadeView.hidden = true;
    wideControls.hidden = false; wideControls.inert = false;
    wideControls.style.opacity = '1'; wideControls.style.pointerEvents = '';
    document.querySelectorAll('[data-open-arcade]').forEach(button => { button.disabled = false; button.setAttribute('aria-expanded', 'false'); });
    if (restoreFocus && arcadeOpener?.isConnected) arcadeOpener.focus({preventScroll:true});
  }
  document.querySelectorAll('[data-open-arcade]').forEach(button => button.addEventListener('click', openArcade));
  document.addEventListener('veluwe:resume-arcade', () => openArcade({currentTarget: $('.arcade-hotspot')}));
  $('#leaveArcade').addEventListener('click', () => leaveArcade());
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (arcadeActive || arcadeEntering) && !document.querySelector('dialog[open]')) { event.preventDefault(); leaveArcade(); }
  });
  new ResizeObserver(frameArcade).observe(document.querySelector('.shop'));
  frameArcade();
  const reducedMotion = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const poses = new Map([...document.querySelectorAll('[data-emotion]')].map(image => [image.dataset.emotion, image]));
  const moodLabels = { neutral: 'Een tikje wantrouwig', happy: 'Je hebt hem mee', mad: 'Niet onder de indruk', laughing: 'Dat lachje zegt genoeg', surprised: 'Nu heeft hij interesse' };
  const dialogue = window.veluweShopDialogue;
  const facts = dialogue.facts;
  let currentSpeech = null;
  let missionDialogue = false;
  let checkoutMode = false, checkoutReceipt = null;
  let active = false, retired = false;
  let entering = false, entryOperation = 0;
  let generation = 0;
  let typeTimer = 0;
  let fullText = '';
  let opener = null;
  let affinity = 0;
  let rewarded = inventory.state.coinClaimed;
  let factIndex = 0;
  let emotion = 'neutral';
  const earned = new Set();
  const imageReady = image => image.decode().catch(() => {
    if (image.complete && image.naturalWidth) return;
    throw new Error('Afbeelding kon niet worden geladen.');
  });
  const emoteLayer = $('#merchantEmotes');
  const emoteSources = {"happy": "/assets/performance-lossless/shop-02-happy-heart.webp", "laughing": "/assets/performance-lossless/shop-03-laughing-rays.webp", "surprised": "/assets/performance-lossless/shop-04-surprised-exclamation-orange.webp", "neutral": "/assets/performance-lossless/shop-05-suspicious-question-orange.webp", "mad": "/assets/performance-lossless/shop-01-angry-mark.webp"};
  const emoteImages = new Map(Object.entries(emoteSources).map(([mood, src]) => {
    const image = new Image(); image.dataset.shopSrc = src; image.alt = ''; image.draggable = false;
    return [mood, image];
  }));
  function showEmotes(mood) {
    const image = emoteImages.get(mood);
    emoteLayer.dataset.mood = mood;
    // Fresh nodes replay the brief effect even for two consecutive lines in one mood.
    emoteLayer.replaceChildren(...['temple', 'left', 'cheek'].map(position => {
      const mark = document.createElement('span');
      mark.className = `merchant-emote merchant-emote--${position}`;
      mark.append(image.cloneNode());
      return mark;
    }));
  }
  let essentials = null, conversationRelease=0;
  function scheduleConversationRelease(){
    clearTimeout(conversationRelease);
    if(retired)return;
    conversationRelease=setTimeout(()=>{
      if(retired||active||entering)return;
      document.querySelectorAll('[data-shop-src]').forEach(image=>image.removeAttribute('src'));
      emoteImages.forEach(image=>image.removeAttribute('src'));essentials=null;
    },30000);
  }
  function prepareConversation() {
    clearTimeout(conversationRelease);
    if (essentials) {if(!active&&!entering)scheduleConversationRelease();return essentials;}
    for (const image of [...document.querySelectorAll('[data-shop-src]'), ...emoteImages.values()]) {
      image.src = image.dataset.shopSrc;
    }
    // The camera only moves after its full-resolution foreground is decoded.
    // Expressions and emotes warm together so dialogue keeps its original timing.
    poses.forEach(image => imageReady(image).catch(() => {}));
    emoteImages.forEach(image => imageReady(image).catch(() => {}));
    essentials = Promise.all([...document.querySelectorAll('[data-essential]')].map(imageReady))
      .then(()=>{if(!active&&!entering)scheduleConversationRelease();})
      .catch(error => { essentials = null; throw error; });
    return essentials;
  }
  for (const button of document.querySelectorAll('[data-start], #askFoxForCoin')) {
    for (const event of ['pointerenter', 'focusin', 'pointerdown']) {
      button.addEventListener(event, () => { if (!retired) prepareConversation().catch(() => {}); }, {passive:true});
    }
  }

  const option = (label, action) => ({ label, action });
  function kindness(key, amount = 1) {
    if (earned.has(key)) return;
    earned.add(key);
    affinity = Math.min(3, affinity + amount);
  }
  async function setEmotion(next, token, gift = false) {
    const image = poses.get(next);
    try { await imageReady(image); } catch (_) { return; }
    await imageReady(emoteImages.get(next)).catch(() => {});
    if (token !== generation || !active) return;
    poses.forEach((pose, name) => pose.classList.toggle('is-active', name === next));
    emotion = next;
    body.dataset.mood = next;
    $('#moodLabel').textContent = moodLabels[next];
    showEmotes(next);
    if (gift) window.veluweShopVoice?.coin();
    else window.veluweShopVoice?.reaction(next);
  }
  function finishText() {
    clearTimeout(typeTimer);
    window.veluweShopVoice?.stop();
    text.textContent = fullText;
  }
  function typeText(value, mood) {
    window.veluweShopVoice?.stop();
    value = window.veluweI18n?.t(value) ?? value;
    clearTimeout(typeTimer);
    fullText = value;
    // Reserve the complete line's layout before revealing it character by character.
    text.style.minHeight = '0';
    text.textContent = value;
    text.style.minHeight = `${text.getBoundingClientRect().height}px`;
    text.textContent = '';
    announcement.textContent = value;
    if (reducedMotion.matches) { text.textContent = value; return; }
    const chars = Array.from(value);
    let index = 0;
    const tick = () => {
      text.textContent = chars.slice(0, ++index).join('');
      window.veluweShopVoice?.letter(chars[index - 1], mood);
      if (index < chars.length) typeTimer = setTimeout(tick, /[.!?]/.test(chars[index - 1]) ? 95 : 15);
    };
    tick();
  }
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) finishText(); });
  function paginate(lines) {
    const paragraphs = (Array.isArray(lines) ? lines : [lines]).map(line => window.veluweI18n?.t(line) ?? line);
    const pages = [];
    text.style.minHeight = '0';
    const maxHeight = parseFloat(getComputedStyle(text).lineHeight) * 4 + 1;
    const fits = value => {text.textContent = value; return text.getBoundingClientRect().height <= maxHeight;};
    for (const paragraph of paragraphs) {
      if (fits(paragraph)) {pages.push(paragraph); continue;}
      let page = '';
      for (const sentence of paragraph.split(/(?<=[.!?…])\s+/u)) {
        if (fits(page ? `${page} ${sentence}` : sentence)) {page = page ? `${page} ${sentence}` : sentence; continue;}
        if (page) {pages.push(page); page = '';}
        if (fits(sentence)) {page = sentence; continue;}
        for (const word of sentence.split(/\s+/u)) {
          const candidate = page ? `${page} ${word}` : word;
          if (page && !fits(candidate)) {pages.push(page); page = word;}
          else page = candidate;
        }
      }
      if (page) pages.push(page);
    }
    return pages;
  }
  function renderReplies(choices, focus) {
    replies.replaceChildren();
    choices.forEach((choice, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'reply fox-button' + (choice.mission ? ' reply--mission' : '');
      button.setAttribute('data-fox-button', '');
      button.dataset.foxVariant = '03';
      button.dataset.foxMotion = 'ribbon';
      button.dataset.foxIdleColor = '#0756A6';
      button.dataset.foxHoverColor = '#F4511E';
      button.dataset.foxLabel = choice.label;
      const label = document.createElement('span'); label.className = 'reply-label'; label.textContent = choice.label;
      const fallback = document.createElement('span'); fallback.className = 'fox-button__fallback'; fallback.setAttribute('aria-hidden', 'true');
      button.append(fallback, label);
      if (choice.mission) {
        button.dataset.cursor = 'hover';
        button.dataset.missionReady = String(!window.veluweMissions?.claimed);
        const icon = document.createElement('img');
        icon.className = 'mission-reply-icon'; icon.alt = ''; icon.setAttribute('aria-hidden', 'true');
        icon.width = icon.height = 57; icon.draggable = false;
        icon.src = '/assets/missions/' + (window.veluweMissions?.claimed ? 'icon-prize-claimed' : 'icon-prize-ready') + '.webp';
        button.append(icon);
      }
      button.addEventListener('click', () => {finishText(); choice.action();});
      replies.append(button);
    });
    window.veluwePaintedButtons?.enhanceAll?.(replies);
    if (focus) replies.firstElementChild?.focus({preventScroll: true});
  }
  function say({mood = 'neutral', line, choices, gift = false}, focus = true) {
    const token = ++generation;
    let pages = paginate(line), page = 0, giftDelivered = false;
    function showPage(index, withEmotion = false, moveFocus = true) {
      if (token !== generation || !active) return;
      page = Math.min(index, pages.length - 1);
      const last = page === pages.length - 1;
      typeText(pages[page], mood);
      let newCoin = false;
      if (last && gift && !giftDelivered) {
        newCoin = inventory.grantArcadeCoin();
        giftDelivered = newCoin;
        rewarded = inventory.state.coinClaimed;
      }
      reward.hidden = !(last && giftDelivered);
      conversation.dataset.dialoguePage = String(page + 1);
      conversation.dataset.dialoguePages = String(pages.length);
      if (withEmotion) setEmotion(mood, token, newCoin);
      else if (newCoin) window.veluweShopVoice?.coin();
      renderReplies(last ? choices : [option('Go on…', () => showPage(page + 1))], moveFocus);
    }
    currentSpeech = () => {pages = paginate(line); showPage(page, false, false);};
    showPage(0, true, focus);
  }
  document.addEventListener('veluwe:language-change', () => {
    if (active) { if (missionDialogue) missionCongratulations(false); else if (checkoutMode) checkout(); else if (checkoutReceipt) receipt(checkoutReceipt); else currentSpeech?.(); }
  });
  window.addEventListener('resize', () => {if (active) currentSpeech?.();});
  function scene(name, choices, extra = {}) {
    say({...dialogue.scenes[name], choices, ...extra});
  }
  function missionCongratulations(focus = true) {
    const missions=window.veluweMissions;
    if(!missions?.ready){welcome();return;}
    missionDialogue=true;
    say({mood:'happy',line:checkoutText(
      'You did it! A warm fire after dark, a champion’s berry, a rustling oak and the woods explored by day and night. Congratulations, friend of the woods. I have something for you!',
      'Het is je gelukt! Een warm vuur in de nacht, een kampioensbes, een ritselende eik en het bos overdag én ’s nachts ontdekt. Gefeliciteerd, vriend van het bos. Ik heb iets voor je!'),
      choices:[{...option(checkoutText('Woodland award','Bosonderscheiding'),()=>missions.claim(document.activeElement)),mission:true},option(checkoutText('Back to our chat','Terug naar ons praatje'),welcome)]},focus);
  }
  function welcome() {
    missionDialogue=false;
    const choices = [option('Even kijken', leave), option('Een praatje', topics), option('Een spelletje', openArcade)];
    if(window.veluweMissions?.ready)choices.unshift({...option(checkoutText('Woodland award','Bosonderscheiding'),missionCongratulations),mission:true});
    if (window.veluweMerch?.state.bag.length) choices.unshift(option(checkoutText('Check out my bag','Mijn tas afrekenen'), checkout));
    scene('welcome', choices);
  }
  function checkoutText(en, nl) { return rootLanguage() === 'en' ? en : nl; }
  function checkout() {
    const merch = window.veluweMerch, bill = merch?.quote();
    checkoutReceipt = null; checkoutMode = true;
    if (!bill?.ids.length) {
      say({mood:'neutral', line:checkoutText('Your bag is still empty. Find something you like on my shelves.','Je tas is nog leeg. Zoek iets moois op mijn planken.'), choices:[option(checkoutText('Back to the shop','Terug naar de winkel'),leave)]});
      return;
    }
    const amount = merch.format(bill.total), count = bill.ids.length;
    const line = checkoutText(
      `${count} woodland ${count === 1 ? 'treasure' : 'treasures'}. ${bill.discount ? 'Your Berry Run reward takes 10% off. ' : ''}That comes to ${amount}. Shall I wrap it up?`,
      `${count} ${count === 1 ? 'bosschat' : 'bosschatten'}. ${bill.discount ? 'Je Berry Run-beloning geeft 10% korting. ' : ''}Dat wordt ${amount}. Zal ik het inpakken?`);
    say({mood:'happy', line, choices:[
      option(checkoutText('Wrap it up · demo','Inpakken · demo'), () => {
        if (document.documentElement.dataset.theme === 'night') return;
        checkoutMode = false;
        const result = merch.purchase(bill.key);
        if (result) receipt(result); else checkout();
      }),
      option(checkoutText('Review my bag','Mijn tas bekijken'), () => merch.openBag()),
      option(checkoutText('Keep looking','Verder rondkijken'),leave)
    ]});
  }
  function receipt(bill) {
    checkoutMode = false; checkoutReceipt = bill;
    const amount = window.veluweMerch.format(bill.total);
    say({mood:'happy',line:checkoutText(
      `All packed! ${bill.discount ? 'Your 10% Berry Run discount is included. ' : ''}Total: ${amount}. This is a demo order; no payment was taken. Enjoy your little piece of the woods.`,
      `Alles ingepakt! ${bill.discount ? 'Je 10% Berry Run-korting is verrekend. ' : ''}Totaal: ${amount}. Dit is een demobestelling; er is niets afgeschreven. Veel plezier met je stukje bos.`),
      choices:[option(checkoutText('Thank you, fox','Dank je, vos'),leave),option(checkoutText('A little chat','Even een praatje'),()=>{checkoutReceipt=null;topics();})]});
  }
  async function startCheckout() {
    if (document.documentElement.dataset.theme === 'night' || retired) return;
    await enter({currentTarget:document.querySelector('[data-start]')});
    if (active) checkout();
  }
  document.addEventListener('veluwe:merch-change', () => {if (active && checkoutMode) checkout();});
  function topics() {
    scene('topics', [option('Mooie winkel', compliment), option('Een natuurweetje', tellFact), option('Vos-tastisch', joke), option('Geef me een gouden munt', demand)]);
  }
  function compliment() {
    const repeated = earned.has('compliment');
    kindness('compliment');
    scene(repeated ? 'complimentAgain' : 'compliment', [
      option('Over de heide', () => {factIndex = 1; tellFact();}), option('Vos-tastisch', joke), option('Een munt voor de arcade?', askCoin)
    ]);
  }
  function joke() {
    const repeated = earned.has('joke');
    kindness('joke');
    scene(repeated ? 'jokeAgain' : 'joke', [
      option('Ons geheim', () => {
        kindness('secret');
        scene('secret', [option('Dat is aardig', askCoin), option('Een weetje', tellFact)]);
      }),
      option('Nog een verhaal', tellFact), option('Mag ik een gouden munt?', askCoin)
    ]);
  }
  function demand() {
    kindness('rude', -1);
    scene('demand', [option('Sorry, bromvos', apologise), option('Een verhaal dan?', tellFact), option('Opnieuw', reset)]);
  }
  function apologise() {
    affinity = Math.max(1, affinity);
    earned.add('apology');
    scene('apology', [option('Mooie winkel', compliment), option('Vos-tastisch', joke), option('Een natuurweetje', tellFact)]);
  }
  function factChoices(fact, withFollowup = true) {
    return [
      withFollowup ? option(fact.followupLabel, () => {
        kindness('curiosity');
        say({mood: 'happy', line: fact.followupLine, choices: factChoices(fact, false)});
      }) : option('Goed om te weten', () => {
        kindness('nature');
        scene('natureThanks', [option('Dank je', askCoin), option('Nog een weetje', tellFact), option('Een munt voor de arcade?', askCoin)]);
      }),
      option('Nog een weetje', tellFact), option('Een gouden munt?', askCoin)
    ];
  }
  function tellFact() {
    const fact = facts[factIndex++ % facts.length];
    say({mood: fact.mood, line: fact.line, choices: factChoices(fact)});
  }
  function askCoin() {
    if (inventory.state.coinClaimed) {
      rewarded = true;
      scene('alreadyCoin', [option('Naar de arcade', openArcade), option('Nog een weetje', tellFact), option('Even rondkijken', leave)]);
    } else if (affinity >= 2) {
      scene('coin', [
        option('Naar de arcade', openArcade),
        option('Dank je, bromvos', () => scene('coinThanks', [option('Naar de arcade', openArcade), option('Nog een weetje', tellFact), option('Even rondkijken', leave)])),
        option('Nog een weetje', tellFact)
      ], {gift: true});
    } else {
      scene('notYet', [option('Mooie winkel', compliment), option('Een vossengrap', joke), option('Een natuurweetje', tellFact)]);
    }
  }
  function reset() {
    checkoutMode = false; checkoutReceipt = null;
    affinity = 0; rewarded = inventory.state.coinClaimed; factIndex = 0; earned.clear();
    welcome();
  }
  async function enter(event) {
    if (document.documentElement.dataset.theme === 'night') return;
    if (arcadeActive || arcadeEntering) leaveArcade({restoreFocus:false});
    if (active || entering) return;
    entering = true; const operation = ++entryOperation;
    window.veluweShopVoice?.prepare();
    opener = event?.currentTarget || $('[data-start]');
    document.querySelectorAll('[data-start]').forEach(button => { button.disabled = true; });
    loadStatus.textContent = 'De winkelier komt zo bij je…'; loadStatus.hidden = false;
    try {
      await prepareConversation();
      await window.veluweMissionsReady;
      if (retired || operation !== entryOperation || document.documentElement.dataset.theme === 'night') return;
      active = true; entering = false;
      body.dataset.view = 'close';
      wideControls.inert = true;
      wideControls.style.opacity = '0';
      wideControls.style.pointerEvents = 'none';
      conversation.hidden = false; conversation.inert = false;
      reset();
      requestAnimationFrame(() => { conversation.classList.add('is-open'); });
      setTimeout(() => { if (active) wideControls.hidden = true; }, reducedMotion.matches ? 0 : 750);
    } catch (_) {
      loadStatus.textContent = 'Het beeld kon niet laden. Probeer de pagina opnieuw te openen.';
      entering = false;
      document.querySelectorAll('[data-start]').forEach(button => { button.disabled = false; });
      return;
    }
    loadStatus.hidden = true;
  }
  function leave() {
    if (!active) return;
    active = false; checkoutMode = false; checkoutReceipt = null; ++generation; clearTimeout(typeTimer);
    clearTimeout(conversationRelease);
    scheduleConversationRelease();
    window.veluweShopVoice?.stop();
    emoteLayer.replaceChildren();
    conversation.inert = true; conversation.hidden = true;
    body.dataset.view = 'wide';
    wideControls.hidden = false; wideControls.inert = false;
    wideControls.style.opacity = '1'; wideControls.style.pointerEvents = '';
    document.querySelectorAll('[data-start]').forEach(button => { button.disabled = false; });
    opener?.focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-start]').forEach(button => button.addEventListener('click', enter));
  $('#leaveConversation').addEventListener('click', leave);
  $('#restartConversation')?.addEventListener('click', reset);
  text.addEventListener('click', finishText);
  document.addEventListener('keydown', event => {
    if (!active || document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape') { event.preventDefault(); leave(); }
    else if (event.code === 'Space' && event.target === body) { event.preventDefault(); finishText(); }
  });
  const nightView = $('#shopNight');
  function syncShopHours() {
    const closed = document.documentElement.dataset.theme === 'night';
    const wasClosed = body.dataset.shopClosed === 'true';
    body.dataset.shopClosed = String(closed);
    nightView.hidden = !closed; nightView.inert = !closed;
    if (closed) {
      ++entryOperation; entering = false;
      leaveArcade({restoreFocus:false});
      if (active) leave();
      window.veluweShopVoice?.stop();
      loadStatus.hidden = true;
      document.querySelectorAll('[data-start]').forEach(button => { button.disabled = false; });
      wideControls.inert = true;
      if (!wasClosed && !document.activeElement?.closest('.woodland-controls, .woodland-menu')) {
        nightView.querySelector('a').focus({preventScroll:true});
      }
    } else if (wasClosed) {
      wideControls.hidden = false;
      wideControls.inert = body.dataset.view !== 'wide';
    }
    const english = document.documentElement.lang.startsWith('en');
    const language = english ? 'en' : 'nl';
    const desktopArt = '/assets/shop-night/closed-desktop-' + language + '-v1.webp';
    const mobileArt = '/assets/shop-night/closed-mobile-' + language + '-v1.webp';
    const nightImage = $('#shopNightImage'), mobileSource = $('#shopNightMobile');
    if (nightImage.getAttribute('src') !== desktopArt) nightImage.src = desktopArt;
    if (mobileSource.getAttribute('srcset') !== mobileArt) mobileSource.srcset = mobileArt;
    nightImage.alt = english ? 'Two closed blue doors, with the quiet shop visible through the small windows.' : 'Twee gesloten blauwe deuren, met de stille winkel zichtbaar door de kleine raampjes.';
    $('#shopNightTitle').textContent = english ? 'We are closed during the night.' : "Wij zijn 's nachts gesloten.";
    $('#shopNightOutside .shop-night__outside-label').textContent = english ? 'Back outside →' : 'Weer naar buiten →';
  }
  new MutationObserver(syncShopHours).observe(document.documentElement, {attributes:true,attributeFilter:['data-theme']});
  document.addEventListener('veluwe:language-change', syncShopHours);
  syncShopHours();
  addEventListener('veluwe:page-retired', () => {
    retired = true; ++entryOperation; ++arcadeOperation; ++generation;
    clearTimeout(typeTimer);clearTimeout(conversationRelease); window.veluweShopVoice?.stop();
    emoteLayer.replaceChildren();
    emoteImages.forEach(image => image.removeAttribute('src'));
    document.querySelectorAll('.shop-art img, .shop-night img, .shop-night source, .berry-shelf__painting')
      .forEach(image => { image.removeAttribute('src'); image.removeAttribute('srcset'); });
  }, {once:true});
  // Shared checkout entry plus the local prototype's inspection state.
  window.veluweShop = { startCheckout, get state() { return { active, emotion, affinity, rewarded, factIndex, arcadeActive, inventory: inventory.state }; } };
  if(window.veluweBerrySave?.sandbox)window.veluweShop.dev=Object.freeze({openArcade:()=>openArcade(),leaveArcade:()=>leaveArcade()});
  // Direct local preview; ordinary visits keep the existing conversation flow.
  const previewMood = new URLSearchParams(location.search).get('mood');
  const previewActions = { neutral: () => {}, happy: compliment, mad: demand, laughing: joke, surprised: tellFact };
  if (Object.hasOwn(previewActions, previewMood)) {
    enter().then(() => { if (active) previewActions[previewMood](); });
  }
})();
