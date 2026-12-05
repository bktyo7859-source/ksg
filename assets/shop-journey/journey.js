(() => {
  'use strict';
  if(window.veluweJourney)return;
  const root=document.documentElement,reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)')),key='veluwe-door-arrival';
  const curtain=document.createElement('div');curtain.className='door-curtain';curtain.setAttribute('aria-hidden','true');
  const left=document.createElement('div');left.className='door-curtain__panel';
  const right=document.createElement('div');right.className='door-curtain__panel door-curtain__panel--right';
  curtain.append(left,right);document.body.append(curtain);
  const openTransforms=['translate3d(-100%,0,0)','translate3d(100%,0,0)'],panels=[left,right];
  let busy=false,token=0,animations=[],unlock=null,leafLoading=null,audio=null,output=null;
  const voices=new Set();
  let soundBuffer=null,soundEpoch=0,soundRetired=false;
  const soundBytes=fetch('/assets/shop-journey/door-slide.mp3?v=1').then(response=>response.ok?response.arrayBuffer():null).catch(()=>null);
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const isShop=path=>/^\/shop\/?$/.test(path);
  const handles=url=>url.origin===location.origin&&(isShop(url.pathname)||isShop(location.pathname))&&!(url.pathname===location.pathname&&url.search===location.search);
  const soundOn=()=>!soundRetired && (document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='true' || document.querySelector('.sound-toggle')?.dataset.audioState==='waiting-for-gesture');
  function volume(){try{const saved=localStorage.getItem('veluwe-master-volume');return saved===null?.65:Math.max(0,Math.min(1,Number(saved)||0));}catch(_){return .65;}}
  function prepareSound(){
    if(!soundOn()||reduced.matches)return;
    try{
      if(!audio){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio=new Audio();output=audio.createGain();output.connect(audio.destination);soundBuffer=soundBytes.then(bytes=>bytes?audio.decodeAudioData(bytes):null).catch(()=>null);}
      output.gain.value=root.dataset.audioOutput==='silent'?0:volume()*.045;
      audio.resume().catch(()=>{});
    }catch(_){}
  }
  function stopSound(){++soundEpoch;for(const voice of voices){try{voice.stop();}catch(_){}}voices.clear();}
  async function sound(movement){
    if(!soundOn()||document.hidden||reduced.matches)return;
    prepareSound();if(audio?.state!=='running'||!soundBuffer)return;
    const epoch=soundEpoch,current=token;
    const buffer=await Promise.race([soundBuffer,pause(250).then(()=>null)]);
    if(!buffer||epoch!==soundEpoch||current!==token||!soundOn()||document.hidden||audio.state!=='running')return;
    const expected=movement==='open'?'opening':'closing';if(curtain.dataset.phase!==expected)return;
    const source=audio.createBufferSource(),gain=audio.createGain(),now=audio.currentTime;
    source.buffer=buffer;source.loop=false;source.playbackRate.value=1;
    source.connect(gain);gain.connect(output);
    // Keep the supplied recording and its pitch; only soften the playback edges.
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(1,now+.008);
    gain.gain.setValueAtTime(1,now+Math.max(.009,buffer.duration-.025));gain.gain.linearRampToValueAtTime(0,now+buffer.duration);
    voices.add(source);source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect();};
    source.start(now);
    curtain.dataset.soundPhase=movement;curtain.dataset.soundStarts=String(Number(curtain.dataset.soundStarts||0)+1);
    curtain.dataset.soundSource='/assets/shop-journey/door-slide.mp3';
    curtain.dataset.soundDuration=String(buffer.duration);curtain.dataset.soundPlaybackRate='1';
  }
  document.addEventListener('veluwe:volume-change',()=>{if(output)output.gain.setTargetAtTime(root.dataset.audioOutput==='silent'?0:volume()*.045,audio.currentTime,.015);});
  document.addEventListener('click',()=>{if(!soundOn())stopSound();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSound();});
  window.addEventListener('pagehide',stopSound);
  window.addEventListener('veluwe:page-retired',()=>{soundRetired=true;stopSound();});
  reduced.addEventListener('change',()=>{if(reduced.matches)stopSound();});
  function ensureLeaf(){
    if(window.veluweTransition)return Promise.resolve(window.veluweTransition);
    if(!leafLoading)leafLoading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='/assets/leaf-transition/transition.js?v=20261029-launch-1';script.onload=()=>resolve(window.veluweTransition);script.onerror=reject;document.head.append(script);
    });
    return leafLoading;
  }
  function lock(){
    const states=[...document.body.children].filter(el=>el!==curtain&&!['SCRIPT','STYLE','LINK'].includes(el.tagName)).map(el=>[el,el.inert]);
    const overflow=document.body.style.overflow;states.forEach(([el])=>{el.inert=true;});document.body.style.overflow='hidden';
    root.classList.add('is-door-transitioning');curtain.classList.add('is-active');
    unlock=()=>{states.forEach(([el,inert])=>{if(el.isConnected)el.inert=inert;});document.body.style.overflow=overflow;unlock=null;};
  }
  function clean(){
    animations.forEach(animation=>animation.cancel());animations=[];unlock?.();stopSound();
    root.classList.remove('is-door-transitioning','door-arrival','door-arrival-ready');curtain.classList.remove('is-active');
    busy=false;curtain.dataset.phase='idle';
  }
  async function loadDoors(){
    const mobile=matchMedia('(max-width:700px)').matches;
    await Promise.all(['door-left','door-right'].map(async name=>{const image=new Image();image.src='/assets/shop-journey/'+name+'-day'+(mobile?'-mobile':'')+'.webp';await image.decode();}));
  }
  async function move(opening,current){
    if(current!==token)return false;
    curtain.dataset.phase=opening?'opening':'closing';await sound(opening?'open':'close');
    if(current!==token)return false;
    const duration=reduced.matches?1:1000;
    await Promise.all(panels.map((panel,index)=>{
      const animation=panel.animate([{transform:opening?'translate3d(0,0,0)':openTransforms[index]},{transform:opening?openTransforms[index]:'translate3d(0,0,0)'}],{duration,easing:'cubic-bezier(.55,0,.25,1)',fill:'forwards'});
      animations.push(animation);return animation.finished.catch(()=>{});
    }));
    if(current!==token)return false;
    curtain.dataset.phase=opening?'open':'covered';return true;
  }
  async function run(action){
    if(busy||window.veluweTransition?.busy)return false;
    if(reduced.matches){await action();return true;}
    prepareSound();const current=++token;busy=true;
    let applied=false;
    const apply=async()=>{if(current!==token)return;applied=true;await action();};
    try{
      // Match the exit effect for the scene we are leaving.
      if(root.dataset.theme==='night'){
        const leaf=await ensureLeaf();
        if(current!==token)return false;
        return await leaf.run(apply,{kind:'theme'});
      }
      await Promise.race([loadDoors(),pause(1800).then(()=>{throw Error('Door image timeout');})]);
      if(current!==token)return false;
      lock();panels.forEach((panel,index)=>{panel.style.transform=openTransforms[index];});
      await paint();if(!await move(false,current))return false;
      await apply();
      const art=document.querySelector(root.dataset.theme==='night'?'#shopNightImage':'#wideScene .scene-image');
      if(typeof art?.decode==='function')await Promise.race([art.decode().catch(()=>{}),pause(2200)]);
      await paint();await pause(100);
      return current===token?await move(true,current):false;
    }catch(error){
      if(current!==token)return false;
      if(applied)throw error;
      await apply();return true;
    }finally{if(current===token)clean();}
  }
  async function navigate(input){
    const url=input instanceof URL?input:new URL(input,location.href);
    if(busy||window.veluweTransition?.busy)return;
    document.dispatchEvent(new CustomEvent('veluwe:navigation-start'));
    if(reduced.matches){await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));return;}
    if(root.dataset.theme==='night'){
      busy=true;
      try{const leaf=await ensureLeaf();busy=false;await leaf.navigate(url);}catch(_){busy=false;await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));}
      return;
    }
    prepareSound();const current=++token;busy=true;
    try{
      await Promise.race([loadDoors(),pause(1800).then(()=>{throw Error('Door image timeout');})]);
      if(current!==token)return;
      lock();panels.forEach((panel,index)=>{panel.style.transform=openTransforms[index];});
      await paint();if(!await move(false,current))return;
      const record={path:url.pathname+url.search,at:Date.now(),theme:root.dataset.theme};
      sessionStorage.setItem(key,JSON.stringify(record));await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));
      if (window.veluweNavigation) return;
      await pause(5000);
      if(current===token){sessionStorage.removeItem(key);await move(true,current);clean();}
    }catch(_){if(current===token){clean();await (window.veluweNavigation ? window.veluweNavigation.navigate(url.href) : Promise.resolve(location.assign(url.href)));}}
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest?.('a[href]');
    if(!link||link.download||link.target&&link.target!=='_self')return;
    const url=new URL(link.href,location.href);
    if(!handles(url))return;
    event.preventDefault();navigate(url).catch(async ()=>location.assign(url.href));
  },true);
  window.addEventListener('pagehide',()=>{++token;clean();});
  window.addEventListener('pageshow',event=>{if(event.persisted){++token;clean();try{sessionStorage.removeItem(key);}catch(_){}}});
  window.veluweJourney={navigate,run,handles,get busy(){return busy;},version:'1'};
  async function arrive(){
    let record=null;
    try{record=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key);}catch(_){}
    const valid=record?.path===location.pathname+location.search&&Date.now()-record.at<15000;
    if(!valid){root.classList.remove('door-arrival');if(root.classList.contains('leaf-arrival'))ensureLeaf().catch(async ()=>root.classList.remove('leaf-arrival'));return;}
    if(reduced.matches){root.classList.remove('door-arrival');return;}
    const current=++token;busy=true;
    try{
      await Promise.race([loadDoors(),pause(2200)]);
      if(current!==token)return;
      lock();curtain.dataset.arrived='true';panels.forEach(panel=>{panel.style.transform='translate3d(0,0,0)';});
      root.classList.add('door-arrival-ready');curtain.dataset.phase='covered';
      const art=document.querySelector('#wideScene .scene-image, .hero__composite--day');
      if(typeof art?.decode==='function')await Promise.race([art.decode().catch(()=>{}),pause(2200)]);
      else if(document.querySelector('.hero__foreground')){
        const waitingAt=performance.now();
        while(root.dataset.sceneReady!=='true'&&performance.now()-waitingAt<2200)await pause(40);
      }
      await paint();await pause(100);
      await window.veluweNavigation?.reveal();
      if(current===token)await move(true,current);
    }finally{if(current===token)clean();}
  }
  // Decode before the next click without delaying the current page.
  if('requestIdleCallback' in window)requestIdleCallback(()=>loadDoors().catch(()=>{}),{timeout:1800});
  arrive();
})();
