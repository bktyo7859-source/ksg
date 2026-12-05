(()=>{
 'use strict';
 if(!document.querySelector('.hero'))return;
 function pondAnchor(){
  const reveal=document.querySelector('.shop-reveal'),canopy=reveal?.querySelector('.pond-canopy'),exit=reveal?.querySelector('.pond-exit');
  const water=document.querySelector('#water');
  if(!water||!canopy||!exit)return false;
  // On phones the canopy sticks to the top: the hold starts when it reaches the top.
  const space=reveal.querySelector('.pond-story__space'),stuck=getComputedStyle(canopy).position==='sticky'&&space;
  const start=stuck?space.getBoundingClientRect().top+scrollY-canopy.offsetHeight*.6:canopy.getBoundingClientRect().bottom+scrollY;
  const end=Math.max(start,exit.getBoundingClientRect().top+scrollY-innerHeight);
  const reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)')).matches;
  const target=reduced?water.getBoundingClientRect().top+scrollY-16:(start+end)/2;
  if(window.veluweSmoothScroll)window.veluweSmoothScroll.scrollTo(target,{immediate:true});
  else window.scrollTo({top:target,behavior:'instant'});
  return true;
 }
 window.veluwePondAnchor=pondAnchor;
 window.veluwePhonePondAnchor=pondAnchor;
 document.addEventListener('click',event=>{
  const link=event.target.closest?.('a[href]');if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const url=new URL(link.href);if(url.origin!==location.origin||url.pathname!==location.pathname||url.hash!=='#water')return;
  // Closing the mission dialog before scrolling releases its scroll lock and
  // restores the cursor. Let the normal click bubble so modal cleanup still runs.
  link.closest('dialog[open]')?.close();
  event.preventDefault();history.pushState(history.state,'',url);pondAnchor();
 },true);
 function restore(){if(location.hash==='#water')pondAnchor();}
 addEventListener('hashchange',restore);addEventListener('load',restore,{once:true});
})();
