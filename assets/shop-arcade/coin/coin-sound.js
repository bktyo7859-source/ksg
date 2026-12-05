(() => {
  'use strict';
  if(window.VeluweCoinSound)return;
  class VeluweCoinSound {
    constructor({view,isActive}){
      this.view=view;this.isActive=isActive;this.context=null;this.output=null;this.buffer=null;this.loading=null;this.voices=new Set();this.volume=.65;
      try{const saved=localStorage.getItem('veluwe-master-volume');if(saved!==null&&Number.isFinite(Number(saved)))this.volume=Math.max(0,Math.min(1,Number(saved)));}catch(_){}
      this.bytes=fetch('/assets/shop-arcade/coin/coin-insert-krokulator.mp3').then(r=>{if(!r.ok)throw Error('Coin sound unavailable');return r.arrayBuffer();}).catch(()=>null);
      const toggle=document.querySelector('.sound-toggle');
      if(toggle)new MutationObserver(()=>{this.updateVolume();if(!this.enabled())this.stop();}).observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});
      const silenceIfInactive=()=>{if(!this.isActive())this.stop();};
      new MutationObserver(silenceIfInactive).observe(document.body,{attributes:true,attributeFilter:['data-view']});
      new MutationObserver(silenceIfInactive).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme']});
      document.addEventListener('visibilitychange',silenceIfInactive);
      document.addEventListener('veluwe:volume-change',event=>{const v=Number(event.detail?.volume);if(Number.isFinite(v)){this.volume=Math.max(0,Math.min(1,v));this.updateVolume();if(!this.volume)this.stop();}});
      window.addEventListener('pagehide',()=>this.stop());window.addEventListener('veluwe:page-retired',()=>this.stop());
    }
    enabled(){return document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='true'&&document.documentElement.dataset.audioOutput!=='silent'&&this.volume>0;}
    updateVolume(){const gain=this.enabled()?this.volume*.28:0;this.view.dataset.coinSoundGain=gain.toFixed(4);if(this.output)this.output.gain.setTargetAtTime(gain,this.context.currentTime,.01);}
    prepare(){
      if(!this.enabled())return Promise.resolve(false);
      try{
        if(!this.context){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return Promise.resolve(false);this.context=new Audio();this.output=this.context.createGain();this.output.connect(this.context.destination);this.output.gain.value=this.volume*.28;}
        // Resume during the Use coin/Replay gesture, before awaiting asset data.
        const resume=this.context.resume();
        if(!this.loading)this.loading=this.bytes.then(bytes=>bytes?this.context.decodeAudioData(bytes.slice(0)):null).then(buffer=>{this.buffer=buffer;return Boolean(buffer);}).catch(()=>false);
        return Promise.all([resume,this.loading]).then(([,loaded])=>loaded).catch(()=>false);
      }catch(_){return Promise.resolve(false);}
    }
    play(delay=0){
      if(!this.enabled()||!this.isActive()||!this.buffer||this.context?.state!=='running')return false;
      this.stop();this.updateVolume();
      const voice=this.context.createBufferSource();voice.buffer=this.buffer;voice.connect(this.output);this.voices.add(voice);
      voice.onended=()=>{this.voices.delete(voice);voice.disconnect();if(!this.voices.size)this.view.dataset.coinSoundState='ready';};
      const when=this.context.currentTime+delay;voice.start(when);
      this.view.dataset.coinSoundState='scheduled';this.view.dataset.coinSoundDelay=String(delay);this.view.dataset.coinSoundDuration=String(this.buffer.duration);this.view.dataset.coinSoundStarts=String(Number(this.view.dataset.coinSoundStarts||0)+1);
      return true;
    }
    stop(){for(const voice of this.voices){try{voice.stop();}catch(_){}}this.voices.clear();this.view.dataset.coinSoundState='stopped';}
  }
  window.VeluweCoinSound=VeluweCoinSound;
})();
