(() => {
 'use strict';
 const root=document.documentElement,body=document.body,wide=document.querySelector('#wideControls'),header=document.querySelector('.shop-header');
 const shelf=document.querySelector('#berryShelf'),stage=shelf.querySelector('.berry-shelf__stage'),frame=shelf.querySelector('iframe'),back=document.querySelector('#leaveBerryShelf'),shake=document.querySelector('#shakeBerryJar'),triggers=[...document.querySelectorAll('[data-open-berry]')];
 let releaseTimer=0,settledItems=null;
 let retired=false,ready=false,preparing=null,resolveReady=null,rejectReady=null,opener=null,operation=0,hideTimer=0,volume=.65;
 try{const value=localStorage.getItem('veluwe-master-volume');if(value!==null&&Number.isFinite(Number(value)))volume=Math.max(0,Math.min(1,Number(value)));}catch(_){}
 const reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
 const english=()=>root.lang.startsWith('en');
 function send(type,detail={}){if(frame.contentWindow)frame.contentWindow.postMessage({type,...detail},location.origin);}
 function syncSound(){send('veluwe:berry-sound',{enabled:document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='true'&&root.dataset.audioOutput!=='silent',volume});}
 function frameScene(){const r=document.querySelector('.shop').getBoundingClientRect(),scale=Math.max(r.width/1536,r.height/1024);stage.style.transform=`translate(${(r.width-1536*scale)/2}px,${(r.height-1024*scale)/2}px) scale(${scale})`;}
 new ResizeObserver(frameScene).observe(document.querySelector('.shop'));frameScene();
 function language(){back.setAttribute('aria-label',english()?'Back to the shop':'Terug naar de winkel');shake.dataset.foxLabel=english()?'Give it a shake':'Schud maar';shake.setAttribute('aria-label',shake.dataset.foxLabel);shake.querySelector('.reply-label-text').textContent=shake.dataset.foxLabel;shelf.setAttribute('aria-label',english()?'The woodland berry shelf':'De bosbessenplank');}
 language();document.addEventListener('veluwe:language-change',language);
 function prepare(){
  clearTimeout(releaseTimer);
  if(retired)return Promise.reject(new Error('Shop retired'));
  if(preparing){if(ready)scheduleRelease();return preparing;}
  const painting=shelf.querySelector('[data-berry-src]');
  if(painting&&!painting.getAttribute('src'))painting.src=painting.dataset.berrySrc;
  preparing=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{preparing=null;reject(new Error('Jar loading timed out'));},20000);resolveReady=()=>{clearTimeout(timeout);resolve();};rejectReady=error=>{clearTimeout(timeout);reject(error);};frame.src='/assets/berry-jar/embed.html?embedded=1&v=perf-20261022-8';});
  preparing=Promise.all([preparing,painting?.decode()]).then(()=>{}).catch(error=>{preparing=null;throw error;});
  return preparing;
 }
 async function open(event){
  if(root.dataset.theme==='night'||body.dataset.view!=='wide')return;
  clearTimeout(releaseTimer);const token=++operation;opener=event.currentTarget;
  triggers.forEach(button=>{button.disabled=true;button.setAttribute('aria-busy','true');});
  // Show the camera moving towards the left shelf before revealing its close-up.
  body.dataset.view='berry-entering';wide.inert=true;if(header)header.inert=true;
  try{
   await Promise.all([prepare(),new Promise(resolve=>setTimeout(resolve,reduced.matches?0:420))]);
   if(token!==operation||root.dataset.theme==='night'||body.dataset.view!=='berry-entering')return;
   clearTimeout(hideTimer);shelf.hidden=false;shelf.inert=false;shelf.dataset.ready=String(ready);
   // Commit the starting frame before moving the camera into the shelf.
   shelf.getBoundingClientRect();body.dataset.view='berries';
   wide.inert=true;if(header)header.inert=true;triggers.forEach(b=>b.setAttribute('aria-expanded','true'));
   frameScene();syncSound();send('veluwe:berry-pause',{paused:false});back.focus({preventScroll:true});
  }catch(_){if(token!==operation)return;close(false);const message=english()?'The berry shelf could not load. Please try again.':'De bessenplank kon niet laden. Probeer het opnieuw.';document.querySelector('#loadStatus').textContent=message;document.querySelector('#loadStatus').hidden=false;}
  finally{triggers.forEach(b=>{b.disabled=false;b.removeAttribute('aria-busy');});}
 }
 function scheduleRelease(){
  clearTimeout(releaseTimer);shelf.dataset.releaseAt=String(Date.now()+30000);
  releaseTimer=setTimeout(()=>{
   if(retired||!shelf.hidden||['berries','berry-entering'].includes(body.dataset.view)||!ready||!settledItems)return;
   frame.src='about:blank';ready=false;preparing=null;resolveReady=rejectReady=null;
   shelf.dataset.ready=body.dataset.berryReady='false';shelf.dataset.memoryState='released';
  },30000);
 }
 function close(restore=true){
  ++operation;
  scheduleRelease();
  shelf.inert=true;send('veluwe:berry-pause',{paused:true,reset:true});
  clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(body.dataset.view!=='berries')shelf.hidden=true;},reduced.matches?0:1200);
  if(['berries','berry-entering'].includes(body.dataset.view))body.dataset.view='wide';
  wide.hidden=false;wide.inert=root.dataset.theme==='night';if(header)header.inert=false;triggers.forEach(b=>b.setAttribute('aria-expanded','false'));
  if(restore&&root.dataset.theme!=='night'&&opener?.isConnected)opener.focus({preventScroll:true});
 }
 triggers.forEach(b=>b.addEventListener('click',open));back.addEventListener('click',()=>close());shake.addEventListener('click',()=>send('veluwe:berry-shake'));
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&(!shelf.hidden||body.dataset.view==='berry-entering')&&!root.classList.contains('woodland-menu-open')){event.preventDefault();close();}});
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
  if(event.data?.type==='veluwe:berry-ready'){ready=true;shelf.dataset.memoryState='ready';shelf.dataset.ready='true';body.dataset.berryReady='true';syncSound();if(settledItems){send('veluwe:berry-restore',{items:settledItems});if(shelf.hidden)send('veluwe:berry-pause',{paused:true});}else{if(shelf.hidden)send('veluwe:berry-pause',{paused:true,reset:true});resolveReady?.();}}
  if(event.data?.type==='veluwe:berry-restored'){resolveReady?.();scheduleRelease();}
  if(event.data?.type==='veluwe:berry-settled'){settledItems=event.data.items;shelf.dataset.snapshotPieces=String(settledItems.length);scheduleRelease();}
  if(event.data?.type==='veluwe:berry-close')close();
  if(event.data?.type==='veluwe:berry-error'){rejectReady?.(new Error('Jar unavailable'));preparing=null;}
 });
 document.addEventListener('veluwe:volume-change',event=>{if(Number.isFinite(Number(event.detail?.volume)))volume=Math.max(0,Math.min(1,Number(event.detail.volume)));syncSound();});
 new MutationObserver(()=>{if(root.dataset.theme==='night')close(false);if(!shelf.hidden)send('veluwe:berry-pause',{paused:body.dataset.view!=='berries'||root.classList.contains('woodland-menu-open')});syncSound();}).observe(root,{attributes:true,attributeFilter:['data-theme','class','data-audio-output']});
 document.addEventListener('DOMContentLoaded',()=>{const toggle=document.querySelector('.sound-toggle');if(toggle)new MutationObserver(syncSound).observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});});
 // Prepare on intent, instead of allocating a hidden 3D scene on every visit.
 const preload=()=>{if(!ready&&!retired&&root.dataset.theme!=='night')prepare().catch(()=>{});};
 for(const trigger of triggers)for(const event of ['pointerenter','focusin','pointerdown'])trigger.addEventListener(event,preload,{passive:true});
 document.addEventListener('visibilitychange',()=>send('veluwe:berry-pause',{paused:document.hidden||shelf.hidden||body.dataset.view!=='berries'||root.classList.contains('woodland-menu-open')}));
 addEventListener('veluwe:page-retired',()=>{
  retired=true;++operation;clearTimeout(hideTimer);clearTimeout(releaseTimer);
  send('veluwe:berry-pause',{paused:true});
  frame.removeAttribute('src');frame.remove();ready=false;preparing=null;
 },{once:true});
})();
