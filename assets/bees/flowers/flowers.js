(() => {
  'use strict';
  if (window.veluweBees) return;
  const root = document.documentElement;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const fields = [];
  let foregroundStage = null;
  let retired = false, frame = 0, elapsed = 0, previous = 0, lastSample = 0, lastPaint = 0;
  let scrollFrame = 0, sampleOnTick = false;
  let snapshot = {visible:0, nearby:0, weighted:0, volume:0};
  const clamp = value => Math.max(0, Math.min(1, value));
  function flightArea(x,y,bounds,field) {
    if (field.id==='hero-heather') {
      // Give each bee its own flower-side home. Clamping every centre by the
      // full flight radius pulled neighbouring bees into the same small band.
      const radiusX=Math.min(field.roamX,(bounds[2]-bounds[0])*.11,
        Math.max(0,Math.min(x-bounds[0],bounds[2]-x))*.8);
      const radiusY=Math.min(field.roamY,(bounds[3]-bounds[1])*.11,
        Math.max(0,Math.min(y-bounds[1],bounds[3]-y))*.8);
      return {radiusX,radiusY,centerX:x,centerY:y};
    }
    const radiusShare=.42;
    const radiusX = Math.min(field.roamX,(bounds[2]-bounds[0])*radiusShare);
    const radiusY = Math.min(field.roamY,(bounds[3]-bounds[1])*radiusShare);
    return {radiusX,radiusY,centerX:Math.max(bounds[0]+radiusX,Math.min(bounds[2]-radiusX,x)),
      centerY:Math.max(bounds[1]+radiusY,Math.min(bounds[3]-radiusY,y))};
  }
  function stage() {
    if (!foregroundStage) {
      document.body.classList.add('bee-stage-host');
      foregroundStage=document.createElement('div');
      foregroundStage.className='bee-foreground-stage';
      foregroundStage.setAttribute('aria-hidden','true');
      document.body.append(foregroundStage);
    }
    return foregroundStage;
  }
  function setDepth(field,count) {
    const frontCount=Math.round(count*field.foregroundRatio);
    let order=0;
    for(const mark of field.marks) {
      if (!mark.selected) continue;
      const front=order++<frontCount;
      mark.element.dataset.depth=front?'foreground':'behind';
      const parent=front?field.foregroundLayer:field.layer;
      if(mark.element.parentElement!==parent)parent.append(mark.element);
    }
  }
  const dayVisible = () => !retired && !document.hidden && root.dataset.theme !== 'night' && !root.classList.contains('is-intro-loading');
  let dayShown = dayVisible();
  const hasNearField = () => fields.some(field => field.ready && field.near);
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const field = fields.find(item => item.layer === entry.target);
      if (field) field.near = entry.isIntersecting;
    }
    sync();
  }, {rootMargin:'120px'});

  function addField(id, host, image, artWidth, artHeight, points, options = {}) {
    if (!host || !image) return;
    if (getComputedStyle(host).position === 'static') host.classList.add('bee-field-host');
    const layer = document.createElement('div');
    layer.className = 'flower-bees';
    layer.dataset.beeField = id;
    layer.setAttribute('aria-hidden', 'true');
    const field = {id,host,image,layer,artWidth,artHeight,near:false,ready:false,width:0,height:0,
      soundWeight:options.soundWeight ?? 1, minSize:options.minSize ?? 12,
      maxSize:options.maxSize ?? 25, size:options.size ?? 29,
      matchBankSize:options.matchBankSize || false,
      roamX:options.roamX ?? 100, roamY:options.roamY ?? 65,
      patches:options.patches || null,
      foregroundRatio:options.foregroundRatio || 0,foregroundLayer:null,
      clip:options.clip || host, marks:[]};
    if(field.foregroundRatio) {
      field.foregroundLayer=layer.cloneNode();
      field.foregroundLayer.dataset.depth='foreground';
      stage().append(field.foregroundLayer);
    }
    if (options.zIndex !== undefined) layer.style.zIndex = options.zIndex;
    field.marks = points.map(([x,y,patch], index) => {
      const bounds = patch || [Math.max(0,x-field.roamX*1.3),Math.max(0,y-field.roamY*1.3),
        Math.min(artWidth,x+field.roamX*1.3),Math.min(artHeight,y+field.roamY*1.3)];
      const flight = flightArea(x,y,bounds,field);
      const element = document.createElement('span');
      element.className = 'flower-bee';
      element.style.cssText = `left:${flight.centerX/artWidth*100}%;top:${flight.centerY/artHeight*100}%`;
      const sprite = new Image();
      sprite.src = `/assets/bees/painted-v02/bee-${String(index%6+1).padStart(2,'0')}.webp`;
      sprite.alt = ''; sprite.decoding = 'async'; sprite.draggable = false;
      element.append(sprite); layer.append(element);
      return {element,sprite,phase:index*1.31+fields.length*1.7,period:6.8+index%7*.79,
        ...flight,selected:true,scale:.84+index%5*.035};
    });
    host.append(layer); fields.push(field);
    image.addEventListener('load', layout);
    observer.observe(layer);
    Promise.allSettled(field.marks.map(mark => mark.sprite.decode())).then(() => {
      field.ready = field.marks.every(mark => mark.sprite.naturalWidth > 0);
      layout(); sync();
    });
  }

  function fillPatch(bounds,count,seed) {
    const points=[],width=bounds[2]-bounds[0],height=bounds[3]-bounds[1];
    // Stable, well-spaced positions across the whole flower patch. Independent
    // coordinates avoid the diagonal bands from complementary golden ratios.
    for(let index=0;index<count;index++) {
      let best=null,bestDistance=-1;
      for(let candidate=0;candidate<32;candidate++) {
        const n=index*32+candidate;
        const x=bounds[0]+width*(.06+((n*.754877666247+seed)%1)*.88);
        const y=bounds[1]+height*(.06+((n*.569840290998+seed*.71)%1)*.88);
        const distance=points.length ? Math.min(...points.map(p=>(p[0]-x)**2+(p[1]-y)**2)) : 1;
        if(distance>bestDistance){bestDistance=distance;best=[x,y,bounds];}
      }
      points.push(best);
    }
    return points;
  }
  const foreground = document.querySelector('.hero__foreground');
  const heroPatches = [[8,530,170,925],[175,645,365,930],[455,755,685,928],[960,745,1125,925],[1580,500,1670,815]];
  const phoneHeroPatches = [[780,545,1125,835],[1500,450,1670,820]];
  addField('hero-heather', document.querySelector('.hero'), foreground?.querySelector('.hero__front'), 1672, 941, [
    ...fillPatch(heroPatches[0],6,.2),...fillPatch(heroPatches[1],6,.35),
    ...fillPatch(heroPatches[2],5,.6),...fillPatch(heroPatches[3],4,.4),
    ...fillPatch(heroPatches[4],5,.8)
  ], {clip:document.querySelector('.hero'),roamX:110,roamY:70,patches:heroPatches,zIndex:10,foregroundRatio:1,matchBankSize:true,size:38,minSize:16,maxSize:25,soundWeight:.3});

  const shop=document.querySelector('[data-shop-preview]');
  if(shop){
    const bank=document.querySelector('.pond-story__bank');
    addField('pond-bank-flowers',bank?.parentElement,bank,2172,1024,[
      [190,285],[345,440],[800,475],[1120,620],[1700,565],[2130,260],
      [280,850],[690,820],[1180,790],[1760,850],[2010,820]
    ],{size:29,minSize:11,maxSize:22,roamX:65,roamY:40,soundWeight:.6,zIndex:5});
  }else{
  const bank = document.querySelector('.pond-story__bank');
  if (bank) addField('cabin-flower-bank', bank.parentElement, bank, 2172, 1024, [
    [190,285],[345,440],[510,535],[800,475],[1120,620],[1420,455],
    [1490,550],[1700,565],[1810,390],[2130,260],[280,850],[1760,850]
  ], {size:34,maxSize:23,roamX:130,roamY:80,foregroundRatio:.7});
  else {
    const border = document.querySelector('.stay-decoration--border');
    addField('cabin-flower-border', border?.parentElement, border, 2172, 724, [
      [190,285],[345,440],[510,535],[800,475],[1120,620],
      [1420,455],[1490,550],[1700,565],[1810,390],[2130,260]
    ], {size:34,maxSize:23,roamX:130,roamY:80,foregroundRatio:.7});
  }

  }

  // Footer bees stay in the flower patches of the original foreground art.
  // Keep this field local so it cannot cross the navigation or the fox.
  const footerArt=document.querySelector('.forest-footer__art');
  addField('footer-flowers',footerArt,footerArt?.querySelector('.forest-footer__foreground'),1774,887,[
    [40,555,[0,495,105,625]],
    [125,760,[65,705,210,825]],[185,790,[65,705,210,825]],
    [405,700,[320,650,515,750]],[480,695,[320,650,515,750]],
    [725,820,[665,770,800,875]],
    [1160,755,[1090,710,1260,815]],
    [1420,600,[1340,540,1505,650]],[1480,610,[1340,540,1505,650]],
    [1710,555,[1650,480,1774,640]]
  ],{clip:footerArt,size:29,minSize:10,maxSize:22,roamX:45,roamY:30,soundWeight:.45,zIndex:4});

  const cabin = root.dataset.stayPage || document.body.dataset.cabin || location.pathname.match(/\/verkennen\/(boshuis|heidehuis|waterhuis)\//)?.[1];
  const cabinPoints = {
    boshuis:[[160,610],[720,704],[950,650]],
    heidehuis:[[115,735],[450,755],[1065,825]],
    waterhuis:[[1485,762],[1585,800],[610,460]]
  };
  if (cabinPoints[cabin]) {
    addField(`${cabin}-flowers`, document.querySelector('.house-hero'), document.querySelector('#cabin-art'),
      1672,941,cabinPoints[cabin],{soundWeight:.6,maxSize:22,minSize:10,roamX:85,roamY:55,zIndex:1});

  }

  function fitVisiblePatches(field,rect) {
    const clip=field.clip.getBoundingClientRect(),sx=field.width/field.artWidth,sy=field.height/field.artHeight;
    if (!sx || !sy) return;
    const phoneHero=field.id==='hero-heather'&&innerWidth<=700;
    const margin=phoneHero?field.minSize*.6:field.maxSize*.75;
    const cover=phoneHero&&document.querySelector('.pond-story');
    const bottom=cover?Math.min(clip.bottom,cover.getBoundingClientRect().top):clip.bottom;
    // Budget the bees in the visible artwork, not the offscreen source canvas.
    // Their whole flight stays within the visible part of a flower patch.
    const view=[(Math.max(0,clip.left)+margin-rect.left)/sx,(clip.top+margin-rect.top)/sy,
      (Math.min(innerWidth,clip.right)-margin-rect.left)/sx,(bottom-margin-rect.top)/sy];
    const patches=field.patches.map((p,index)=>{
      const bounds=[Math.max(p[0],view[0]),Math.max(p[1],view[1]),Math.min(p[2],view[2]),Math.min(p[3],view[3])];
      return {bounds,index,count:0,weight:Math.pow(Math.max(0,bounds[2]-bounds[0])*Math.max(0,bounds[3]-bounds[1]),.3)};
    }).filter(p=>p.bounds[2]-p.bounds[0]>30&&p.bounds[3]-p.bounds[1]>40);
    const budget=patches.length ? Math.min(field.marks.length,phoneHero?14:field.marks.length) : 0;
    // Share the population across every visible flower group without forcing
    // a cluster into the narrow right-hand strip.
    for(let i=0;i<budget;i++) {
      const patch=patches.reduce((best,p)=>p.weight/(p.count+1)>best.weight/(best.count+1)?p:best);
      patch.count++;
    }
    const points=patches.flatMap(p=>fillPatch(p.bounds,p.count,.2+p.index*.19));
    field.marks.forEach((mark,index)=>{
      mark.selected=index<points.length;
      mark.element.style.visibility=mark.selected?'':'hidden';
      if(!mark.selected)return;
      const [x,y,bounds]=points[index];Object.assign(mark,flightArea(x,y,bounds,field));
      mark.element.style.left=`${mark.centerX/field.artWidth*100}%`;
      mark.element.style.top=`${mark.centerY/field.artHeight*100}%`;
    });
    setDepth(field,budget);
    field.layer.dataset.visibleBudget=String(budget);
  }

  function layout() {
    for (const field of fields) {
      const rect = field.image.getBoundingClientRect();
      const host = field.host.getBoundingClientRect();
      let width = rect.width, height = rect.height, dx = 0, dy = 0;
      // Vignettes are contained inside a taller art slot. Follow the painted
      // square itself rather than the letterbox above it.
      const style = getComputedStyle(field.image);
      if (style.objectFit === 'contain') {
        const ratio = Math.min(width/field.artWidth,height/field.artHeight);
        width = field.artWidth*ratio; height = field.artHeight*ratio;
        dx = (rect.width-width)/2; dy = rect.height-height;
      }
      field.width = width; field.height = height;
      Object.assign(field.layer.style,{left:`${rect.left-host.left+dx}px`,top:`${rect.top-host.top+dy}px`,width:`${width}px`,height:`${height}px`});
      if(field.foregroundLayer) {
        const body=document.body.getBoundingClientRect();
        Object.assign(field.foregroundLayer.style,{left:`${rect.left-body.left+dx}px`,top:`${rect.top-body.top+dy}px`,width:`${width}px`,height:`${height}px`});
      }
      if(field.id==='hero-heather')field.patches=innerWidth<=700?phoneHeroPatches:heroPatches;
      if(field.patches)fitVisiblePatches(field,rect);
      else setDepth(field,field.marks.length);
      // Match the actual flower-bank sprite scale, independent of the hero's
      // enlarged cover artwork on taller screens.
      const bankImage=field.matchBankSize && document.querySelector('.pond-story__bank, .stay-decoration--border');
      const spriteRatio=field.matchBankSize ? (bankImage?.getBoundingClientRect().width || innerWidth)/2172 : width/field.artWidth;
      for (const mark of field.marks) mark.element.style.width = `${Math.min(field.maxSize,Math.max(field.id==='pond-bank-flowers'&&innerWidth<=760?14:field.minSize,spriteRatio*field.size*mark.scale))}px`;
    }
    paint(elapsed); sample();
  }

  function paint(time) {
    // Read every field before writing transforms; avoid forcing layout between fields.
    const visibleFields = fields.filter(field => field.near || !time)
      .map(field => ({field, bounds:field.layer.getBoundingClientRect()}));
    for (const {field, bounds} of visibleFields) {
      const ratio = field.width/field.artWidth;
      for (const mark of field.marks) {
        if(!mark.selected)continue;
        const phase = time*Math.PI*2/mark.period+mark.phase;
        // Broad, continuous curved flights within each flower patch. Weighted
        // waves stay inside its bounds; no body shaking or abrupt path joins.
        const x = (.78*Math.sin(phase)+.22*Math.sin(phase*.57+mark.phase))*mark.radiusX*ratio;
        const y = (.76*Math.cos(phase*.83+.7)+.24*Math.sin(phase*1.31+mark.phase))*mark.radiusY*ratio;
        const flee=window.veluweInsectCursor?.offset(mark.element,
          bounds.left+mark.centerX/field.artWidth*field.width+x,
          bounds.top+mark.centerY/field.artHeight*field.height+y) || [0,0];
        mark.element.style.transform = `translate(calc(-50% + ${(x+flee[0]).toFixed(2)}px),calc(-50% + ${(y+flee[1]).toFixed(2)}px))`;
      }
    }
  }

  function sample() {
    let visible = 0, nearby = 0, weighted = 0;
    const visibility = [];
    if (dayVisible()) for (const field of fields) {
      if (!field.ready || !field.near) continue;
      const clip = field.clip.getBoundingClientRect();
      const note = field.host.querySelector('.booking-note')?.getBoundingClientRect();
      for (const mark of field.marks) {
        if(!mark.selected)continue;
        const rect = mark.element.getBoundingClientRect();
        const x = (rect.left+rect.right)/2, y = (rect.top+rect.bottom)/2;
        const blocked = x<clip.left || x>clip.right || y<clip.top || y>clip.bottom ||
          (note && x>note.left && x<note.right && y>note.top && y<note.bottom);
        visibility.push([mark.element, blocked ? 'hidden' : '']);
        if (blocked) continue;
        const inside = rect.right>0 && rect.left<innerWidth && rect.bottom>0 && rect.top<innerHeight;
        const distance = Math.hypot(Math.max(0,-rect.right,rect.left-innerWidth),Math.max(0,-rect.bottom,rect.top-innerHeight));
        const proximity = inside ? 1 : .25*clamp(1-distance/100);
        if (!proximity) continue;
        if (inside) visible++; else nearby++;
        weighted += proximity*field.soundWeight*Math.min(1.15,Math.max(.6,rect.width/22));
      }
    }
    // Apply visibility only after all bounds have been read.
    for (const [element, value] of visibility) {
      if (element.style.visibility !== value) element.style.visibility = value;
    }
    // A few visible bees must be audible too. Only the very edge of a distant
    // patch fades below this near-field floor; no nearby bees still means zero.
    const volume = Math.min(1,weighted/.7)*(.22+.68*(1-Math.exp(-weighted/7)));
    const changed = visible!==snapshot.visible || nearby!==snapshot.nearby || Math.abs(volume-snapshot.volume)>.001;
    snapshot = {visible,nearby,weighted,volume};
    if (changed) window.dispatchEvent(new CustomEvent('veluwe:bee-presence',{detail:{...snapshot}}));
  }

  function tick(now) {
    frame = 0;
    if (previous) elapsed += Math.min(now-previous,80)/1000;
    previous = now;
    if (now-lastPaint>=32) {paint(elapsed);lastPaint=now;}
    if (sampleOnTick || now-lastSample>=120) {
      sampleOnTick=false;sample();lastSample=now;
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    const visible = dayVisible();
    dayShown = visible;
    const animate = visible && !reduced.matches && hasNearField();
    for (const field of fields) {
      const shown = String(visible && field.ready && field.near);
      const moving = String(animate && field.near);
      for(const layer of [field.layer,field.foregroundLayer])if(layer) {
        if (layer.dataset.visible !== shown) layer.dataset.visible = shown;
        if (layer.dataset.animating !== moving) layer.dataset.animating = moving;
      }
    }
    sample();
    if (scrollFrame) {cancelAnimationFrame(scrollFrame);scrollFrame=0;}
    sampleOnTick=false;
    if (!animate && frame) {cancelAnimationFrame(frame);frame=0;previous=0;}
    if (animate && !frame) frame=requestAnimationFrame(tick);
  }
  function onScroll() {
    if (scrollFrame || !dayVisible() || !hasNearField()) return;
    // Animation already has a frame queued. Read the new positions once,
    // after the transforms for that frame have been applied.
    if (frame) sampleOnTick=true;
    else scrollFrame=requestAnimationFrame(() => {scrollFrame=0;sample();});
  }
  new ResizeObserver(layout).observe(document.body);
  addEventListener('resize',layout);
  addEventListener('scroll',onScroll,{passive:true});
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(() => {
    if (dayVisible() !== dayShown) sync();
  }).observe(root,{attributes:true,attributeFilter:['class','data-theme']});
  reduced.addEventListener('change',sync);
  addEventListener('veluwe:page-retired',()=>{retired=true;sync();});
  addEventListener('pagehide',()=>{retired=true;sync();});
  addEventListener('pageshow',()=>{retired=false;layout();sync();});
  window.veluweBees=Object.freeze({diagnostics:()=>({...snapshot,retired,fields:fields.map(field=>({id:field.id,count:field.marks.length,near:field.near,ready:field.ready}))})});
  layout();sync();
})();
