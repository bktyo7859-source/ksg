(() => {
  'use strict';
  class VeluweVideoSound {
    constructor({ video, player, source, settings, volume = 1 }) {
      this.video=video;this.player=player;this.source=source;this.settings=settings;this.volume=volume;
      this.enabled=false;this.buffer=null;this.loading=null;this.voice=null;this.revision=0;this.frame=0;
      this.visibility=0;this.previousTime=null;this.wraps=0;this.starts=0;this.maximumError=0;
      this.useVideoFrames='requestVideoFrameCallback' in video;this.presentation=null;
      this.check=this.check.bind(this);
      for(const event of ['playing','seeked','ratechange','pause','ended','canplay'])video.addEventListener(event,()=>{this.presentation=null;this.check(event==='seeked'||event==='ratechange');});
      document.addEventListener('visibilitychange',this.check);
      window.addEventListener('scroll',this.check,{passive:true});
      window.addEventListener('resize',this.check,{passive:true});
      this.report();
    }
    async setEnabled(enabled) {
      const revision=++this.revision;this.enabled=Boolean(enabled)&&this.settings?.dataset.disabled!=='true';
      if(!this.enabled){this.cancelFrame();this.stopVoice();this.previousTime=null;this.report();return false;}
      const context=this.player.ensureContext();
      await context.resume();
      if(!this.loading)this.loading=fetch(this.source).then(response=>{
        if(!response.ok)throw new Error('Fox sound could not load.');
        return response.arrayBuffer();
      }).then(bytes=>context.decodeAudioData(bytes)).catch(error=>{this.loading=null;throw error;});
      this.buffer=await this.loading;
      if(revision!==this.revision)return false;
      this.check(true);this.nextFrame();return true;
    }
    visibleFraction(scene='day'){
      // The video is a hidden 1px source; its fox is painted into this canvas.
      const group=this.video.closest('.hero__foreground');
      const canvas=group?.querySelector(`.hero__composite--${scene}`);
      const hero=group?.closest('.hero');
      if(!canvas||!hero)return 0;
      const art=canvas.getBoundingClientRect(),clip=hero.getBoundingClientRect();
      let placement;
      try{placement=JSON.parse((scene==='night'?canvas.dataset.foxPlacement:group.dataset.videoPlacement)||'null');}catch(_){}
      if(!placement)return 0;
      const scaleX=art.width/canvas.width,scaleY=art.height/canvas.height;
      const left=Math.max(clip.left,art.left+placement.x*scaleX);
      const top=Math.max(clip.top,art.top+placement.y*scaleY);
      const right=Math.min(clip.right,art.right,art.left+(placement.x+placement.width)*scaleX);
      const bottom=Math.min(clip.bottom,art.bottom,art.top+(placement.y+placement.height)*scaleY);
      const area=Math.max(0,right-left)*Math.max(0,bottom-top);
      if(!area)return 0;
      const visibleWidth=Math.max(0,Math.min(right,window.innerWidth)-Math.max(left,0));
      const visibleHeight=Math.max(0,Math.min(bottom,window.innerHeight)-Math.max(top,0));
      return Math.min(1,visibleWidth*visibleHeight/area);
    }
    updateGain(){
      if(!this.voice)return;
      const target=this.volume*this.visibility;
      if(Math.abs(target-this.voice.volume)<.0001)return;
      const gain=this.voice.gain.gain,now=this.player.context.currentTime;
      if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
      else{const value=gain.value;gain.cancelScheduledValues(now);gain.setValueAtTime(value,now);}
      gain.linearRampToValueAtTime(target,now+.06);
      this.voice.volume=target;
    }
    shouldPlay(){return this.visibility>0&&this.enabled&&this.buffer&&!document.hidden&&document.documentElement.dataset.theme!=='night'&&!this.video.paused&&this.video.readyState>=2;}
    // Compare the image presentation clock with the speaker clock, rather than
    // the audio render head (which can run ahead by the device output latency).
    visualTime(){
      const p=this.presentation,age=p?performance.now()-p.expectedDisplayTime:Infinity;
      return p&&Math.abs(age)<250&&p.rate===this.video.playbackRate
        ? p.mediaTime+age/1000*p.rate : this.video.currentTime;
    }
    speakerTime(){
      return this.player.audioTimeAt?this.player.audioTimeAt(performance.timeOrigin+performance.now())
        : this.player.context.currentTime-(this.player.context.baseLatency||0)-(this.player.context.outputLatency||0);
    }
    phase(){
      if(!this.voice)return null;
      const v=this.voice;
      return ((v.offset+(this.speakerTime()-v.startedAt)*v.rate)%this.buffer.duration+this.buffer.duration)%this.buffer.duration;
    }
    phaseError(){
      if(!this.voice||!this.buffer)return 0;
      const length=this.buffer.duration;
      let error=this.phase()-(this.visualTime()%length);
      if(error>length/2)error-=length;
      if(error<-length/2)error+=length;
      return error;
    }
    startVoice(){
      this.stopVoice();
      const context=this.player.context,source=context.createBufferSource(),gain=context.createGain();
      const now=context.currentTime,rate=this.video.playbackRate||1;
      const ahead=(now-this.speakerTime())*rate;
      const offset=((this.visualTime()+ahead)%this.buffer.duration+this.buffer.duration)%this.buffer.duration;
      source.buffer=this.buffer;source.loop=true;source.loopStart=0;source.loopEnd=this.buffer.duration;source.playbackRate.value=rate;
      source.connect(gain);gain.connect(this.player.output);
      gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(this.volume*this.visibility,now+.03);
      this.voice={source,gain,offset,startedAt:now,rate,volume:this.volume*this.visibility};this.starts++;
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(now,offset);
    }
    stopVoice(){
      if(!this.voice)return;
      const voice=this.voice,now=this.player.context.currentTime;
      voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setValueAtTime(0,now);
      try{voice.source.stop(now);}catch(_){}
      this.voice=null;
    }
    check(force=false,presentation=null){
      if(presentation)this.presentation={mediaTime:presentation.mediaTime,expectedDisplayTime:presentation.expectedDisplayTime,rate:this.video.playbackRate};
      this.visibility=this.visibleFraction();
      if(!this.shouldPlay()){this.cancelFrame();this.stopVoice();this.presentation=null;this.report();return;}
      const time=this.video.currentTime;
      const wrapped=this.previousTime!==null&&time<this.previousTime-.2;
      if(wrapped)this.wraps++;
      if(force===true||!this.voice||wrapped||this.voice.rate!==this.video.playbackRate||Math.abs(this.phaseError())>1/48)this.startVoice();
      this.updateGain();
      this.previousTime=time;
      this.maximumError=Math.max(this.maximumError,Math.abs(this.phaseError()));
      this.report();this.nextFrame();
    }
    nextFrame(){
      if(this.frame||!this.shouldPlay())return;
      const callback=(now,metadata)=>{this.frame=0;this.check(false,this.useVideoFrames?metadata:null);};
      this.frame=this.useVideoFrames?this.video.requestVideoFrameCallback(callback):requestAnimationFrame(callback);
    }
    cancelFrame(){
      if(!this.frame)return;
      if(this.useVideoFrames)this.video.cancelVideoFrameCallback(this.frame);else cancelAnimationFrame(this.frame);
      this.frame=0;
    }
    report(){
      if(!this.settings)return;
      const d=this.settings.dataset;
      d.engine='video-synced-buffer';d.playing=String(Boolean(this.voice));d.output=this.player.silent?'silent':'speakers';
      d.volume=String(this.volume);d.visibility=this.visibility.toFixed(4);d.gain=String(this.voice?.volume||0);
      d.videoTime=this.video.currentTime.toFixed(4);d.phase=this.voice?this.phase().toFixed(4):'';
      d.error=this.phaseError().toFixed(4);d.maxError=this.maximumError.toFixed(4);d.starts=String(this.starts);d.wraps=String(this.wraps);
      d.duration=this.buffer?String(this.buffer.duration):'';
      d.visualTime=this.visualTime().toFixed(4);d.outputLatencyMs=this.player.context?((this.player.context.currentTime-this.speakerTime())*1000).toFixed(2):'0';
      d.syncToleranceMs=String(1000/48);
    }
  }
  window.VeluweVideoSound=VeluweVideoSound;
})();
