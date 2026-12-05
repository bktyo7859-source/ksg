(() => {
  'use strict';
  if (window.VeluweLoopPlayer) return;
  class VeluweLoopPlayer {
    constructor({ sources, volume = .42, silent = false, fadeIn = .65, crossfade = .3, fadeOut = .22, persist = false }) {
      this.sources = sources;
      this.volume = volume;
      this.silent = silent;
      this.fadeIn = fadeIn;
      this.crossfade = crossfade;
      this.fadeOutSeconds = fadeOut;
      this.masterVolume = .65;
      try { const saved = localStorage.getItem('veluwe-master-volume'); if (saved !== null && Number.isFinite(Number(saved))) this.masterVolume = Math.max(0, Math.min(1, Number(saved))); } catch (_) {}
      this.context = null;
      this.output = null;
      this.buffers = new Map();
      this.voices = new Set();
      this.active = null;
      this.revision = 0;
      this.sourceStarts = 0;
      this.persistKey = persist ? String(persist) : null;
      this.lastSaved = null;
      if (this.persistKey) setInterval(() => { if (this.active && !this.active.stopping) this.savePosition({continuing:true}); }, 1000);
    }
    savedPositions() {
      if (!this.persistKey) return {};
      try { const saved=JSON.parse(sessionStorage.getItem(this.persistKey)); return saved?.version===1 && saved.tracks && typeof saved.tracks==='object' ? saved.tracks : {}; } catch (_) { return {}; }
    }
    position(voice=this.active) {
      return voice ? (voice.offset + Math.max(0,this.context.currentTime-voice.startedAt)) % voice.duration : null;
    }
    resumePosition(scene,duration) {
      const saved=this.savedPositions()[this.sources[scene]];
      if (!saved || !Number.isFinite(saved.position) || !Number.isFinite(saved.at) || Math.abs(saved.duration-duration)>.1 || Date.now()-saved.at>86400000) return {offset:0,resumed:false};
      const elapsed=saved.continuing ? Math.max(0,Date.now()-saved.at)/1000 : 0;
      return {offset:((saved.position+elapsed)%duration+duration)%duration,resumed:true};
    }
    savePosition({continuing=false}={}) {
      if (!this.persistKey) return;
      const voice=this.active, tracks=this.savedPositions(), now=Date.now();
      if (voice) {
        const key=voice.sourceURL;
        // Only the current soundtrack advances. Other tracks wait at their last position.
        for (const [other,record] of Object.entries(tracks)) {
          if (other!==key && record.continuing && Number.isFinite(record.position) && record.duration>0) {
            record.position=(record.position+Math.max(0,now-record.at)/1000)%record.duration;
            record.at=now;record.continuing=false;
          }
        }
        tracks[key]={position:this.position(voice),duration:voice.duration,at:now,continuing};
        this.lastSaved=key;
      } else if (continuing && this.lastSaved && tracks[this.lastSaved]) {
        // visibilitychange can pause first; pagehide then marks the short navigation gap.
        tracks[this.lastSaved].at=now;
        tracks[this.lastSaved].continuing=true;
      } else return;
      try { sessionStorage.setItem(this.persistKey,JSON.stringify({version:1,tracks})); } catch (_) {}
    }
    ensureContext() {
      if (!this.context) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) throw new Error('Web Audio is unavailable.');
        // iOS routes Web Audio to the ringer unless the playback session is set.
        try { if (typeof navigator !== 'undefined' && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
        this.context = VeluweLoopPlayer.sharedContext;
        if (!this.context || this.context.state === 'closed') {
          this.context = VeluweLoopPlayer.sharedContext = new AudioContextClass({latencyHint:'interactive'});
        }
        this.output = this.context.createGain();
        // Silent verification exercises the real player with output fixed at zero.
        this.output.gain.value = this.silent ? 0 : this.masterVolume;
        this.output.connect(this.context.destination);
      }
      return this.context;
    }
    unlock() {
      const context=this.ensureContext();
      try { if (typeof navigator !== 'undefined' && navigator.audioSession) navigator.audioSession.type='playback'; } catch (_) {}
      // Queue a real (silent) frame during the tap, before network/decode awaits.
      // This also primes WebKit after an interrupted playback session.
      const resumed=context.resume();
      if (context.createBuffer) {
        const source=context.createBufferSource();source.buffer=context.createBuffer(1,1,context.sampleRate);
        source.connect(context.destination);source.onended=()=>source.disconnect();source.start(0);
      }
      return resumed;
    }
    // Convert an absolute visual deadline to this context's speaker clock.
    // This method runs in the owning document even across page-frame navigation.
    audioTimeAt(wallTime) {
      const context=this.ensureContext(),target=wallTime-performance.timeOrigin;
      const stamp=context.getOutputTimestamp?.();
      if(stamp&&stamp.contextTime>0&&stamp.performanceTime>0&&Math.abs(performance.now()-stamp.performanceTime)<1000)
        return stamp.contextTime+(target-stamp.performanceTime)/1000;
      return context.currentTime+(target-performance.now())/1000-(context.baseLatency||0)-(context.outputLatency||0);
    }
    setMasterVolume(value) {
      this.masterVolume = Math.max(0, Math.min(1, Number(value) || 0));
      if (!this.output) return;
      const now = this.context.currentTime;
      this.output.gain.cancelScheduledValues(now);
      this.output.gain.setTargetAtTime(this.silent ? 0 : this.masterVolume, now, .025);
    }
    // Spatial ambience changes the existing voice gain; keep its loop clock,
    // user volume, soundtrack and the separately mixed fox sounds intact.
    setSceneVolume(scene, value, {immediate = false} = {}) {
      const volume = Math.max(0, Math.min(1, Number(value) || 0));
      this.volume = typeof this.volume === 'number'
        ? {day:this.volume, night:this.volume, [scene]:volume}
        : {...this.volume, [scene]:volume};
      const voice = this.active;
      if (!voice || voice.scene !== scene || voice.stopping || Math.abs(voice.volume-volume)<.0005) return;
      voice.volume = volume;
      const gain = voice.gain.gain, now = this.context.currentTime;
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
      else { const current=gain.value; gain.cancelScheduledValues(now); gain.setValueAtTime(current,now); }
      if (immediate) gain.setValueAtTime(volume,now);
      else gain.setTargetAtTime(volume,now,.18);
    }
    load(scene) {
      const sourceURL = this.sources[scene];
      if (!sourceURL) return Promise.reject(new Error('Audio source is unavailable.'));
      const context = this.ensureContext();
      if (!this.buffers.has(sourceURL)) {
        const loading = fetch(sourceURL)
          .then(response => {
            if (!response.ok) throw new Error('Audio could not load.');
            return response.arrayBuffer();
          })
          .then(bytes => context.decodeAudioData(bytes))
          .catch(error => { this.buffers.delete(sourceURL); throw error; });
        this.buffers.set(sourceURL, loading);
      }
      return this.buffers.get(sourceURL);
    }
    fadeOut(voice, seconds) {
      const now = this.context.currentTime;
      const stopAt = now + seconds + .005;
      if (voice.stopping && voice.stopAt <= stopAt) return;
      voice.stopping = true;
      voice.stopAt = stopAt;
      const gain = voice.gain.gain;
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
      else { const value = gain.value; gain.cancelScheduledValues(now); gain.setValueAtTime(value, now); }
      gain.linearRampToValueAtTime(0, now + seconds);
      voice.source.stop(stopAt);
    }
    async play(scene) {
      const sourceURL = this.sources[scene];
      // The same soundtrack keeps its existing source, gain and audio clock.
      if (this.active?.sourceURL === sourceURL && !this.active.stopping && this.context?.state === 'running') {
        this.active.scene = scene;
        return true;
      }
      const revision = ++this.revision;
      const context = this.ensureContext();
      // Resume before awaiting a download to preserve the button's activation.
      await context.resume();
      const buffer = await this.load(scene);
      if (revision !== this.revision) return false;
      if (this.active?.sourceURL === sourceURL && !this.active.stopping) return true;
      const resume = this.resumePosition(scene,buffer.duration);
      this.savePosition();
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0;
      source.loopEnd = buffer.duration;
      source.connect(gain);
      gain.connect(this.output);
      const now = context.currentTime;
      const start = now + .025;
      const sceneVolume = typeof this.volume === 'number' ? this.volume : this.volume[scene];
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(sceneVolume, start + (resume.resumed ? Math.min(.25,this.fadeIn) : this.fadeIn));
      const voice = { source, gain, scene, sourceURL, volume: sceneVolume, startedAt: start, duration: buffer.duration, offset:resume.offset, resumed:resume.resumed, stopping: false };
      source.onended = () => {
        this.voices.delete(voice);
        source.disconnect();
        gain.disconnect();
        if (this.active === voice) this.active = null;
      };
      // Repeats stay on one source node; only scene changes fade voices.
      for (const old of this.voices) this.fadeOut(old, this.crossfade);
      this.voices.add(voice);
      this.active = voice;
      source.start(start,resume.offset);
      this.sourceStarts++;
      this.savePosition({continuing:true});
      return true;
    }
    stop({ immediate = false, continuing = false } = {}) {
      this.savePosition({continuing});
      ++this.revision;
      for (const voice of this.voices) this.fadeOut(voice, immediate ? 0 : this.fadeOutSeconds);
      this.active = null;
    }
    diagnostics() {
      const voice = this.active;
      return {
        engine: 'audio-buffer-loop', silent: this.silent, outputGain: this.output?.gain.value ?? 0,
        scene: voice?.scene ?? null, playing: Boolean(voice && !voice.stopping),
        duration: voice?.duration ?? null, sampleRate: this.context?.sampleRate ?? null,
        sceneVolume: voice?.volume ?? null,
        completedLoops: voice ? Math.max(0, Math.floor((this.context.currentTime - voice.startedAt) / voice.duration)) : 0,
        loop: voice?.source.loop ?? false,
        sourceStarts:this.sourceStarts, contextTime:this.context?.currentTime??null,
        source:voice?.sourceURL??null, startedAt:voice?.startedAt??null, contextState:this.context?.state??null,
        position:this.position(voice),resumeOffset:voice?.offset??0,resumed:voice?.resumed??false,
      };
    }
  }
  window.VeluweLoopPlayer = VeluweLoopPlayer;
})();
