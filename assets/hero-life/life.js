(() => {
 'use strict';
 const scene=document.querySelector('.hero__scene');
 const source=scene?.querySelector('.hero__landscape.hero__night-plane');
 if(!scene||!source||scene.querySelector('.hero__cabin-light'))return;
 const root=document.documentElement,reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
 const light=document.createElement('div');
 light.className='hero__cabin-light hero__landscape';
 light.setAttribute('aria-hidden','true');
 light.innerHTML=`<svg viewBox="0 0 1672 941" preserveAspectRatio="none" focusable="false">
 <defs><radialGradient id="cabin-warm-halo"><stop stop-color="#fff7cf" stop-opacity=".44"/><stop offset=".23" stop-color="#ffe695" stop-opacity=".29"/><stop offset=".56" stop-color="#f9c651" stop-opacity=".11"/><stop offset="1" stop-color="#eeb945" stop-opacity="0"/></radialGradient>
 <radialGradient id="cabin-window-near"><stop stop-color="#fff7cf" stop-opacity=".54"/><stop offset=".3" stop-color="#ffe995" stop-opacity=".31"/><stop offset="1" stop-color="#ffd467" stop-opacity="0"/></radialGradient></defs>
 <ellipse cx="309" cy="597" rx="163" ry="123" fill="url(#cabin-warm-halo)"/>
 <ellipse cx="294" cy="590" rx="65" ry="72" fill="url(#cabin-window-near)"/>
 <ellipse cx="352" cy="605" rx="51" ry="66" fill="url(#cabin-window-near)"/>
 <g fill="#fff0b2" opacity=".26"><path d="M244 550L261 554L261 594L244 591Z"/><path d="M278 556L312 562L312 612L278 607Z"/><path d="M324 567L351 572L351 621L324 617Z"/><path d="M363 575L374 578L374 631L363 628Z"/></g>
 <ellipse cx="348" cy="661" rx="123" ry="26" fill="url(#cabin-warm-halo)" opacity=".6"/>
 </svg>`;
 scene.insertBefore(light,scene.querySelector('.hero__foreground'));
 // Reuse responsive landscape rules and its saved per-layer offsets, including
 // late composition loading. No image resampling or independent window drift.
 function registerLight(){
  for(const name of ['--landscape-x','--landscape-y','--landscape-scale']){
   const value=source.style.getPropertyValue(name);
   if(value)light.style.setProperty(name,value);else light.style.removeProperty(name);
  }
 }
 new MutationObserver(registerLight).observe(source,{attributes:true,attributeFilter:['style']});
 registerLight();
})();
