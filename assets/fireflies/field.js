/* Shared original Veluwe firefly marks and reflected foliage light. */
(() => {
  'use strict';
  if(window.veluweFireflyField)return;
  const root=document.documentElement;
  const reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  function addField(bank,host,points,prefix='stay',onArtwork=false,options={}) {
  if (host.querySelector(`.${prefix}-fireflies`)) return;
  const lights = points.map(([x,y],index)=>({x,y,scale:.58+(index%5)*.09,
    drift:(index%2?-1:1)*(29+index%4*9),rise:24+index%5*5,
    period:8.7+index%7*.67,phase:index*1.31}));
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class',`${prefix}-fireflies${options.home?' home-firefly-field':''}`);
  svg.dataset.fireflyField=prefix;svg.dataset.count=String(points.length);
  svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  svg.setAttribute('preserveAspectRatio','none');
  svg.innerHTML = `<defs>
    <radialGradient id="${prefix}-firefly-halo"><stop stop-color="#ffe695" stop-opacity=".65"/><stop offset=".25" stop-color="#ffdc73" stop-opacity=".28"/><stop offset="1" stop-color="#eeb945" stop-opacity="0"/></radialGradient>
    <radialGradient id="${prefix}-firefly-core"><stop stop-color="#fff7cf" stop-opacity=".95"/><stop offset=".25" stop-color="#ffe995" stop-opacity=".8"/><stop offset="1" stop-color="#f4bd40" stop-opacity="0"/></radialGradient>
  </defs>${lights.map(()=>`<g class="${prefix}-firefly"><circle r="34" fill="url(#${prefix}-firefly-halo)"/><circle r="16" fill="url(#${prefix}-firefly-core)"/><ellipse cx="0" cy="0" rx="3" ry="4" fill="#fff4c4"/><ellipse cx="-.3" cy="-.4" rx="1.4" ry="2.2" fill="#fffbe5"/></g>`).join('')}`;
  const marks = [...svg.querySelectorAll(`.${prefix}-firefly`)];
  const reflection = document.createElement('canvas');
  reflection.className = `${prefix}-firefly-reflection${options.home?' home-firefly-reflection':''}`;reflection.setAttribute('aria-hidden','true');
  reflection.dataset.lightSource = onArtwork?'transition-art-alpha-only':'foreground-bank-alpha-only';
  const lit = document.createElement('canvas');
  const context = reflection.getContext('2d'), litContext = lit.getContext('2d');
  host.append(reflection,svg);
  let prepared=false,near=false,retired=false,frame=0,previous=0,elapsed=0,lastPaint=0;
  let introVisible=root.classList.contains('is-intro-loading');
  let width=0,height=0,bankX=0,bankY=0,bankWidth=0,bankHeight=0;
  let exclusions=[];

  function layout() {
    const parent = host.getBoundingClientRect(), art = bank.getBoundingClientRect();
    width=onArtwork?art.width:host.clientWidth;height=onArtwork?art.height:host.clientHeight;
    bankX=onArtwork?0:art.left-parent.left;bankY=onArtwork?0:art.top-parent.top;
    bankWidth=art.width;bankHeight=art.height;
    exclusions=options.avoid?[...host.querySelectorAll(options.avoid)].map(el=>{
      const r=el.getBoundingClientRect();return {left:r.left-parent.left-20,right:r.right-parent.left+20,top:r.top-parent.top-20,bottom:r.bottom-parent.top+20};
    }):[];
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    const artPosition={left:`${art.left-parent.left}px`,top:`${art.top-parent.top}px`,width:`${bankWidth}px`,height:`${bankHeight}px`};
    Object.assign(reflection.style,artPosition);
    if (onArtwork) Object.assign(svg.style,artPosition);
    if (root.dataset.theme !== 'night') return;
    // These canvases contain only soft light; the painting stays full resolution.
    const resolution=options.fullResolution?Math.min(devicePixelRatio||1,2):1;
    const nextWidth=Math.min(options.fullResolution?(bank.naturalWidth||2172):768,Math.ceil(bankWidth*resolution),bank.naturalWidth||2172);
    const nextHeight=Math.round(nextWidth*(options.fit?bankHeight/Math.max(1,bankWidth):(bank.naturalHeight||1024)/(bank.naturalWidth||2172)));
    if (lit.width!==nextWidth || lit.height!==nextHeight) {
      reflection.width=lit.width=nextWidth;reflection.height=lit.height=nextHeight;prepared=false;
    }
    if (!prepared && bank.complete && bank.naturalWidth) {
      litContext.clearRect(0,0,lit.width,lit.height);
      litContext.filter='brightness(1.85) saturate(1.02) sepia(.18)';
      if (options.fit && getComputedStyle(bank).objectFit==='cover') {
        const scale=Math.max(lit.width/bank.naturalWidth,lit.height/bank.naturalHeight);
        const w=bank.naturalWidth*scale,h=bank.naturalHeight*scale;
        litContext.drawImage(bank,(lit.width-w)/2,(lit.height-h)/2,w,h);
      } else litContext.drawImage(bank,0,0,lit.width,lit.height);
      litContext.filter='none';prepared=true;
    }
    paint(elapsed);
  }
  function paint(time) {
    const sx=reflection.width/Math.max(1,bankWidth),sy=reflection.height/Math.max(1,bankHeight);
    const bounds=svg.getBoundingClientRect();
    const reflect=prepared && lit.width>0 && lit.height>0 && bankWidth>0 && bankHeight>0 && bounds.top+bankY<innerHeight && bounds.top+bankY+bankHeight>0;
    context.globalCompositeOperation='source-over';context.clearRect(0,0,reflection.width,reflection.height);
    lights.forEach((light,index)=>{
      const phase=time*Math.PI*2/light.period+light.phase;
      let x=light.x*width+(Math.sin(phase)+.2*Math.sin(phase*1.73+index))*light.drift;
      let y=light.y*height+(Math.sin(phase+.7)+.3*Math.sin(phase*.63+index))*light.rise;
      const flee=window.veluweInsectCursor?.offset(marks[index],bounds.left+x,bounds.top+y) || [0,0];
      x+=flee[0];y+=flee[1];
      const obscuresCopy=exclusions.some(r=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom);
      marks[index].style.display=obscuresCopy?'none':'';
      if(obscuresCopy)return;
      const breath=.72+(.5+.5*Math.sin(time*1.1+light.phase))*.28;
      marks[index].setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${light.scale})`);
      marks[index].style.opacity=String(breath);
      if (!reflect) return;
      const cx=(x-bankX)*sx,cy=(y-bankY)*sy,radius=148*light.scale*sx;
      if (cx+radius<0 || cx-radius>reflection.width || cy+radius<0 || cy-radius>reflection.height) return;
      const glow=context.createRadialGradient(cx,cy,1,cx,cy,radius);
      glow.addColorStop(0,`rgba(255,255,255,${.92*breath})`);
      glow.addColorStop(.27,`rgba(255,255,255,${.64*breath})`);
      glow.addColorStop(.65,`rgba(255,255,255,${.25*breath})`);
      glow.addColorStop(1,'rgba(255,255,255,0)');
      context.fillStyle=glow;context.fillRect(cx-radius,cy-radius,radius*2,radius*2);
    });
    if (reflect) {
      // This intersection preserves the original transparent silhouette. No
      // light is painted onto the paper, cabin skies, backdrop or pond behind.
      context.globalCompositeOperation='source-in';context.drawImage(lit,0,0);
      context.globalCompositeOperation='source-over';
    }
  }
  const active=()=>near&&!retired&&!document.hidden&&root.dataset.theme==='night'&&!root.classList.contains('is-intro-loading')&&(!options.visible||options.visible());
  function tick(now) {
    frame=0;if (!active()) {svg.dataset.animating='false';return;}
    if (previous) elapsed+=Math.min(now-previous,80)/1000;previous=now;
    if (now-lastPaint>=32) {paint(elapsed);lastPaint=now;}
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    const running=active();
    const animating=String(running&&!reduced.matches);
    if(svg.dataset.animating!==animating)svg.dataset.animating=animating;
    if (!running || reduced.matches) {
      if (frame) cancelAnimationFrame(frame);frame=0;previous=0;
      if (running) layout();
      return;
    }
    if (frame) return;
    previous=0;layout();frame=requestAnimationFrame(tick);
  }
  new IntersectionObserver(entries=>{near=entries[0].isIntersecting;sync();},{rootMargin:'120px'}).observe(onArtwork?bank:host);
  new ResizeObserver(layout).observe(host);
  addEventListener('resize',layout);bank.addEventListener('load',()=>{prepared=false;layout();sync();});
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
  new MutationObserver(()=>{
    const visible=root.classList.contains('is-intro-loading');
    if (visible===introVisible) return;
    introVisible=visible;sync();
  }).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
  addEventListener('veluwe:page-retired',()=>{retired=true;sync();});
  addEventListener('pagehide',()=>{retired=true;sync();});
  addEventListener('pageshow',()=>{retired=false;sync();});
  if(options.home){
    const onScroll=()=>{if(near&&root.dataset.theme==='night')sync();};
    addEventListener('scroll',onScroll,{passive:true});
    addEventListener('veluwe:pond-focus',sync);
    document.addEventListener('veluwe:language-change',layout);
    addEventListener('veluwe:page-retired',()=>{
      removeEventListener('scroll',onScroll);removeEventListener('veluwe:pond-focus',sync);
      document.removeEventListener('veluwe:language-change',layout);
    },{once:true});
  }
  layout();sync();
  }
  window.veluweFireflyField=addField;
})();
