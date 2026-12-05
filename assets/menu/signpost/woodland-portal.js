/* One painted mask for the live menu and the actual destination document. */
(() => {
  'use strict';
  const root=document.documentElement;
  const reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const routes={woodland:'/verkennen/boshuis/',heathland:'/verkennen/heidehuis/',lakeside:'/verkennen/waterhuis/',shop:'/shop/',home:'/'};
  let busy=false;
  // Retire the former still-image handoff, including records from cached pages.
  try{sessionStorage.removeItem('veluwe-woodland-hero-v1');}catch(_){}
  root.classList.remove('woodland-dream-arriving','woodland-dream-covered');
  async function paintReveal(current,origin,{signal,reverse=false,external=false}={}) {
    // Reuse the real painted CTA's alpha only (its lettering/color is discarded).
    // The same stationary HTML hero sits inside a painted alpha mask, so the final crop
    // is identical to the page below. No raster screenshot or image resampling.
    const brushSource='/assets/painted-button-v2/03.webp';
    const brush=new Image();brush.src=brushSource;await brush.decode();
    if(signal?.aborted)return;
    const width=innerWidth,height=innerHeight;
    const stamp=document.createElement('canvas');stamp.width=stamp.height=1024;
    const ink=stamp.getContext('2d');ink.translate(512,512);ink.rotate(-.48);ink.scale(-1,1);
    ink.drawImage(brush,-400,-268,800,536);
    const mask=`url("${stamp.toDataURL()}")`;
    const surface=external?current.plane:document.createElement('div');
    if(!external){surface.className='woodland-paint-surface';surface.append(current.paper,current.plane);}
    Object.assign(surface.style,{maskImage:mask,WebkitMaskImage:mask,maskRepeat:'no-repeat',WebkitMaskRepeat:'no-repeat',maskSize:'0px 0px',WebkitMaskSize:'0px 0px'});
    if(external){
      surface.style.setProperty('z-index','2147483647','important');
    }else current.element.append(surface);
    const cx=origin.x+origin.width*.52,cy=origin.y+origin.height*.48;
    const angle=-.48,co=Math.cos(angle),si=Math.sin(angle),aspect=.67;
    // Extra room accounts for the transparent margins and tapered brush end.
    const radius=Math.max(...[[0,0],[width,0],[width,height],[0,height]].map(([x,y])=>{
      const dx=x-cx,dy=y-cy;return Math.hypot(dx*co+dy*si,(-dx*si+dy*co)/aspect);
    }))*1.65+160;
    const transform=(layer,r)=>{
      const size=Math.max(.01,r*2.56);
      layer.style.maskSize=layer.style.WebkitMaskSize=`${size}px ${size}px`;
      layer.style.maskPosition=layer.style.WebkitMaskPosition=`${cx-size/2}px ${cy-size/2}px`;
    };
    if(reverse)transform(surface,radius);
    if(external)surface.style.opacity='1';else current.element.style.visibility='visible';
    let raf=0,settled=false;
    return new Promise(resolve=>{
      const finish=()=>{
        if(settled)return;settled=true;cancelAnimationFrame(raf);
        if(external){
          for(const property of ['mask-image','mask-repeat','mask-size','mask-position','-webkit-mask-image','-webkit-mask-repeat','-webkit-mask-size','-webkit-mask-position'])surface.style.removeProperty(property);
          surface.style.setProperty('z-index','2147483646','important');
        }else{
          if(reverse)current.element.style.visibility='hidden';
          current.element.append(current.paper,current.plane);surface.remove();
        }
        signal?.removeEventListener('abort',finish);
        removeEventListener('resize',finish);document.removeEventListener('visibilitychange',visibility);
        reduced.removeEventListener('change',motion);removeEventListener('pagehide',finish);
        root.dataset.woodlandPaintProgress=reverse?'0':'1';
        root.dataset.woodlandPaintTiming=JSON.stringify({frames,maxGap:Math.round(maxGap)});resolve();
      };
      const visibility=()=>{if(document.hidden)finish();};
      const motion=()=>{if(reduced.matches)finish();};
      signal?.addEventListener('abort',finish,{once:true});
      addEventListener('resize',finish);document.addEventListener('visibilitychange',visibility);
      reduced.addEventListener('change',motion);addEventListener('pagehide',finish,{once:true});
      const start=performance.now();let frames=0,last=start,maxGap=0;
      const tick=now=>{
        if(settled)return;
        frames++;maxGap=Math.max(maxGap,now-last);last=now;
        const progress=Math.min(1,(now-start)/850);
        const position=reverse?1-progress:progress;
        const eased=position*position*(3-2*position);
        transform(surface,radius*eased);
        root.dataset.woodlandPaintProgress=position.toFixed(3);
        if(progress===1)finish();else raf=requestAnimationFrame(tick);
      };
      raf=requestAnimationFrame(tick);
    });
  }
  async function menuPaint(menu,origin,signal,reverse=false){
    const plane=menu.querySelector('.woodland-menu__inner');
    const paper=document.createElement('div');
    try{await paintReveal({element:menu,paper,plane},origin,{signal,reverse});}
    finally{paper.remove();}
  }
  async function navigate(url,id){
    if(busy||window.veluweMenu?.isClosing)return;
    const menu=document.querySelector('#woodland-menu');if(!menu?.open)return;
    window.veluweMenu?.finishOpening();
    busy=true;root.classList.add('woodland-dream-departing');menu.setAttribute('aria-busy','true');
    try{
      await window.veluweSignpost?.prepare();window.veluweSignpost?.beginNavigation(id);
      const cloud=menu.querySelector(`.woodland-hero-dream[data-page="${id}"]`);
      const previewBounds=cloud?.getBoundingClientRect();
      const bounds=previewBounds?.width?previewBounds:menu.querySelector(`[data-signpost="${id}"]`)?.getBoundingClientRect()||{x:innerWidth*.75,y:innerHeight*.25,width:0,height:0};
      const origin={x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height};
      // No preview artwork is substituted. The host reveals the live ready iframe.
      if(window.veluweNavigation){
        if(reduced.matches)await window.veluweMenu?.close({animate:false,restoreFocus:false,force:true});
        await window.veluweNavigation.navigate(url.href,reduced.matches?{}:{painted:{origin}});
        await window.veluweMenu?.close({animate:false,restoreFocus:false,force:true});
      }else location.assign(url.href);
    }catch(error){
      console.warn('Painted page navigation recovery:',error);location.assign(url.href);
    }finally{
      busy=false;root.classList.remove('woodland-dream-departing');menu.removeAttribute('aria-busy');
    }
  }
  window.veluweWoodlandPortal={navigate,
    openMenu:(menu,origin,signal)=>menuPaint(menu,origin,signal),
    closeMenu:(menu,origin)=>menuPaint(menu,origin,null,true),
    revealDocument:(frame,origin)=>paintReveal({element:frame.ownerDocument.body,plane:frame},origin,{external:true}),
    get busy(){return busy;},get style(){return 'live-page-painted-reveal';}
  };
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest?.('a[data-signpost]');
    if(!link||link.download||link.target&&link.target!=='_self')return;
    const id=link.dataset.signpost,url=new URL(link.href);
    if(url.origin!==location.origin||routes[id]!==url.pathname)return;
    event.preventDefault();event.stopImmediatePropagation();navigate(url,id);
  },true);
})();
