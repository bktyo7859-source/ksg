(() => {
  'use strict';
  const footer=document.querySelector('.forest-footer');
  if(!footer||footer.dataset.ready)return;
  footer.dataset.ready='true';
  const root=document.documentElement;
  const reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const mode=footer.querySelector('[data-footer-theme]');
  const opposite=()=>root.dataset.theme==='night'?'day':'night';
  const themeControl=()=>document.querySelector(`.theme-switch [data-scene-theme="${opposite()}"]`);
  const musicButton=footer.querySelector('[data-footer-music]');
  let musicDialog;
  if(musicButton){
    musicDialog=document.createElement('dialog');
    musicDialog.id='footer-music-credits';
    musicDialog.className='footer-music-credits';
    musicDialog.setAttribute('aria-labelledby','footer-music-credits-title');
    musicDialog.setAttribute('data-lenis-prevent','');
    musicDialog.setAttribute('translate','no');
    musicDialog.innerHTML=`
      <header class="footer-music-credits__header"><h2 id="footer-music-credits-title" data-credit-en="Music credits" data-credit-nl="Muziekcredits">Music credits</h2><button type="button" class="footer-music-credits__close" data-close-footer-credits aria-label="Close music credits">×</button></header>
      <div class="footer-music-credits__tracks">
        <section><p class="footer-music-credits__setting" data-credit-en="DAYTIME" data-credit-nl="OVERDAG">DAYTIME</p><h3>Almost New</h3><p><a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1800008" target="_blank" rel="noopener noreferrer">Kevin MacLeod (incompetech.com)</a><br><span data-credit-en="Licensed under" data-credit-nl="Licentie:">Licensed under</span> <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.</p></section>
        <section><p class="footer-music-credits__setting" data-credit-en="NIGHTTIME" data-credit-nl="BIJ NACHT">NIGHTTIME</p><h3>Midvinter</h3><p><a href="https://www.scottbuckley.com.au/library/midvinter/" target="_blank" rel="noopener noreferrer">Scott Buckley</a> — <span data-credit-en="released under" data-credit-nl="uitgebracht onder">released under</span> <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.<br><a href="https://www.scottbuckley.com.au/" target="_blank" rel="noopener noreferrer">www.scottbuckley.com.au</a></p></section>
        <section><p class="footer-music-credits__setting" data-credit-en="THE SHOP" data-credit-nl="DE BOSWINKEL">THE SHOP</p><h3>Furniture Shop</h3><p><a href="https://opengameart.org/content/furniture-shop" target="_blank" rel="noopener noreferrer">SkyleTheFrench · OpenGameArt.org</a><br><span data-credit-en="Released under" data-credit-nl="Uitgebracht onder">Released under</span> <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0 Universal</a>.</p></section>
      </div><p class="footer-music-credits__note" data-credit-en="Looped playback with gentle fades and volume adjustments." data-credit-nl="De muziek wordt herhaald afgespeeld, met zachte overgangen en aangepast volume.">Looped playback with gentle fades and volume adjustments.</p>`;
    document.body.append(musicDialog);
    musicButton.addEventListener('click',()=>{
      if(!musicDialog.open)musicDialog.showModal();
      musicDialog.querySelector('[data-close-footer-credits]').focus({preventScroll:true});
    });
    musicDialog.querySelector('[data-close-footer-credits]').addEventListener('click',()=>musicDialog.close());
    musicDialog.addEventListener('close',()=>musicButton.focus({preventScroll:true}));
  }
  function translate(){
    const nl=root.lang==='nl',lang=nl?'nl':'en';
    footer.querySelectorAll('[data-footer-en]').forEach(el=>{
      const value=el.getAttribute(`data-footer-${lang}`);
      if(el.textContent!==value)el.textContent=value;
    });
    footer.querySelector('nav').setAttribute('aria-label',nl?'Footernavigatie':'Footer navigation');
    if(musicDialog){
      musicDialog.querySelectorAll('[data-credit-en]').forEach(el=>{el.textContent=el.getAttribute(`data-credit-${lang}`);});
      musicDialog.querySelector('[data-close-footer-credits]').setAttribute('aria-label',nl?'Sluit de muziekcredits':'Close music credits');
    }
    const next=opposite();
    mode.textContent=nl?(next==='night'?'Bij nacht':'Overdag'):(next==='night'?'At night':'By day');
    mode.setAttribute('aria-label',nl?`Wissel naar ${next==='night'?'nacht':'dag'}weergave`:`Switch to ${next} mode`);
    mode.disabled=Boolean(themeControl()?.disabled);
  }
  mode.addEventListener('click',()=>{
    const control=themeControl();
    if(control){if(!control.disabled)control.click();return;}
    // Standalone scenes have no toolbar; the footer still changes their theme.
    const theme=opposite();root.dataset.theme=theme;window.veluweIncomingTheme=theme;
    try{localStorage.setItem('veluwe-scene-theme',theme);}catch(_){}
    const url=new URL(location.href);
    if(url.searchParams.has('theme')){url.searchParams.set('theme',theme);history.replaceState(history.state,'',url);}
    document.dispatchEvent(new CustomEvent('veluwe:theme-change',{detail:{theme}}));
  });
  footer.querySelectorAll('[data-footer-scroll]').forEach(link=>link.addEventListener('click',event=>{
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const target=document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if(!target)return;
    event.preventDefault();
    if(!target.hasAttribute('tabindex'))target.tabIndex=-1;
    target.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
    target.focus({preventScroll:true});
  }));
  const themeObserver=new MutationObserver(translate);
  themeObserver.observe(root,{attributes:true,attributeFilter:['lang','data-theme']});
  const controlsObserver=new MutationObserver(translate);
  const switcher=document.querySelector('.theme-switch');
  if(switcher)controlsObserver.observe(switcher,{subtree:true,attributes:true,attributeFilter:['disabled']});
  const scene=footer.querySelector('.forest-footer__scene');
  const foliage=scene?.querySelector('.forest-footer__foreground');
  if(foliage&&window.veluweFireflyField)window.veluweFireflyField(foliage,scene,
    [[.04,.19],[.06,.4],[.08,.58],[.94,.22],[.96,.43],
     [.92,.59],[.16,.66],[.32,.63],[.49,.65],[.67,.62],
     [.82,.69],[.06,.81],[.23,.78],[.41,.83],[.58,.79],
     [.75,.85],[.93,.8],[.13,.94],[.51,.93],[.86,.95]],'footer',false,
    {home:true,fit:true,fullResolution:true,avoid:'.forest-footer__nav'});
  translate();
  addEventListener('veluwe:page-retired',()=>{themeObserver.disconnect();controlsObserver.disconnect();},{once:true});
})();
