/* One phone camera moves the existing room and its matching hotspots together. */
(() => {
  'use strict';
  const shop=document.querySelector('.woodland-shop .shop');
  const wide=document.querySelector('#wideControls');
  const scene=document.querySelector('#wideScene');
  if(!shop||!wide||!scene)return;
  const root=document.documentElement,body=document.body;
  const phone=matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
  const motion=window.veluweMotion?.query||matchMedia('(prefers-reduced-motion:reduce)');
  const lifetime=new AbortController(),options={signal:lifetime.signal};
  const on=(target,name,handler,extra={})=>target.addEventListener(name,handler,{...options,...extra});
  const nav=document.createElement('nav');
  nav.className='shop-pan-controls';nav.hidden=true;
  nav.setAttribute('translate','no');
  nav.innerHTML='<button type="button" data-shop-pan="left"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg></button><span class="shop-pan__copy"><span id="shop-pan-hint" class="shop-pan__hint"></span><span class="shop-pan__place" aria-hidden="true"></span></span><button type="button" data-shop-pan="right"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button><span class="sr-only shop-pan__status" role="status" aria-live="polite"></span>';
  shop.append(nav);
  const left=nav.querySelector('[data-shop-pan=left]'),right=nav.querySelector('[data-shop-pan=right]');
  const hint=nav.querySelector('.shop-pan__hint'),place=nav.querySelector('.shop-pan__place'),status=nav.querySelector('.shop-pan__status');
  let pan=0,panY=0,limit=0,limitY=0,fraction=.5,fractionY=.5,frame=0,drag=null,keyboard=false,retired=false,suppressUntil=0;
  let lastZone=-1;
  const t=(en,nl)=>root.lang.startsWith('nl')?nl:en;
  const active=()=>phone.matches&&!retired&&body.dataset.view==='wide'&&body.dataset.shopClosed!=='true'&&root.dataset.theme!=='night'&&!root.classList.contains('woodland-menu-open')&&!document.querySelector('dialog[open]');
  const clamp=value=>Math.max(-limit,Math.min(limit,value));
  const clampY=value=>Math.max(-limitY,Math.min(limitY,value));
  const vertical=()=>limit<1&&limitY>1;
  function arrowLabels(){
    left.setAttribute('aria-label',vertical()?t('Look up in the shop','Kijk omhoog in de winkel'):t('Look left in the shop','Kijk links in de winkel'));
    right.setAttribute('aria-label',vertical()?t('Look down in the shop','Kijk omlaag in de winkel'):t('Look right in the shop','Kijk rechts in de winkel'));
  }
  function paint(){
    fraction=limit>0?(limit-pan)/(2*limit):.5;
    fractionY=limitY>0?(limitY-panY)/(2*limitY):.5;
    shop.style.setProperty('--shop-pan-x',`${phone.matches?pan:0}px`);
    if(phone.matches){
      const width=shop.clientWidth,height=shop.clientHeight,artWidth=scene.offsetWidth,artHeight=scene.offsetHeight;
      const view=body.dataset.view;let scale=1,focusX=.5-pan/artWidth,focusY=.5-panY/artHeight;
      if(['merch-entering','merch'].includes(view)){
        scale=1.24;focusX=.5-(parseFloat(shop.style.getPropertyValue('--merch-shift-x'))||0)/180;
        focusY=.5-(parseFloat(shop.style.getPropertyValue('--merch-shift-y'))||0)/180;
      }else if(['berry-entering','berries'].includes(view)){scale=1.2;focusX=.22;focusY=.48;}
      else if(['arcade-entering','arcade'].includes(view)){scale=1.2;focusX=.85;focusY=.66;}
      else if(view==='close'){scale=1.1;focusX=.53;focusY=.43;}
      const x=Math.max(width-artWidth*scale,Math.min(0,width*.5-focusX*artWidth*scale));
      const y=Math.max(height-artHeight*scale,Math.min(0,height*.5-focusY*artHeight*scale));
      shop.style.setProperty('--phone-camera-x',`${x-width*.5}px`);
      shop.style.setProperty('--phone-camera-y',`${y-height*.5}px`);
      shop.style.setProperty('--phone-camera-scale',String(scale));
    }
    shop.style.setProperty('--shop-pan-y',`${phone.matches?panY:0}px`);
    shop.dataset.panPosition=fraction.toFixed(3);
    shop.dataset.panX=pan.toFixed(1);shop.dataset.panY=panY.toFixed(1);
    const axis=vertical()?'vertical':'horizontal';
    if(nav.dataset.axis!==axis){nav.dataset.axis=axis;lastZone=-1;arrowLabels();}
    left.disabled=vertical()?panY>=limitY-.5:pan>=limit-.5;
    right.disabled=vertical()?panY<=-limitY+.5:pan<=-limit+.5;
    const zone=vertical()?3:fraction<.34?0:fraction>.66?2:1;
    if(zone!==lastZone){lastZone=zone;place.textContent=[t('Left shelves','Linker planken'),t('At the counter','Bij de toonbank'),t('Games corner','Speelhoek'),t('Look around','Kijk rond')][zone];}
  }
  function announce(){status.textContent=place.textContent;}
  function cancelAnimation(){if(frame){cancelAnimationFrame(frame);frame=0;}}
  function move(value,animate=false,y=panY){
    cancelAnimation();const target=clamp(value),targetY=clampY(y);
    if(!animate||motion.matches||Math.hypot(target-pan,targetY-panY)<1){pan=target;panY=targetY;paint();return;}
    const start=pan,startY=panY,at=performance.now();
    function tick(now){
      frame=0;if(!active())return;
      const progress=Math.min(1,(now-at)/260);
      const ease=1-Math.pow(1-progress,3);
      pan=start+(target-start)*ease;panY=startY+(targetY-startY)*ease;paint();
      if(progress<1)frame=requestAnimationFrame(tick);else announce();
    }
    frame=requestAnimationFrame(tick);
  }
  function cancelDrag(){
    if(!drag)return;
    const id=drag.id;drag=null;delete shop.dataset.panning;
    if(shop.hasPointerCapture(id))shop.releasePointerCapture(id);
  }
  function sync(){
    const available=active();nav.hidden=!available||(limit<1&&limitY<1);
    if(phone.matches){wide.tabIndex=0;wide.setAttribute('aria-describedby','shop-pan-hint');wide.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown Home End');}
    else{wide.removeAttribute('tabindex');wide.removeAttribute('aria-describedby');wide.removeAttribute('aria-keyshortcuts');}
    if(!available){cancelDrag();cancelAnimation();}
    paint();
  }
  function resize(){
    const position=fraction,positionY=fractionY;cancelDrag();cancelAnimation();
    limit=Math.max(0,(scene.offsetWidth-shop.clientWidth)/2);
    limitY=Math.max(0,(scene.offsetHeight-shop.clientHeight)/2);
    pan=limit*(1-2*position);panY=limitY*(1-2*positionY);paint();sync();
  }
  function language(){
    nav.setAttribute('aria-label',t('Explore the shop','Verken de winkel'));
    arrowLabels();
    hint.textContent=t('Drag to explore','Sleep om te ontdekken');
    lastZone=-1;paint();
  }
  function step(direction){
    if(!active())return;
    if(vertical())move(pan,true,panY+direction*shop.clientHeight*.55);
    else move(pan+direction*shop.clientWidth*.7,true);
    if(motion.matches)announce();
  }
  on(left,'click',()=>step(1));on(right,'click',()=>step(-1));
  on(shop,'pointerdown',event=>{
    keyboard=false;
    if(!event.isPrimary){cancelDrag();return;}
    if(!active()||event.button!==0||event.target.closest('.shop-pan-controls,.merch-bag,.shop-header,input,select,textarea,[contenteditable=true]'))return;
    cancelAnimation();drag={id:event.pointerId,x:event.clientX,y:event.clientY,start:pan,startY:panY,active:false};
  });
  on(shop,'pointermove',event=>{
    if(!drag||event.pointerId!==drag.id||!active())return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.active){
      if(limitY<1&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){cancelDrag();return;}
      if(limit<1&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)){cancelDrag();return;}
      if(Math.hypot(dx,dy)<8)return;
      drag.active=true;shop.dataset.panning='true';shop.setPointerCapture(event.pointerId);
    }
    event.preventDefault();move(drag.start+dx,false,drag.startY+dy);
  },{passive:false});
  function endDrag(event){
    if(!drag||event.pointerId!==drag.id)return;
    if(drag.active){suppressUntil=performance.now()+450;announce();}
    cancelDrag();
  }
  on(shop,'pointerup',endDrag);on(shop,'pointercancel',endDrag);
  on(shop,'lostpointercapture',event=>{if(event.target===shop&&drag?.id===event.pointerId)cancelDrag();});
  on(shop,'click',event=>{
    if(performance.now()<suppressUntil&&!event.target.closest('.shop-pan-controls')){event.preventDefault();event.stopImmediatePropagation();}
  },{capture:true});
  on(shop,'dragstart',event=>{if(active())event.preventDefault();});
  on(document,'keydown',event=>{
    if(event.key==='Tab')keyboard=true;
    if(!active()||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.target.closest('input,select,textarea,[contenteditable=true]'))return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();keyboard=true;step(event.key==='ArrowLeft'?1:-1);
    }else if(event.key==='ArrowUp'||event.key==='ArrowDown'){
      event.preventDefault();keyboard=true;move(pan,true,panY+(event.key==='ArrowUp'?1:-1)*shop.clientHeight*.55);if(motion.matches)announce();
    }else if(event.key==='Home'||event.key==='End'){
      event.preventDefault();keyboard=true;
      if(vertical())move(pan,true,event.key==='Home'?limitY:-limitY);
      else move(event.key==='Home'?limit:-limit,true);
      if(motion.matches)announce();
    }
  });
  on(wide,'focusin',event=>{
    if(!active()||!keyboard||!event.target.closest('.hotspot-board'))return;
    const rect=event.target.getBoundingClientRect(),bounds=shop.getBoundingClientRect();
    const center=rect.left+rect.width/2;
    let x=pan,y=panY;
    if(rect.left<bounds.left+12||rect.right>bounds.right-12)x+=bounds.left+bounds.width/2-center;
    if(limitY>1&&(rect.top<bounds.top+128||rect.bottom>bounds.bottom-90))y+=bounds.top+bounds.height*.5-(rect.top+rect.height/2);
    if(x!==pan||y!==panY)move(x,true,y);
  });
  on(document,'veluwe:language-change',language);
  on(document,'visibilitychange',()=>{if(document.hidden){cancelDrag();cancelAnimation();}});
  on(phone,'change',resize);on(motion,'change',()=>{if(motion.matches){cancelAnimation();paint();}});
  const bodyObserver=new MutationObserver(sync);bodyObserver.observe(body,{attributes:true,attributeFilter:['data-view','data-shop-closed']});
  const rootObserver=new MutationObserver(sync);rootObserver.observe(root,{attributes:true,attributeFilter:['class','data-theme']});
  const modalObserver=new MutationObserver(sync);modalObserver.observe(shop,{subtree:true,attributes:true,attributeFilter:['open']});
  const observer=new ResizeObserver(resize);observer.observe(shop);observer.observe(scene);
  on(window,'veluwe:page-retired',()=>{
    retired=true;cancelDrag();cancelAnimation();observer.disconnect();bodyObserver.disconnect();rootObserver.disconnect();modalObserver.disconnect();
    lifetime.abort();nav.remove();shop.style.removeProperty('--shop-pan-x');shop.style.removeProperty('--shop-pan-y');
  },{once:true});
  language();resize();
})();
