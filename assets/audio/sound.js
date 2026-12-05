(() => {
  'use strict';
  const root = document.documentElement;
  const navigation = window.veluweNavigation;
  let active = !navigation || navigation.isActive();
  const createPlayer = (kind, options) => navigation ? navigation.audio(kind, options) : new window.VeluweLoopPlayer(options);
  const button = document.querySelector('.sound-toggle');
  const settings = document.querySelector('#scene-ambience');
  if (!button || !settings || !window.VeluweLoopPlayer) return;
  const label = button.querySelector('[data-sound-label]');
  const status = document.querySelector('#sound-status');
  const musicSettings = document.querySelector('#scene-music');
  const ambienceEnabled = settings.dataset.disabled !== 'true';
  const silent = root.dataset.audioOutput === 'silent';
  const storageKey = silent ? 'veluwe-sound-verification' : 'veluwe-sound-enabled';
  let pondFocus = null;
  const pondBackgroundMix = () => pondFocus ? .22 : 1;
  const spatialBees = (settings.dataset.daySrc || '').includes('day-bees');
  const spatialSleepingFox = (settings.dataset.nightSrc || '').includes('night-sleeping-fox');
  // Keep density changes audible, with a ceiling below the old hero mix.
  const beeMixScale = .42;
  const beeVolumeCap = .047628;
  const ambienceOptions = {
    sources: { day: settings.dataset.daySrc, night: settings.dataset.nightSrc },
    volume: { day: spatialBees ? 0 : .504, night: spatialSleepingFox ? 0 : .42 },
    silent,
  };
  const player = createPlayer('ambience', ambienceOptions);
  function updateBeeMix() {
    if (!active || !spatialBees) return;
    const bees = window.veluweBees?.diagnostics();
    const volume = root.dataset.theme !== 'night' && !document.hidden
      ? Math.min(beeVolumeCap, Math.max(0, bees?.volume || 0) * beeMixScale) : 0;
    ambienceOptions.volume.day = volume * pondBackgroundMix();
    player.setSceneVolume('day', volume * pondBackgroundMix());
    settings.dataset.beesVisible = String(bees?.visible || 0);
    settings.dataset.beesNearby = String(bees?.nearby || 0);
    settings.dataset.beeGain = (volume * pondBackgroundMix()).toFixed(4);
  }
  window.addEventListener('veluwe:bee-presence',updateBeeMix);
  const lickSettings = document.querySelector('#fox-licks');
  const foxVideo = document.querySelector('.hero__video-source');
  const licks = lickSettings && foxVideo && window.VeluweVideoSound ? new window.VeluweVideoSound({
    video: foxVideo, player, source: lickSettings.dataset.src, settings: lickSettings, volume: Number(lickSettings.dataset.volume)||.18,
  }) : null;
  function updateSleepingFoxMix() {
    if (!active || !spatialSleepingFox) return;
    // Only the homepage has this fox; cabin pages must never play its loop.
    const visibility = root.dataset.theme === 'night' && !document.hidden
      ? licks?.visibleFraction('night') || 0 : 0;
    const volume = .42 * visibility * pondBackgroundMix();
    ambienceOptions.volume.night = volume;
    player.setSceneVolume('night', volume, {immediate: visibility === 0});
    settings.dataset.sleepingFoxVisible = visibility.toFixed(4);
    settings.dataset.sleepingFoxGain = volume.toFixed(4);
  }
  window.addEventListener('scroll', updateSleepingFoxMix, {passive:true});
  window.addEventListener('resize', updateSleepingFoxMix, {passive:true});
  const musicOptions = musicSettings ? {
    sources: { day: musicSettings.dataset.daySrc, night: musicSettings.dataset.nightSrc },
    volume: { day: Number(musicSettings.dataset.dayVolume), night: Number(musicSettings.dataset.nightVolume) },
    silent, fadeIn: 2, crossfade: 2, fadeOut: .3, persist: silent ? 'veluwe-music-verification-position' : 'veluwe-music-position-v1',
  } : null;
  const music = musicOptions ? createPlayer('music', musicOptions) : null;
  // Wildlife shares the scene output, so saved mute and master volume apply.
  const pond = document.querySelector('#pond');
  let pondApproached = Boolean(pond && pond.dataset.engine !== 'loading');
  const pondCover = pond?.closest('.pond-story')?.querySelector('.stay-section');
  const pondWildlife = pond ? [
    {kind:'frog', selector:'.pond__frog', volume:.12, source:'/assets/audio/water/frog-v1.mp3'},
    {kind:'dragonfly', selector:'.pond__dragonfly-video', volume:.025, focusVolume:1, source:'/assets/audio/water/dragonfly-v1.mp3'},
    {kind:'tadpoles', selector:'.pond__tadpoles', volume:.055, focusOnly:true, source:'/assets/audio/water/water-hover-gentle.wav'}
  ].map(track => ({...track, element:pond.querySelector(track.selector), voice:null, loading:null,
    pending:null, presence:0, gain:0, starts:0})).filter(track => track.element) : [];
  let pondWildlifeEnabled = false, pondWildlifeRevision = 0, pondWildlifeFrame = 0;
  function pondPresence(element) {
    if (element.dataset.positioned !== 'true') return 0;
    const rect=element.getBoundingClientRect(), clip=pond.getBoundingClientRect();
    // Sticky water can intersect the screen while the cabin section covers it.
    const left=Math.max(rect.left,clip.left), right=Math.min(rect.right,clip.right);
    const top=Math.max(rect.top,clip.top,pondCover?.getBoundingClientRect().bottom ?? -Infinity);
    const bottom=Math.min(rect.bottom,clip.bottom);
    if (right<=left || bottom<=top) return 0;
    const width=Math.max(0,Math.min(right,innerWidth)-Math.max(left,0));
    const height=Math.max(0,Math.min(bottom,innerHeight)-Math.max(top,0));
    const area=(right-left)*(rect.bottom-rect.top);
    const fraction=width*height/area;
    const distance=Math.hypot(Math.max(0,-right,left-innerWidth),Math.max(0,-bottom,top-innerHeight));
    // Match the bees' short, quiet near-screen range, with a soft edge fade.
    const nearby=.25*Math.max(0,1-distance/100);
    return Math.min(1,Math.max(fraction,nearby)*Math.min(1,(bottom-top)/Math.max(1,rect.height)));
  }
  function reportPondTrack(track) {
    Object.assign(track.element.dataset, {audioSource:track.source, audioPlaying:String(Boolean(track.voice)),
      audioPresence:track.presence.toFixed(4), audioGain:track.gain.toFixed(4),
      audioMaxGain:String(track.volume), audioStarts:String(track.starts)});
  }
  function stopPondWildlife() {
    pondWildlifeEnabled=false; ++pondWildlifeRevision;
    for (const track of pondWildlife) {
      if (track.voice) {
        const {source,gain}=track.voice, now=player.context.currentTime;
        gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(0,now);
        try { source.stop(now); } catch (_) {}
        track.voice=null;
      }
      track.presence=0; track.gain=0; reportPondTrack(track);
    }
  }
  function syncPondWildlife() {
    if (!pondWildlife.length) return;
    if (!active || !enabled || document.hidden || root.classList.contains('is-intro-loading')) {
      stopPondWildlife(); return;
    }
    pondWildlifeEnabled=true;
    for (const track of pondWildlife) {
      const quietNight=pond.dataset.nightWildlife==='true';
      if (quietNight && track.kind==='dragonfly') {
        if (track.voice) {
          const {source,gain}=track.voice,now=player.context.currentTime;
          gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.04);
          try {source.stop(now+.2);} catch (_) {}
          track.voice=null;
        }
        track.presence=0;track.gain=0;reportPondTrack(track);continue;
      }
      const focused = pondFocus === track.kind;
      const view=pond.getBoundingClientRect();
      // The camera can begin on the previous animal; keep the selected voice
      // present throughout the pan instead of sampling its old offscreen pose.
      track.presence=focused ? Math.max(0,Math.min(innerHeight,view.bottom)-Math.max(0,view.top))/Math.max(1,view.height) : pondPresence(track.element);
      // The supplied dragonfly recording is much quieter than the frog.
      // Give each focused track its own level instead of multiplying a barely
      // audible ambience level; visitor mute and master volume still apply.
      const level=focused ? track.focusVolume ?? track.volume*(track.focusOnly ? 1 : 2.4)
        : track.focusOnly ? 0 : track.volume*(pondFocus ? .2 : 1);
      track.gain=level*track.presence*(quietNight?.72:1);
      if (track.voice) {
        const param=track.voice.gain.gain, now=player.context.currentTime;
        // Preserve loop clocks while scrolling; silence distant animals exactly.
        if (track.voice.volume!==track.gain) {
          param.cancelScheduledValues(now);
          if (!track.gain) param.setValueAtTime(0,now);
          else param.setTargetAtTime(track.gain,now,.18);
          track.voice.volume=track.gain;
        }
      } else if (track.gain > 0 && !track.pending && (!track.focusOnly || focused)) {
        const revision=pondWildlifeRevision, context=player.ensureContext();
        const resumed=context.resume();
        if (!track.loading) track.loading=fetch(track.source)
          .then(response => {if (!response.ok) throw new Error('Pond wildlife sound unavailable.'); return response.arrayBuffer();})
          .then(bytes => context.decodeAudioData(bytes))
          .catch(error => {track.loading=null; throw error;});
        track.pending=Promise.all([resumed,track.loading]).then(([,buffer]) => {
          if (!pondWildlifeEnabled || revision!==pondWildlifeRevision || track.kind==='dragonfly' && pond.dataset.nightWildlife==='true') return;
          const source=context.createBufferSource(), gain=context.createGain(), now=context.currentTime;
          source.buffer=buffer; source.loop=true; source.connect(gain); gain.connect(player.output);
          gain.gain.setValueAtTime(0,now); gain.gain.linearRampToValueAtTime(track.gain,now+.3);
          track.voice={source,gain,volume:track.gain}; ++track.starts;
          source.onended=() => {source.disconnect(); gain.disconnect();}; source.start(now);
          reportPondTrack(track);
        }).catch(() => {}).finally(() => {
          track.pending=null;
          if (pondWildlifeEnabled && revision!==pondWildlifeRevision) schedulePondWildlife();
        });
      }
      reportPondTrack(track);
    }
  }
  function schedulePondWildlife() {
    if (!pondWildlifeFrame) pondWildlifeFrame=requestAnimationFrame(() => {pondWildlifeFrame=0; syncPondWildlife();});
  }
  if (pondWildlife.length) {
    window.addEventListener('scroll',schedulePondWildlife,{passive:true});
    window.addEventListener('resize',schedulePondWildlife,{passive:true});
    window.addEventListener('veluwe:pond-camera-settled',schedulePondWildlife);
    window.addEventListener('veluwe:pond-night-change',schedulePondWildlife);
    const observer=new ResizeObserver(schedulePondWildlife); observer.observe(pond);
    if (pondCover) observer.observe(pondCover);
    for (const track of pondWildlife) new MutationObserver(schedulePondWildlife)
      .observe(track.element,{attributes:true,attributeFilter:['data-positioned','style']});
  }
  // Focus changes track gains, never the visitor's master volume or mute preference.
  window.addEventListener('veluwe:pond-focus',event => {
    pondFocus=['frog','dragonfly','tadpoles'].includes(event.detail?.animal) ? event.detail.animal : null;
    settings.dataset.pondFocus=pondFocus || 'none';
    settings.dataset.pondBackgroundMix=String(pondBackgroundMix());
    updateBeeMix(); updateSleepingFoxMix();
    if(music && musicOptions) for(const scene of ['day','night']) {
      music.setSceneVolume(scene,musicOptions.volume[scene]*pondBackgroundMix());
    }
    syncPondWildlife();
  });
  let waterBuffer = null, waterLoading = null;
  let lastWaterPlay = -Infinity;
  const waterVoices = new Set(), waterImpacts = new Map();
  function loadWaterRipple() {
    if(waterBuffer)return Promise.resolve(waterBuffer);
    if(!waterLoading){
      const context=player.ensureContext();
      waterLoading=fetch('/assets/audio/water/water-impact.wav')
        .then(response=>{if(!response.ok)throw new Error('Water sound unavailable.');return response.arrayBuffer();})
        .then(bytes=>context.decodeAudioData(bytes))
        .then(buffer=>{waterBuffer=buffer;return buffer;})
        .catch(error=>{waterLoading=null;throw error;});
    }
    return waterLoading;
  }
  // Allowlisted audition links keep trials separate from the selected default.
  const hoverVariants={
    current:'/assets/audio/water/water-hover-gentle.wav',
    flow:'/assets/audio/water/hover-options/water-hover-flow-v1.wav',
    lapping:'/assets/audio/water/hover-options/water-hover-lapping-v1.wav',
    brook:'/assets/audio/water/hover-options/water-hover-brook-v1.wav'
  };
  const requestedHover=new URLSearchParams(location.search).get('waterSound');
  const hoverVariant=Object.hasOwn(hoverVariants,requestedHover)?requestedHover:'lapping';
  const hoverSource=hoverVariants[hoverVariant];
  settings.dataset.waterHoverVariant=hoverVariant;
  // One continuous water texture follows movement; pointer events never stack splashes.
  let hoverBuffer=null,hoverLoading=null,hoverVoice=null,hoverTimer=0,hoverLastMove=-Infinity;
  function loadWaterHover(){
    if(hoverBuffer)return Promise.resolve(hoverBuffer);
    if(!hoverLoading)hoverLoading=fetch(hoverSource)
      .then(response=>{if(!response.ok)throw new Error('Water hover sound unavailable.');return response.arrayBuffer();})
      .then(bytes=>player.ensureContext().decodeAudioData(bytes))
      .then(buffer=>{hoverBuffer=buffer;return buffer;})
      .catch(error=>{hoverLoading=null;throw error;});
    return hoverLoading;
  }
  function holdHoverGain(param,now){
    if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
    else {const value=param.value;param.cancelScheduledValues(now);param.setValueAtTime(value,now);}
  }
  function stopWaterHover(immediate=false){
    clearTimeout(hoverTimer);hoverTimer=0;hoverLastMove=-Infinity;
    settings.dataset.waterHoverGain='0';settings.dataset.waterHoverPlaying='false';
    const voice=hoverVoice;if(!voice)return;
    const now=player.context.currentTime;holdHoverGain(voice.gain.gain,now);
    if(immediate){
      voice.gain.gain.setValueAtTime(0,now);hoverVoice=null;
      try{voice.source.stop(now);}catch(_){}
    }else{
      voice.gain.gain.linearRampToValueAtTime(0,now+.12);
      hoverTimer=setTimeout(()=>{hoverTimer=0;if(hoverVoice===voice){hoverVoice=null;try{voice.source.stop();}catch(_){}}},160);
    }
  }
  function playWaterHover(event){
    if(!waterAllowed()){stopWaterHover(true);return;}
    const requested=performance.now();hoverLastMove=requested;
    if(!hoverBuffer){
      loadWaterHover().then(()=>{if(hoverLastMove===requested&&performance.now()-requested<120)playWaterHover(event);}).catch(()=>{});
      return;
    }
    const speed=Math.max(0,Number(event.detail?.speed)||0);
    if(speed<12){stopWaterHover();return;}
    const context=player.context,now=context.currentTime;
    clearTimeout(hoverTimer);hoverTimer=0;
    if(!hoverVoice){
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=hoverBuffer;source.loop=true;source.connect(gain);gain.connect(player.output);
      gain.gain.setValueAtTime(0,now);
      const voice={source,gain};hoverVoice=voice;
      source.onended=()=>{if(hoverVoice===voice)hoverVoice=null;source.disconnect();gain.disconnect();};
      source.start(now,Math.random()*hoverBuffer.duration);
      settings.dataset.waterHoverStarts=String(Number(settings.dataset.waterHoverStarts||0)+1);
    }
    // Even a fast sweep stays below the existing click splash.
    const volume=(.008+Math.min(1,speed/1000)*.024)*.8;
    const param=hoverVoice.gain.gain;holdHoverGain(param,now);
    param.linearRampToValueAtTime(volume,now+.09);
    param.setValueAtTime(volume,now+.22);
    param.linearRampToValueAtTime(0,now+.55);
    hoverTimer=setTimeout(()=>stopWaterHover(true),620);
    settings.dataset.waterHoverPlaying='true';settings.dataset.waterHoverGain=volume.toFixed(4);
  }
  window.addEventListener('veluwe:water-hover',playWaterHover);
  window.addEventListener('veluwe:water-hover-stop',()=>stopWaterHover());

  // Cursor effects share the existing scene output, saved mute and master volume.
  const cursorBuffers={},cursorLoads={},cursorBurstVoices=new Set();
  let cursorHoverWanted=false,cursorHoverVoice=null,cursorFadeTimer=0,cursorAudioEpoch=0,cursorBurstSequence=0;
  function loadCursorSound(kind){
    if(cursorBuffers[kind])return Promise.resolve(cursorBuffers[kind]);
    if(!cursorLoads[kind])cursorLoads[kind]=fetch(`/assets/cursor/audio/leaf-${kind}-v1.wav`)
      .then(response=>{if(!response.ok)throw new Error('Cursor sound unavailable.');return response.arrayBuffer();})
      .then(bytes=>player.ensureContext().decodeAudioData(bytes))
      .then(buffer=>{cursorBuffers[kind]=buffer;return buffer;})
      .catch(error=>{delete cursorLoads[kind];throw error;});
    return cursorLoads[kind];
  }
  function prepareCursorSounds(){
    if (!active || !enabled || document.hidden) return;
    for (const kind of ['hover', 'burst']) loadCursorSound(kind).catch(() => {});
  }
  function stopCursorHover(immediate=false){
    clearTimeout(cursorFadeTimer);cursorFadeTimer=0;
    settings.dataset.cursorHoverPlaying='false';settings.dataset.cursorHoverGain='0';
    const voice=cursorHoverVoice;if(!voice)return;
    const now=player.context.currentTime;holdHoverGain(voice.gain.gain,now);
    if(immediate){cursorHoverVoice=null;voice.gain.gain.setValueAtTime(0,now);try{voice.source.stop(now);}catch(_){}}
    else{
      voice.gain.gain.linearRampToValueAtTime(0,now+.10);
      cursorFadeTimer=setTimeout(()=>{cursorFadeTimer=0;if(cursorHoverVoice===voice){cursorHoverVoice=null;try{voice.source.stop();}catch(_){}}},140);
    }
  }
  function stopCursorSounds(){
    ++cursorAudioEpoch;stopCursorHover(true);
    for(const voice of cursorBurstVoices){voice.gain.gain.cancelScheduledValues(player.context.currentTime);voice.gain.gain.setValueAtTime(0,player.context.currentTime);try{voice.source.stop();}catch(_){}}
    cursorBurstVoices.clear();settings.dataset.cursorBurstVoices='0';
  }
  function syncCursorHover(){
    if(!cursorHoverWanted||!waterAllowed()){stopCursorHover(!waterAllowed());return;}
    if(!cursorBuffers.hover){const epoch=cursorAudioEpoch;loadCursorSound('hover').then(()=>{if(epoch===cursorAudioEpoch&&cursorHoverWanted)syncCursorHover();}).catch(()=>{});return;}
    clearTimeout(cursorFadeTimer);cursorFadeTimer=0;
    const context=player.context,now=context.currentTime;
    if(!cursorHoverVoice){
      const source=context.createBufferSource(),gain=context.createGain();source.buffer=cursorBuffers.hover;source.loop=true;source.connect(gain);gain.connect(player.output);gain.gain.setValueAtTime(0,now);
      const voice={source,gain};cursorHoverVoice=voice;source.onended=()=>{if(cursorHoverVoice===voice)cursorHoverVoice=null;source.disconnect();gain.disconnect();};source.start(now,0);
      settings.dataset.cursorHoverStarts=String(Number(settings.dataset.cursorHoverStarts||0)+1);settings.dataset.cursorHoverDuration=cursorBuffers.hover.duration.toFixed(3);
    }
    holdHoverGain(cursorHoverVoice.gain.gain,now);cursorHoverVoice.gain.gain.linearRampToValueAtTime(.055,now+.10);
    settings.dataset.cursorHoverPlaying='true';settings.dataset.cursorHoverGain='.055';
  }
  function playCursorBurst(event){
    if(!waterAllowed()){
      // The first trusted click may still be resuming a saved-on AudioContext.
      const deadline=(event.detail?.at||performance.timeOrigin+performance.now())+100;
      if(active&&enabled&&!document.hidden&&!root.classList.contains('is-intro-loading')&&player.context?.state==='suspended')
        player.context.resume().then(()=>{if(performance.timeOrigin+performance.now()<deadline)playCursorBurst(event);}).catch(()=>{});
      return;
    }
    const requested=performance.now(),epoch=cursorAudioEpoch,sequence=++cursorBurstSequence;
    function play(){
      if(!waterAllowed()||epoch!==cursorAudioEpoch||sequence!==cursorBurstSequence||performance.now()-requested>120)return;
      const context=player.context,now=context.currentTime;
      const when=Math.max(now,player.audioTimeAt(event.detail?.at||performance.timeOrigin+requested)-.003);
      // Repeated clicks replace the previous burst with a short, smooth fade.
      for(const old of cursorBurstVoices){holdHoverGain(old.gain.gain,now);old.gain.gain.linearRampToValueAtTime(0,now+.02);try{old.source.stop(now+.025);}catch(_){}cursorBurstVoices.delete(old);}
      const source=context.createBufferSource(),gain=context.createGain();source.buffer=cursorBuffers.burst;source.connect(gain);gain.connect(player.output);
      gain.gain.setValueAtTime(.0504,when);gain.gain.setValueAtTime(.0504,when+cursorBuffers.burst.duration-.04);gain.gain.linearRampToValueAtTime(0,when+cursorBuffers.burst.duration);
      const voice={source,gain};cursorBurstVoices.add(voice);source.onended=()=>{cursorBurstVoices.delete(voice);settings.dataset.cursorBurstVoices=String(cursorBurstVoices.size);source.disconnect();gain.disconnect();};source.start(when);
      settings.dataset.cursorBurstStarts=String(Number(settings.dataset.cursorBurstStarts||0)+1);settings.dataset.cursorBurstVoices=String(cursorBurstVoices.size);settings.dataset.cursorBurstGain='.0504';
    }
    if(cursorBuffers.burst)play();else loadCursorSound('burst').then(play).catch(()=>{});
  }
  window.addEventListener('veluwe:cursor-prepare',prepareCursorSounds);
  window.addEventListener('veluwe:cursor-hover',event=>{cursorHoverWanted=Boolean(event.detail?.active);syncCursorHover();});
  window.addEventListener('veluwe:cursor-burst',playCursorBurst);
  window.addEventListener('veluwe:cursor-stop',()=>{cursorHoverWanted=false;stopCursorSounds();});

  let introStepBuffer=null,introStepLoading=null,introStepVoice=null,introStepTimer=0,introStepEpoch=0;
  let introRunnerMoving=false,introRunnerAt=0;
  function loadIntroFootsteps(){
    if(introStepBuffer)return Promise.resolve(introStepBuffer);
    if(!introStepLoading)introStepLoading=fetch('/assets/intro/fox-running-steps-v1.wav')
      .then(response=>{if(!response.ok)throw new Error('Intro footsteps unavailable.');return response.arrayBuffer();})
      .then(bytes=>player.ensureContext().decodeAudioData(bytes))
      .then(buffer=>{introStepBuffer=buffer;return buffer;})
      .catch(error=>{introStepLoading=null;throw error;});
    return introStepLoading;
  }
  function stopIntroFootsteps(immediate=false){
    ++introStepEpoch;clearTimeout(introStepTimer);introStepTimer=0;
    settings.dataset.introFootstepsPlaying='false';
    const voice=introStepVoice;if(!voice)return;
    const now=player.context.currentTime;holdHoverGain(voice.gain.gain,now);
    if(immediate){introStepVoice=null;voice.gain.gain.setValueAtTime(0,now);try{voice.source.stop(now);}catch(_){}}
    else {voice.gain.gain.linearRampToValueAtTime(0,now+.10);introStepTimer=setTimeout(()=>{introStepTimer=0;if(introStepVoice===voice){introStepVoice=null;try{voice.source.stop();}catch(_){}}},140);}
  }
  function syncIntroFootsteps(){
    const intro=document.querySelector('#veluwe-intro');
    if(!active||!enabled||document.hidden||!introRunnerMoving||!intro||intro.hidden||player.context?.state!=='running'){
      stopIntroFootsteps(!active||!enabled||document.hidden);return;
    }
    if(!introStepBuffer){const epoch=introStepEpoch;loadIntroFootsteps().then(()=>{if(epoch===introStepEpoch)syncIntroFootsteps();}).catch(()=>{});return;}
    clearTimeout(introStepTimer);introStepTimer=0;
    const context=player.context,now=context.currentTime;
    if(!introStepVoice){
      const source=context.createBufferSource(),gain=context.createGain();source.buffer=introStepBuffer;source.loop=true;source.connect(gain);gain.connect(player.output);gain.gain.setValueAtTime(0,now);
      // Align the one-second paw pattern with the runner's first visible frame.
      // Advancing the audio offset also compensates for speaker output latency.
      const anchor=player.audioTimeAt(introRunnerAt),when=Math.max(now,anchor);
      const offset=((now-anchor)%introStepBuffer.duration+introStepBuffer.duration)%introStepBuffer.duration;
      const voice={source,gain};introStepVoice=voice;source.onended=()=>{if(introStepVoice===voice)introStepVoice=null;source.disconnect();gain.disconnect();};source.start(when,offset);
      settings.dataset.introFootstepStarts=String(Number(settings.dataset.introFootstepStarts||0)+1);
      settings.dataset.introFootstepOffset=offset.toFixed(4);settings.dataset.introFootstepCycle='1.000';
    }
    holdHoverGain(introStepVoice.gain.gain,now);introStepVoice.gain.gain.linearRampToValueAtTime(.16,now+.025);
    settings.dataset.introFootstepsPlaying='true';settings.dataset.introFootstepGain='.16';
  }
  window.addEventListener('veluwe:intro-running',event=>{introRunnerMoving=Boolean(event.detail?.moving);if(introRunnerMoving)introRunnerAt=event.detail.at;syncIntroFootsteps();});
  window.addEventListener('veluwe:intro-complete',()=>{introRunnerMoving=false;stopIntroFootsteps();});

  let buttonRunWanted=null,buttonRunVoice=null,buttonRunEpoch=0;
  function stopButtonFootsteps(immediate=false){
    ++buttonRunEpoch;settings.dataset.buttonFootstepsPlaying='false';
    const voice=buttonRunVoice;if(!voice)return;buttonRunVoice=null;
    const now=player.context.currentTime;holdHoverGain(voice.gain.gain,now);
    if(immediate)voice.gain.gain.setValueAtTime(0,now);else voice.gain.gain.linearRampToValueAtTime(0,now+.045);
    try{voice.source.stop(now+(immediate?0:.05));}catch(_){}
  }
  function syncButtonFootsteps(){
    const run=buttonRunWanted,wall=performance.timeOrigin+performance.now();
    if(!run||wall>=run.until||!waterAllowed()){
      if(run&&wall>=run.until)buttonRunWanted=null;
      stopButtonFootsteps(!active||!enabled||document.hidden);return;
    }
    if(buttonRunVoice?.id===run.id)return;
    if(!introStepBuffer){const epoch=buttonRunEpoch;loadIntroFootsteps().then(()=>{if(epoch===buttonRunEpoch)syncButtonFootsteps();}).catch(()=>{});return;}
    stopButtonFootsteps();
    const context=player.context,now=context.currentTime;
    const anchor=player.audioTimeAt(run.at),until=player.audioTimeAt(run.until);
    if(until<=now)return;
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=introStepBuffer;source.loop=true;source.connect(gain);gain.connect(player.output);
    const when=Math.max(now,anchor),offset=((now-anchor)%introStepBuffer.duration+introStepBuffer.duration)%introStepBuffer.duration;
    const peakAt=Math.min(when+.025,until);gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(.08,peakAt);
    gain.gain.setValueAtTime(.08,Math.max(peakAt,until-.035));gain.gain.linearRampToValueAtTime(0,until);
    const voice={source,gain,id:run.id};buttonRunVoice=voice;
    source.onended=()=>{if(buttonRunVoice===voice){buttonRunVoice=null;settings.dataset.buttonFootstepsPlaying='false';}source.disconnect();gain.disconnect();};
    source.start(when,offset);source.stop(until+.005);
    settings.dataset.buttonFootstepStarts=String(Number(settings.dataset.buttonFootstepStarts||0)+1);settings.dataset.buttonFootstepsPlaying='true';settings.dataset.buttonFootstepGain='.08';
  }
  function prepareFootsteps() {
    if (active && enabled && !document.hidden) loadIntroFootsteps().catch(() => {});
  }
  window.addEventListener('veluwe:button-prepare', prepareFootsteps);
  window.addEventListener('veluwe:button-running',event=>{
    const detail=event.detail||{};
    if(detail.running){buttonRunWanted={id:detail.id,at:detail.at,until:detail.until};syncButtonFootsteps();}
    else if(buttonRunWanted?.id===detail.id){buttonRunWanted=null;stopButtonFootsteps();}
  });

  let treeBuffer=null,treeLoading=null;
  function loadTreeShake(){
    if(treeBuffer)return Promise.resolve(treeBuffer);
    if(!treeLoading)treeLoading=fetch('/assets/audio/water/tree-shake.wav')
      .then(response=>{if(!response.ok)throw new Error('Tree sound unavailable.');return response.arrayBuffer();})
      .then(bytes=>player.ensureContext().decodeAudioData(bytes))
      .then(buffer=>{treeBuffer=buffer;return buffer;})
      .catch(error=>{treeLoading=null;throw error;});
    return treeLoading;
  }
  function playTreeShake(){
    if(!waterAllowed()||!treeBuffer)return;
    for(const voice of waterVoices)if(voice.id==='pond-tree-shake')stopWaterVoice(voice);
    const context=player.context,now=context.currentTime;
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=treeBuffer;source.connect(gain);gain.connect(player.output);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.18,now+.012);
    gain.gain.setValueAtTime(.18,now+treeBuffer.duration-.09);gain.gain.linearRampToValueAtTime(0,now+treeBuffer.duration);
    const voice={source,gain,id:'pond-tree-shake'};waterVoices.add(voice);
    source.onended=()=>{waterVoices.delete(voice);source.disconnect();gain.disconnect();};source.start(now);
    settings.dataset.treeShakes=String(Number(settings.dataset.treeShakes||0)+1);
  }
  window.addEventListener('veluwe:tree-shake',()=>{
    if(!waterAllowed())return;
    if(treeBuffer){playTreeShake();return;}
    const requested=performance.now();loadTreeShake().then(()=>{if(performance.now()-requested<300)playTreeShake();}).catch(()=>{});
  });
  window.addEventListener('veluwe:tree-cancel',()=>{
    for(const voice of waterVoices)if(voice.id==='pond-tree-shake')stopWaterVoice(voice);
  });
  function waterAllowed() {
    return active&&enabled&&!document.hidden&&!root.classList.contains('is-intro-loading')&&player.context?.state==='running';
  }
  function stopWaterVoice(voice) {
    const now=player.context.currentTime;
    voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setValueAtTime(0,now);
    try{voice.source.stop(now);}catch(_){}
    waterVoices.delete(voice);
  }
  function stopWaterRipples() {
    stopWaterHover(true);
    for(const voice of waterVoices)stopWaterVoice(voice);
    waterImpacts.clear();
  }
  function playWaterRipple(event) {
    if(event.detail?.kind==='hover')return;
    if(!waterAllowed())return;
    const detail=event.detail||{},requested=performance.now();
    const planned=detail.id&&waterImpacts.get(detail.id);
    if(planned){
      settings.dataset.waterImpactSkewMs=(performance.timeOrigin+requested-planned.at).toFixed(1);
      return;
    }
    if(detail.kind!=='leaf'&&requested-lastWaterPlay<420)return;
    try{
      if(!waterBuffer){loadWaterRipple().catch(()=>{});return;}
      const context=player.context,now=context.currentTime;
      const when=detail.at?Math.max(now,player.audioTimeAt(detail.at)-.001):now;
      // Pointer sounds may replace each other; never steal an upcoming leaf hit.
      const pointerVoices=[...waterVoices].filter(voice=>!voice.id);
      if(!detail.id&&pointerVoices.length>=2)stopWaterVoice(pointerVoices[0]);
      const source=context.createBufferSource(),gain=context.createGain();
      const impactVolume=.08*Math.max(.25,Math.min(1,(detail.strength||.04)/.065));
      // Keep leaf landings clear above the quiet hover bed, independently of ripple size.
      const volume=detail.kind==='leaf'?Math.min(.064,impactVolume*2):impactVolume;
      source.buffer=waterBuffer;source.playbackRate.value=detail.kind==='leaf'?1:.94+Math.random()*.12;
      source.connect(gain);gain.connect(player.output);
      gain.gain.setValueAtTime(0,when);
      gain.gain.linearRampToValueAtTime(volume,when+.001);
      const duration=waterBuffer.duration/source.playbackRate.value;
      gain.gain.setValueAtTime(volume,when+duration-.025);
      gain.gain.linearRampToValueAtTime(0,when+duration);
      const voice={source,gain,id:detail.id};waterVoices.add(voice);
      source.onended=()=>{waterVoices.delete(voice);source.disconnect();gain.disconnect();};
      source.start(when);
      lastWaterPlay=requested;
      if(detail.id&&detail.at){
        waterImpacts.set(detail.id,{at:detail.at,voice});
        settings.dataset.waterScheduleLeadMs=((when-now)*1000).toFixed(1);
        settings.dataset.waterOutputLatencyMs=((context.baseLatency||0)+(context.outputLatency||0))*1000;
      }
      settings.dataset.waterPlays=String(Number(settings.dataset.waterPlays||0)+1);
      settings.dataset.waterGain=volume.toFixed(4);
    }catch(_){}
  }
  function preparePondSounds() {
    if (!active || !enabled || document.hidden) return;
    loadWaterRipple().catch(() => {});
    loadTreeShake().catch(() => {});
    loadWaterHover().catch(() => {});
  }
  window.addEventListener('veluwe:water-prepare', () => {
    pondApproached = true;
    preparePondSounds();
  });
  window.addEventListener('veluwe:water-schedule',async event=>{
    if(!waterAllowed())return;
    try{
      await loadWaterRipple();
      if(!waterAllowed()||event.detail.at<=performance.timeOrigin+performance.now()+30)return;
      // Cancellation can happen during loading (scroll, pause, or navigation).
      if(!document.getElementById(event.detail.id))return;
      playWaterRipple(event);
    }catch(_){}
  });
  window.addEventListener('veluwe:water-cancel',event=>{
    const planned=waterImpacts.get(event.detail.id);
    if(planned&&waterVoices.has(planned.voice))stopWaterVoice(planned.voice);
    waterImpacts.delete(event.detail.id);
  });
  window.addEventListener('veluwe:water-ripple',playWaterRipple);
  document.addEventListener('veluwe:volume-change', event => {
    if (!active) return;
    player.setMasterVolume(event.detail.volume);
    music?.setMasterVolume(event.detail.volume);
  });
  window.veluweAudio = {diagnostics: () => ({ambience: player.diagnostics(), music: music?.diagnostics(), pondWildlife:pondWildlife.map(({kind,presence,gain,starts,voice}) => ({kind,presence,gain,starts,playing:Boolean(voice)}))}), setEnabled: setSoundEnabled};
  let enabled = false;
  try { enabled = sessionStorage.getItem(storageKey) === 'true'; } catch (_) {}
  let revision = 0;
  settings.dataset.engine = 'audio-buffer-loop';
  settings.dataset.playing = 'false';
  if (musicSettings) {
    musicSettings.dataset.engine = 'audio-buffer-loop';
    musicSettings.dataset.playing = 'false';
    musicSettings.dataset.output = silent ? 'silent' : 'speakers';
  }
  const theme = () => root.dataset.theme === 'night' ? 'night' : 'day';
  function audioPlayers() {
    // Effects need an unlocked output even on routes with no sleeping fox
    // or ambience. Mute and master volume still apply to this shared output.
    return [player, music].filter(Boolean);
  }
  function needsAudioGesture() {
    return enabled && audioPlayers().some(instance => instance.context?.state !== 'running');
  }
  function updateButton() {
    try { sessionStorage.setItem(storageKey, String(enabled)); } catch (_) {}
    const ready = enabled && !needsAudioGesture();
    settings.dataset.state = button.dataset.audioState = !enabled ? 'off' : ready ? 'on' : 'waiting-for-gesture';
    button.setAttribute('aria-pressed', String(ready));
    button.setAttribute('aria-label', ready ? 'Geluid uitschakelen' : 'Geluid inschakelen');
    button.title = ready && !ambienceEnabled ? (root.lang.startsWith('en') ? 'Shop music' : 'Winkelmuziek') : ready ? 'Geluid aan · ' + (theme() === 'night' ? 'Nachtgeluiden' : 'Bijen') + (music ? ' en zachte muziek' : '') : 'Geluid inschakelen';
    if (label) label.textContent = ready ? 'Geluid aan' : 'Geluid uit';
  }
  async function syncPlayback() {
    if (!active) return;
    if (enabled && !document.hidden) {
      if (document.querySelector('#veluwe-intro, [data-fox-button]')) prepareFootsteps();
      if (document.querySelector('.veluwe-cursor')) prepareCursorSounds();
      if (pondApproached) preparePondSounds();
    }
    syncIntroFootsteps();
    syncButtonFootsteps();
    updateBeeMix();
    updateSleepingFoxMix();
    syncPondWildlife();
    const current = ++revision;
    updateButton();
    if (!enabled || document.hidden || root.classList.contains('is-intro-loading')) {
      player.stop({ immediate: document.hidden });
      licks?.setEnabled(false); stopPondWildlife(); stopWaterRipples(); stopCursorSounds();
      music?.stop({ immediate: document.hidden });
      settings.dataset.playing = 'false';
      if (musicSettings) musicSettings.dataset.playing = 'false';
      return;
    }
    try {
      const scene = theme();
      player.ensureContext().resume().catch(() => {});
      // Start both contexts during this gesture, before either awaits a download.
      const results = await Promise.allSettled([ambienceEnabled && !(scene === 'night' && spatialSleepingFox && !licks) ? player.play(scene) : Promise.resolve(false), music ? music.play(scene) : Promise.resolve(false), licks ? licks.setEnabled(scene === 'day') : Promise.resolve(false)]);
      if (current !== revision) return;
      const playing = results[0].status === 'fulfilled' && results[0].value;
      const musicPlaying = results[1].status === 'fulfilled' && results[1].value;
      const licksPlaying = results[2].status === 'fulfilled' && results[2].value;
      if (!playing) player.stop({ immediate: true });
      if (music && !musicPlaying) music.stop({ immediate: true });
      if (!playing && !musicPlaying && !licksPlaying) throw new Error('Sound could not start.');
      updateButton();
      syncCursorHover();
      syncButtonFootsteps();
      settings.dataset.scene = scene;
      settings.dataset.playing = String(Boolean(playing));
      if (musicSettings) {
        const diagnostics = music.diagnostics();
        musicSettings.dataset.sourceStarts = String(diagnostics.sourceStarts);
        musicSettings.dataset.startedAt = String(diagnostics.startedAt);
        musicSettings.dataset.contextTime = String(diagnostics.contextTime);
        musicSettings.dataset.source = diagnostics.source;
        musicSettings.dataset.scene = scene;
        musicSettings.dataset.playing = String(Boolean(musicPlaying));
        musicSettings.dataset.track = scene === 'night' ? (musicSettings.dataset.nightTitle || 'Midvinter') : (musicSettings.dataset.dayTitle || 'Almost New');
        musicSettings.dataset.gain = String(diagnostics.sceneVolume);
        musicSettings.dataset.outputGain = String(diagnostics.outputGain);
        musicSettings.dataset.duration = String(diagnostics.duration);
        musicSettings.dataset.loop = String(diagnostics.loop);
        musicSettings.dataset.position = String(diagnostics.position);
        musicSettings.dataset.resumeOffset = String(diagnostics.resumeOffset);
        musicSettings.dataset.resumed = String(diagnostics.resumed);
      }
      const audibleLayers = [];
      if (musicPlaying) audibleLayers.push('zachte muziek');
      if (playing) audibleLayers.push(scene === 'night' ? 'de slapende vos' : 'bijen');
      if (licksPlaying) audibleLayers.push('de vos');
      status.textContent = 'Geluid aan. Je hoort ' + audibleLayers.join(' en ') + '.';
      // Warm the other scene without starting a voice or changing the mix.
      if (music && musicPlaying) music.load(scene === 'day' ? 'night' : 'day').catch(() => {});
    } catch (_) {
      if (current !== revision) return;
      enabled = false;
      stopIntroFootsteps(true); stopButtonFootsteps(true);
      player.stop({ immediate: true });
      licks?.setEnabled(false); stopPondWildlife(); stopWaterRipples(); stopCursorSounds();
      music?.stop({ immediate: true });
      settings.dataset.playing = 'false';
      if (musicSettings) musicSettings.dataset.playing = 'false';
      updateButton();
      status.textContent = 'Geluid kon niet starten. Tik opnieuw om het te proberen.';
    }
  }
  function setSoundEnabled(value) {
    if (!active) return enabled;
    enabled = Boolean(value);
    if (enabled) {
      for (const instance of audioPlayers()) {
        if (!instance) continue;
        try {
          // Called synchronously by the entry button; playback waits for reveal.
          instance.unlock().then(() => { if (active) { updateButton(); syncIntroFootsteps(); } }).catch(() => {});
          instance.load(theme()).catch(() => {});
        } catch (_) {}
      }
    } else status.textContent = 'Geluid uit.';
    syncPlayback();
    return enabled;
  }
  // A reload can restore the preference before the browser allows audio.
  // The first interaction resumes that preference instead of toggling it off.
  button.addEventListener('click', () => setSoundEnabled(!enabled || needsAudioGesture() || button.dataset.audioState === 'waiting-for-gesture'));
  function resumeSavedSound(event) {
    if (!active || !enabled || document.hidden || !event.isTrusted || !needsAudioGesture()) return;
    if (event.target.closest?.('.sound-toggle, .pond-guide__sound, [data-welcome-sound]')) return;
    if (event.type === 'keydown' && (event.repeat || event.ctrlKey || event.metaKey || event.altKey || ['Shift','Control','Meta','Alt','Escape','Tab'].includes(event.key))) return;
    setSoundEnabled(true);
  }
  document.addEventListener('pointerdown', resumeSavedSound, {capture:true,passive:true});
  document.addEventListener('touchend', resumeSavedSound, {capture:true,passive:true});
  document.addEventListener('click', resumeSavedSound, {capture:true});
  document.addEventListener('keydown', resumeSavedSound, {capture:true});
  new MutationObserver(syncPlayback).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', syncPlayback);
  document.addEventListener('veluwe:language-change', updateButton);
  window.addEventListener('veluwe:intro-start', syncPlayback);
  window.addEventListener('veluwe:intro-complete', syncPlayback);
  window.addEventListener('pagehide', () => { if (!active) return; stopIntroFootsteps(true); stopButtonFootsteps(true); ++revision; player.stop({ immediate: true }); licks?.setEnabled(false); stopPondWildlife(); stopWaterRipples(); stopCursorSounds(); music?.stop({ immediate: true, continuing: enabled }); });
  window.addEventListener('pageshow', syncPlayback);
  updateButton();
  if (navigation) navigation.registerAudio({
    activate() {
      active = true;
      try { enabled = sessionStorage.getItem(storageKey) === 'true'; } catch (_) {}
      Object.assign(player, {sources: ambienceOptions.sources, volume: ambienceOptions.volume});
      if (music) Object.assign(music, {sources: musicOptions.sources, volume: musicOptions.volume});
      syncPlayback();
    },
    deactivate() { active = false; stopIntroFootsteps(true); stopButtonFootsteps(true); ++revision; licks?.setEnabled(false); stopPondWildlife(); stopWaterRipples(); stopCursorSounds(); }
  });
  else if (enabled) syncPlayback();
  window.dispatchEvent(new CustomEvent('veluwe:audio-ready'));
  const credits = document.querySelector('#music-credits');
  const creditsButton = document.querySelector('[data-music-credits]');
  if (credits && creditsButton) {
    creditsButton.addEventListener('click', () => credits.showModal());
    credits.querySelector('[data-close-credits]').addEventListener('click', () => credits.close());
    credits.addEventListener('close', () => creditsButton.focus({ preventScroll: true }));
  }
})();
