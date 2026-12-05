/* A decorative surround around the existing persistent page viewport. */
(() => {
  'use strict';
  if (window.parent !== window || window.veluweWideLayout) return;
  const root=document.documentElement;
  const media=matchMedia('(min-width: 2200px) and (min-aspect-ratio: 43/20)');
  const initialWide=media.matches;
  root.dataset.ultrawide=String(initialWide);
  if(initialWide)root.dataset.wideBoot='true';
  let host=null,mounted=false,promoting=false,failed=false,pageObserver=null,viewObserver=null,current=window;
  function syncPage(){
    root.dataset.surroundScene=current.location.pathname==='/shop/'?'shop':'outdoors';
    root.dataset.surroundTheme=current.document.documentElement.dataset.theme==='night'?'night':'day';
  }
  function setPage(win){
    current=win;pageObserver?.disconnect();viewObserver?.disconnect();
    pageObserver=new MutationObserver(syncPage);
    pageObserver.observe(win.document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    syncPage();
    if(win!==window)delete root.dataset.wideBoot;
    else if(win.document.body){
      viewObserver=new MutationObserver(update);
      viewObserver.observe(win.document.body,{attributes:true,attributeFilter:['data-view']});
    }
  }
  async function update(){
    const enabled=media.matches&&!failed;
    root.dataset.ultrawide=String(enabled);
    if(!enabled){delete root.dataset.wideBoot;return;}
    if(!mounted||!host||host.framed||promoting)return;
    // Let a visitor finish a dialog, shop interaction or active intro before
    // promoting the first document; no scene or in-progress game is restarted.
    const intro=current.veluweIntro?.phase;
    const busyIntro=intro&&!['idle','welcome','complete'].includes(intro);
    const shopView=current.document.body?.dataset.view;
    if(!initialWide&&(current.document.querySelector('dialog[open]')||busyIntro||shopView&&shopView!=='wide')){
      root.dataset.ultrawide='false';return;
    }
    promoting=true;
    try{await host.ensureFrame({restoreAnchor:initialWide});}
    catch(error){failed=true;root.dataset.ultrawide='false';delete root.dataset.wideBoot;console.warn('Using the full-width page:',error);}
    finally{promoting=false;}
  }
  function connect(navigationHost){
    if(host)return;host=navigationHost;
    const mount=()=>{
      const surround=document.createElement('div');surround.className='veluwe-wide-surround';surround.setAttribute('aria-hidden','true');surround.inert=true;
      surround.innerHTML='<div class="veluwe-wide-surround__wing veluwe-wide-surround__wing--left"></div><div class="veluwe-wide-surround__wing veluwe-wide-surround__wing--right"></div><img class="veluwe-wide-surround__loading" src="/assets/menu/veluwe-wordmark.svg" alt="" width="150" height="35">';
      document.body.append(surround);mounted=true;setPage(window);update();
      document.addEventListener('close',()=>update(),true);
      window.addEventListener('veluwe:intro-complete',()=>update());
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  }
  media.addEventListener('change',update);
  // The margins are decoration, but wheel scrolling there should still move the page.
  window.addEventListener('wheel',event=>{
    if(!media.matches||!host?.framed||host.busy||event.ctrlKey||event.metaKey||event.shiftKey||!event.deltaY)return;
    const win=host.activeWindow,doc=win.document;
    if(doc.querySelector('dialog[open]')||win.veluweTransition?.busy||win.veluweJourney?.busy||doc.documentElement.classList.contains('is-intro-loading'))return;
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?win.innerHeight:1);
    if(win.veluweSmoothScroll?.paused)return;
    event.preventDefault();
    if(win.veluweSmoothScroll?.scrollBy)win.veluweSmoothScroll.scrollBy(delta);
    else win.scrollBy({top:delta,behavior:'instant'});
  },{passive:false});
  window.veluweWideLayout=Object.freeze({connect,setPage,get enabled(){return media.matches&&!failed;}});
})();
