(() => {
  'use strict';
  const root = document.documentElement;
  const voices = new Set();
  const pitches = {neutral: 158, happy: 177, mad: 132, laughing: 190, surprised: 183};
  let context, output, lastStart = -Infinity, reactionUntil = 0;
  let launchTimer = 0, launchEpoch = 0, retired = false;
  let volume = .65;
  try {
    const saved = localStorage.getItem('veluwe-master-volume');
    if (saved !== null && Number.isFinite(Number(saved))) volume = Math.max(0, Math.min(1, Number(saved)));
  } catch (_) {}
  const enabled = () => document.querySelector('.sound-toggle')?.getAttribute('aria-pressed') === 'true';
  const blocked = () => retired || !enabled() || document.hidden || root.classList.contains('woodland-menu-open');
  const outputVolume = () => root.dataset.audioOutput === 'silent' ? 0 : volume;
  function prepare() {
    // A saved-on preference is valid consent, but the scene context may still
    // be waiting for this first gesture. Unlock the voice in that gesture too.
    const waiting = document.querySelector('.sound-toggle')?.dataset.audioState === 'waiting-for-gesture';
    if (retired || document.hidden || root.classList.contains('woodland-menu-open') || (!enabled() && !waiting)) return;
    try {
      if (!context) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        context = new AudioContextClass();
        output = context.createGain();
        output.gain.value = outputVolume();
        output.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch (_) { /* Dialogue remains usable if audio is unavailable. */ }
  }
  function stop() {
    ++launchEpoch;
    clearTimeout(launchTimer);
    launchTimer = 0;
    lastStart = -Infinity;
    reactionUntil = 0;
    if (!context) return;
    const now = context.currentTime;
    for (const voice of voices) {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setTargetAtTime(0, now, .003);
      try { voice.oscillator.stop(now + .012); } catch (_) {}
    }
  }
  function letter(character, mood = 'neutral') {
    // Voice the writing rhythm; spaces and punctuation leave natural little gaps.
    if (!/[\p{L}\p{N}]/u.test(character) || blocked() || !volume || context?.state !== 'running') return;
    const now = context.currentTime;
    if (now - lastStart < .052) return;
    lastStart = now;
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const pitch = (pitches[mood] || pitches.neutral) * 2 ** (((character.codePointAt(0) % 9) - 4) / 24);
    const length = /[aeiouyáéíóúëïöü]/i.test(character) ? .071 : .054;
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(pitch * 1.09, now);
    oscillator.frequency.exponentialRampToValueAtTime(pitch * .94, now + length);
    filter.type = 'lowpass';
    filter.frequency.value = 1050;
    filter.Q.value = .6;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(now < reactionUntil ? .065 : .16, now + .007);
    gain.gain.exponentialRampToValueAtTime(.001, now + length);
    gain.gain.linearRampToValueAtTime(0, now + length + .006);
    oscillator.connect(filter); filter.connect(gain); gain.connect(output);
    const voice = {oscillator, gain};
    voices.add(voice);
    oscillator.onended = () => {
      voices.delete(voice);
      oscillator.disconnect(); filter.disconnect(); gain.disconnect();
    };
    oscillator.start(now);
    oscillator.stop(now + length + .009);
    const text = document.querySelector('#dialogueText');
    if (text) text.dataset.talkStarts = String(Number(text.dataset.talkStarts || 0) + 1);
  }
  function reaction(mood) {
    if (blocked() || !volume || context?.state !== 'running') return;
    // [delay, starting pitch, ending pitch, duration, level, waveform]
    // Short painted-game reactions; the chatter ducks briefly underneath them.
    const reactions = {
      happy: [[0, 440, 458, .13, .15, 'sine'], [.075, 554, 570, .16, .13, 'sine'], [.15, 660, 672, .18, .10, 'sine']],
      mad: [[0, 132, 83, .18, .19, 'triangle'], [.12, 108, 72, .19, .16, 'triangle']],
      laughing: [[0, 255, 195, .075, .16, 'triangle'], [.095, 310, 235, .075, .15, 'triangle'], [.19, 365, 275, .10, .13, 'triangle']],
      surprised: [[0, 210, 650, .18, .15, 'sine'], [.15, 760, 700, .10, .085, 'sine']],
      pickup: [[0, 660, 610, .10, .12, 'sine'], [.065, 990, 950, .18, .085, 'sine'], [.075, 1320, 1280, .12, .025, 'sine']],
      coin: [[0, 1245, 1230, .11, .13, 'sine'], [.045, 1865, 1840, .20, .095, 'sine'], [.10, 2490, 2470, .16, .05, 'sine']],
      // A quick ascending pickup, then a separate punchy launch chord.
      arcadeStart: [[0,261.63,280,.065,.11,'triangle'],[.065,329.63,350,.065,.11,'triangle'],[.13,392,420,.065,.12,'triangle'],[.195,523.25,560,.09,.12,'triangle'],[.27,659.25,790,.12,.10,'sine']],
      arcadeGo: [[0,130.81,130.81,.16,.16,'triangle'],[0,523.25,550,.21,.11,'triangle'],[.025,783.99,830,.18,.075,'sine'],[.045,1046.5,1174.66,.16,.065,'sine']],
      // An ascending arcade fanfare, resolving into a warm C-major chord.
      victory: [[0,523.25,523.25,.13,.10,'triangle'],[.12,659.25,659.25,.13,.10,'triangle'],[.24,783.99,783.99,.13,.10,'triangle'],[.36,1046.5,1046.5,.20,.10,'triangle'],[.56,1318.51,1318.51,.13,.085,'sine'],[.72,1046.5,1046.5,.50,.085,'triangle'],[.72,659.25,659.25,.50,.055,'sine'],[.72,783.99,783.99,.50,.04,'sine']],
      neutral: [[0, 225, 205, .105, .13, 'triangle'], [.135, 265, 350, .17, .12, 'triangle']]
    };
    const notes = reactions[mood];
    if (!notes) return;
    const now = context.currentTime;
    reactionUntil = now + Math.max(...notes.map(([delay, , , length]) => delay + length));
    for (const [delay, from, to, length, level, waveform] of notes) {
      const start = now + delay;
      const oscillator = context.createOscillator();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
      filter.type = 'lowpass';
      filter.frequency.value = ['arcadeStart','arcadeGo','victory'].includes(mood) ? 3500 : mood === 'coin' ? 4500 : mood === 'mad' ? 650 : 1500;
      filter.Q.value = .5;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(level, start + .012);
      gain.gain.exponentialRampToValueAtTime(.001, start + length);
      gain.gain.linearRampToValueAtTime(0, start + length + .008);
      oscillator.connect(filter); filter.connect(gain); gain.connect(output);
      const voice = {oscillator, gain};
      voices.add(voice);
      oscillator.onended = () => {
        voices.delete(voice);
        oscillator.disconnect(); filter.disconnect(); gain.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + length + .012);
    }
    const text = document.querySelector('#dialogueText');
    if (text) {
      text.dataset.reactionStarts = String(Number(text.dataset.reactionStarts || 0) + 1);
      text.dataset.reactionMood = mood;
    }
  }
  function pickup(item) {
    if (blocked() || !outputVolume()) return;
    prepare();
    if (!context || !output) return;
    const token = launchEpoch;
    const play = () => {
      if (token !== launchEpoch || blocked() || !outputVolume() || context.state !== 'running') return;
      reaction('pickup');
      // A brief cloth/paper shuffle underneath the two soft pickup notes.
      const now = context.currentTime, length = .15;
      const source = context.createBufferSource();
      const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      source.buffer = buffer;
      const filter = context.createBiquadFilter(), gain = context.createGain();
      filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = .7;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.055, now + .018);
      gain.gain.exponentialRampToValueAtTime(.001, now + length);
      gain.gain.linearRampToValueAtTime(0, now + length + .008);
      source.connect(filter); filter.connect(gain); gain.connect(output);
      const voice = {oscillator: source, gain}; voices.add(voice);
      source.onended = () => {voices.delete(voice); source.disconnect(); filter.disconnect(); gain.disconnect();};
      source.start(now); source.stop(now + length + .012);
      const scene = document.querySelector('#merchScene');
      if (scene) {
        scene.dataset.pickupSoundStarts = String(Number(scene.dataset.pickupSoundStarts || 0) + 1);
        scene.dataset.pickupSoundItem = item;
      }
    };
    if (context.state === 'running') play();
    else context.resume().then(play).catch(() => {});
  }
  function arcadeStart() {
    stop();
    const view = document.querySelector('#arcadeView');
    const token = launchEpoch;
    const current = () => token === launchEpoch && !blocked() && volume > 0 &&
      document.body.dataset.view === 'arcade' && view?.dataset.gameMode === 'playing';
    if (!current()) return;
    prepare();
    if (!context) return;
    const launch = () => {
      if (!current() || context.state !== 'running') return;
      reaction('arcadeStart');
      view.dataset.startSoundStarts = String(Number(view.dataset.startSoundStarts || 0) + 1);
      launchTimer = setTimeout(() => {
        launchTimer = 0;
        if (!current()) return;
        reaction('arcadeGo');
        view.dataset.goSoundStarts = String(Number(view.dataset.goSoundStarts || 0) + 1);
      }, 420);
    };
    if (context.state === 'running') launch();
    else context.resume().then(launch).catch(() => {});
  }
  let previousView = document.body.dataset.view;
  new MutationObserver(() => {
    const next = document.body.dataset.view;
    if (previousView === 'arcade' && next !== 'arcade') stop();
    previousView = next;
  }).observe(document.body, {attributes: true, attributeFilter: ['data-view']});
  document.addEventListener('veluwe:volume-change', event => {
    const next = Number(event.detail?.volume);
    if (!Number.isFinite(next)) return;
    volume = Math.max(0, Math.min(1, next));
    if (output) output.gain.setTargetAtTime(outputVolume(), context.currentTime, .015);
    if (!volume) stop();
  });
  // Resume inside a real gesture, before entering the shop awaits its images.
  document.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-start], #replies button, .sound-toggle, .merch-take')) prepare();
  }, {capture: true, passive: true});
  document.addEventListener('keydown', event => {
    if (['Enter', ' '].includes(event.key)) prepare();
  }, true);
  document.addEventListener('click', event => {
    if (event.target.closest('.sound-toggle')) prepare();
  });
  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.sound-toggle');
    if (toggle) new MutationObserver(() => { if (!enabled()) stop(); }).observe(toggle, {attributes: true, attributeFilter: ['aria-pressed']});
  }, {once: true});
  new MutationObserver(() => {
    if (output) output.gain.setTargetAtTime(outputVolume(), context.currentTime, .015);
    if (!outputVolume()) stop();
  }).observe(root, {attributes: true, attributeFilter: ['data-audio-output']});
  document.addEventListener('veluwe:menu-open', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  window.addEventListener('veluwe:page-retired', () => { retired = true; stop(); });
  window.addEventListener('blur', stop);
  window.veluweShopVoice = {prepare, letter, reaction, pickup, arcadeStart, coin: () => reaction('coin'), victory: () => { prepare(); reaction('victory'); }, stop};
})();
