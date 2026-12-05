/* Selected: 02 Forest swirl for hover and click, with fresh painted leaves per interaction. */
(() => {
  'use strict';
  if(window.veluweCursor)return;
  const fine=matchMedia('(any-hover: hover) and (any-pointer: fine)'),reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const base=new URL('./',document.currentScript.src),root=document.documentElement;
  const interactive='a[href], button, [role="button"], [role="link"], summary, select, input[type="button"], input[type="submit"], input[type="checkbox"], input[type="radio"], [data-cursor="hover"]';
  const nativeCursor='[data-cursor="native"]';
  const cursor=document.createElement('div');cursor.className='veluwe-cursor';cursor.setAttribute('aria-hidden','true');
  cursor.innerHTML='<svg class="veluwe-cursor__filters" width="0" height="0" aria-hidden="true"><defs><filter id="veluwe-cursor-pigment" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope=".25" intercept=".025"/><feFuncG type="linear" slope=".36" intercept=".14"/><feFuncB type="linear" slope=".19" intercept=".08"/></feComponentTransfer></filter></defs></svg>';
  const ear=new Image(48);ear.className='veluwe-cursor__ear';ear.alt='';ear.draggable=false;cursor.append(ear);
  const field=document.createElement('div');field.className='veluwe-cursor-burst';field.setAttribute('aria-hidden','true');document.body.append(field,cursor);
  // Both cursor layers share the active dialog's top layer, including its
  // backdrop. Restore them to the page when that dialog closes.
  function placeLayers(){
    const modals=[...document.querySelectorAll('dialog[open]')].filter(dialog=>dialog.matches(':modal'));
    const parent=modals.at(-1)||document.body;
    for(const layer of [field,cursor])if(layer.parentElement!==parent)parent.append(layer);
  }
  const modalObserver=new MutationObserver(placeLayers);
  modalObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  const orbit=[],particles=[],strokes=[],pending=new Set(),tau=Math.PI*2;
  const settings={count:5,radius:36,speed:1.75,ellipse:.93,scatter:12,distance:98,duration:830,delay:52,reform:1000,flutter:11,gravity:48};
  let ready=false,active=!window.veluweNavigation||window.veluweNavigation.isActive();
  let x=0,y=0,visible=false,hovering=false,lastTarget=null,hoverTarget=null;
  let alpha=0,frame=0,last=0,clock=0,suppressUntil=0,compressAt=0,pointerClickPending=false;
  let tilt=-.32,ellipse=settings.ellipse,orbitRadius=settings.radius,previousBrown=-1,burstID=0,hoverSeeds=0,peak=0;
  const random=(min,max)=>min+Math.random()*(max-min);
  function shuffled(values){return values.map(value=>({value,key:Math.random()})).sort((a,b)=>a.key-b.key).map(item=>item.value);}
  function leaf(kind,size,color){
    const el=new Image();el.src=new URL(`leaves/leaf-${kind}.webp`,base).href;el.alt='';el.draggable=false;
    el.className=`veluwe-cursor__leaf veluwe-cursor__leaf--${color}`;el.dataset.kind=kind;el.dataset.color=color;el.style.width=`${size}px`;return el;
  }
  const svgNS='http://www.w3.org/2000/svg';
  const hoverMarks=document.createElementNS(svgNS,'svg');
  hoverMarks.setAttribute('viewBox','-70 -70 140 140');
  hoverMarks.setAttribute('width','140');hoverMarks.setAttribute('height','140');
  hoverMarks.classList.add('veluwe-cursor__wind');cursor.prepend(hoverMarks);
  const windPaths=Array.from({length:10},(_,i)=>{
    const path=document.createElementNS(svgNS,'path');
    path.setAttribute('fill','none');path.setAttribute('stroke','#e6ce96');
    path.setAttribute('stroke-width',i%2?'.55':'.85');path.setAttribute('stroke-linecap','round');
    path.setAttribute('opacity',i%2?'.30':'.74');hoverMarks.append(path);return path;
  });
  function drawWind(compression){
    hoverMarks.style.opacity=reduced.matches?'0':String(alpha);
    for(let i=0;i<orbit.length;i++){
      const angle=orbit[i].phase+clock*settings.speed;
      for(let j=0;j<2;j++){
        const r=(orbitRadius+Math.sin(clock*2)*1.1+j*4)*compression;
        const start=angle+(j?.40:.33),end=angle+(j?.56:.63),points=[];
        for(let n=0;n<=4;n++){
          const a=start+(end-start)*n/4,u=Math.cos(a)*r,v=Math.sin(a)*r*ellipse;
          points.push(`${n?'L':'M'}${(12+u*Math.cos(tilt)-v*Math.sin(tilt)).toFixed(2)},${(13+u*Math.sin(tilt)+v*Math.cos(tilt)).toFixed(2)}`);
        }
        windPaths[i*2+j].setAttribute('d',points.join(' '));
      }
    }
  }
  function scatterWind(px,py,now){
    if(reduced.matches)return;
    for(let i=0;i<14;i++){
      const el=document.createElementNS(svgNS,'svg'),path=document.createElementNS(svgNS,'path');
      const length=random(7,17),bend=random(-4.5,4.5);
      el.setAttribute('viewBox','-20 -20 40 40');el.setAttribute('width','40');el.setAttribute('height','40');
      el.classList.add('veluwe-cursor__gust');path.setAttribute('d',`M0,0 Q${length*.5},${bend} ${length},${bend*.4}`);
      path.setAttribute('fill','none');path.setAttribute('stroke','#e6ce96');path.setAttribute('stroke-width','1.1');path.setAttribute('stroke-linecap','round');
      el.append(path);field.append(el);
      strokes.push({el,x:px+12,y:py+13,angle:i*tau/14+random(-.1,.1),at:now,duration:random(480,660),distance:random(35,53),travel:random(40,68)});
    }
    while(strokes.length>84)strokes.shift().el.remove();
  }
  let hoverSoundActive=false;
  function hoverSound(on,force=false){
    if(on===hoverSoundActive&&!force)return;
    hoverSoundActive=on;
    window.dispatchEvent(new CustomEvent('veluwe:cursor-hover',{detail:{active:on}}));
  }
  window.addEventListener('veluwe:audio-ready',()=>hoverSound(hoverSoundActive,true));
  function report(){
    const data={hoverSuppressed:String(performance.now()<suppressUntil),activeStrokes:String(strokes.length),hoverSeeds:String(hoverSeeds),bursts:String(burstID),activeParticles:String(particles.length),peakParticles:String(peak),orbitMix:orbit.map(p=>p.kind).join(','),brownLeaves:String(orbit.filter(p=>p.color==='ochre').length),reducedMotion:String(reduced.matches)};
    for(const [key,value]of Object.entries(data))if(cursor.dataset[key]!==value)cursor.dataset[key]=value;
  }
  function seedOrbit(){
    orbit.splice(0).forEach(p=>p.el.remove());
    const kinds=shuffled(['oak','beech','birch','oak',Math.random()<.5?'beech':'birch']);
    // Change the brown count on every entry, while keeping at least two green leaves.
    const brownChoices=[0,1,2,3].filter(count=>count!==previousBrown);
    const brown=brownChoices[Math.floor(Math.random()*brownChoices.length)];previousBrown=brown;
    const colors=shuffled(Array.from({length:settings.count},(_,i)=>i<brown?'ochre':'green'));
    const sizes=Array.from({length:settings.count},()=>random(15,20));
    tilt=random(-.55,.2);ellipse=random(.9,.98);orbitRadius=random(36,40);
    // Reserve enough angle for the actual leaf bounds at every rotation.
    // Distribute the remaining space randomly; a shared clock preserves those gaps.
    const aspect={oak:172/192,beech:192/159,birch:192/138};
    const bounds=sizes.map((size,i)=>Math.hypot(size,size*aspect[kinds[i]])*1.07/2);
    const minimumGaps=()=>bounds.map((radius,i)=>Math.max(tau/settings.count*.82,
      2*Math.asin(Math.min(.98,(radius+bounds[(i+1)%settings.count]+4)/(2*(orbitRadius-1.1)*ellipse)))));
    let gaps=minimumGaps();
    while(gaps.reduce((sum,gap)=>sum+gap,0)>tau-.2){orbitRadius+=1;gaps=minimumGaps();}
    const spare=tau-gaps.reduce((sum,gap)=>sum+gap,0);
    const weights=Array.from({length:settings.count},()=>random(.15,1.2));
    const totalWeight=weights.reduce((sum,weight)=>sum+weight,0);
    let phase=random(0,tau);
    for(let i=0;i<settings.count;i++){
      const size=sizes[i],el=leaf(kinds[i],size,colors[i]);el.classList.add('veluwe-cursor__orbit');cursor.prepend(el);
      orbit.push({el,kind:kinds[i],color:colors[i],size,index:i,phase,turnOffset:random(-24,24)});
      phase+=gaps[i]+spare*weights[i]/totalWeight;
    }
    hoverSeeds++;report();
  }
  // Randomized safe spacing and one shared clock keep leaves from overtaking.
  function pose(p,time,compression=1){
    const angle=p.phase+(reduced.matches?0:time*settings.speed);
    const r=(orbitRadius+(reduced.matches?0:Math.sin(time*2)*1.1))*compression;
    const u=Math.cos(angle)*r,v=Math.sin(angle)*r*ellipse;
    return{x:12+u*Math.cos(tilt)-v*Math.sin(tilt),y:13+u*Math.sin(tilt)+v*Math.cos(tilt),turn:angle*180/Math.PI+65+p.turnOffset+(reduced.matches?0:Math.sin(time*1.5+p.phase)*14),depth:.87+(Math.sin(angle)+1)*.1};
  }
  function wake(){if(!frame&&active&&!document.hidden){last=0;frame=requestAnimationFrame(tick);}}
  function tick(now){
    frame=0;if(!active||document.hidden)return;
    const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;clock+=dt;
    const compressing=compressAt&&now<compressAt;
    const target=visible&&hovering&&(now>=suppressUntil||compressing)?1:0;
    hoverSound(Boolean(visible&&hovering&&!compressing&&now>=suppressUntil));
    alpha+=(target-alpha)*(1-Math.exp(-dt*(target?15:24)));
    const compression=compressing?1-.45*(1-(compressAt-now)/settings.delay):1;
    for(const p of orbit){
      const q=pose(p,clock,compression);
      p.el.style.opacity=String(alpha);
      p.el.style.transform=`translate3d(${q.x}px,${q.y}px,0) translate(-50%,-50%) rotate(${q.turn}deg) scale(${q.depth*(.72+.28*alpha)})`;
    }
    drawWind(compression);
    for(let i=strokes.length-1;i>=0;i--){
      const p=strokes[i],t=(now-p.at)/p.duration;
      if(t>=1){p.el.remove();strokes.splice(i,1);continue;}
      const distance=p.distance+p.travel*(1-Math.pow(1-t,3));
      p.el.style.opacity=String(Math.pow(Math.sin(Math.PI*t),.7)*.85);
      p.el.style.transform=`translate3d(${p.x+Math.cos(p.angle)*distance}px,${p.y+Math.sin(p.angle)*distance}px,0) rotate(${p.angle}rad) scale(${1-t*.55})`;
    }
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i],t=(now-p.at)/p.duration;
      if(t>=1){p.el.remove();particles.splice(i,1);continue;}
      const e=1-Math.pow(1-t,3),flutter=Math.sin(t*8+p.phase)*p.flutter*t;
      const px=p.x+p.dx*e+flutter,py=p.y+p.dy*e+p.gravity*t*t;
      p.el.style.opacity=String(t<.52?1:Math.pow((1-t)/.48,1.4));
      const scale=reduced.matches?1:(1-.45*t)*(1+Math.sin(Math.min(1,t*4)*Math.PI)*.14);
      p.el.style.transform=`translate3d(${px}px,${py}px,0) translate(-50%,-50%) rotate(${p.turn+p.spin*e}deg) scale(${scale})`;
    }
    report();
    if((visible&&hovering&&!reduced.matches)||particles.length||strokes.length||Math.abs(target-alpha)>.002||(hovering&&now<suppressUntil))frame=requestAnimationFrame(tick);
  }
  function launch(px,py,seeds,group){
    if(!active||document.hidden)return;
    const count=reduced.matches?4:settings.scatter,wind=random(-.28,.28),phase=random(0,tau);
    const brownRatio=seeds.filter(p=>p.color==='ochre').length/seeds.length;
    for(let i=0;i<count;i++){
      const from=seeds[i%seeds.length],extra=i>=seeds.length;
      const kind=extra?['oak','beech','birch'][Math.floor(Math.random()*3)]:from.kind;
      const color=extra?(Math.random()<brownRatio?'ochre':'green'):from.color,size=extra?random(14,21):from.size;
      const angle=(extra?phase+i/count*tau:Math.atan2(from.y-13,from.x-12))+random(-.22,.22)+wind;
      const distance=settings.distance*random(.68,1.14),el=leaf(kind,size,color);el.classList.add('veluwe-cursor__particle');el.style.opacity='0';field.append(el);
      particles.push({el,group,at:performance.now(),duration:reduced.matches?170:settings.duration*random(.85,1.1),x:px+from.x+(extra?random(-5,5):0),y:py+from.y+(extra?random(-5,5):0),dx:reduced.matches?0:Math.cos(angle)*distance,dy:reduced.matches?0:Math.sin(angle)*distance*.78,gravity:reduced.matches?0:settings.gravity,flutter:reduced.matches?0:settings.flutter,phase:random(0,tau),turn:from.turn,spin:reduced.matches?0:random(-115,115)});
    }
    scatterWind(px,py,performance.now());
    while(particles.length>90)particles.shift().el.remove();
    peak=Math.max(peak,particles.length);alpha=0;if(performance.now()>=compressAt)compressAt=0;
    // The returning orbit gets a fresh mix after every click, too.
    seedOrbit();report();wake();
  }
  function burst(px,py){
    if(!orbit.length)seedOrbit();
    const now=performance.now(),group=++burstID;
    hoverSound(false);
    window.dispatchEvent(new CustomEvent('veluwe:cursor-burst',{detail:{at:performance.timeOrigin+now+(reduced.matches?0:settings.delay)}}));
    const seeds=orbit.map(p=>({...pose(p,clock,.68),kind:p.kind,color:p.color,size:p.size}));
    suppressUntil=now+settings.reform;
    if(reduced.matches){launch(px,py,seeds,group);return;}
    compressAt=now+settings.delay;
    const timer=setTimeout(()=>{pending.delete(timer);launch(px,py,seeds,group);},settings.delay);pending.add(timer);report();wake();
  }
  function hide(){
    hoverSound(false);
    window.dispatchEvent(new CustomEvent('veluwe:cursor-stop'));
    visible=false;hovering=false;hoverTarget=null;pointerClickPending=false;alpha=0;compressAt=0;suppressUntil=0;
    pending.forEach(clearTimeout);pending.clear();particles.splice(0).forEach(p=>p.el.remove());
    cursor.classList.toggle('is-visible',false);cursor.classList.toggle('is-hovering',false);root.classList.toggle('veluwe-cursor-active',false);
    for(const p of orbit)p.el.style.opacity='0';
    hoverMarks.style.opacity='0';strokes.splice(0).forEach(p=>p.el.remove());
    if(frame)cancelAnimationFrame(frame);frame=0;report();
  }
  function effectsAllowed(target){
    if(target?.closest?.('[data-cursor-effects="none"]'))return false;
    return !target?.closest?.('[data-cursor-effects="controls-only"]')||Boolean(target.closest(interactive));
  }
  function update(event){
    active=!window.veluweNavigation||window.veluweNavigation.isActive();
    if(event.pointerType&&event.pointerType!=='mouse'){hide();return;}
    lastTarget=event.target instanceof Element?event.target:null;
    const moved=x!==event.clientX||y!==event.clientY;
    x=event.clientX;y=event.clientY;
    if(!active||!ready||!fine.matches||lastTarget?.closest(nativeCursor)){hide();return;}
    // Move the effect origin independently of its animation loop.
    if(moved||!visible)cursor.style.transform=`translate3d(${x}px,${y}px,0)`;
    const wasHovering=hovering;
    const allowed=effectsAllowed(lastTarget);
    const target=allowed?lastTarget?.closest(interactive):null;
    if(!allowed){alpha=0;for(const p of orbit)p.el.style.opacity='0';}
    const next=target&&!target.matches(':disabled,[aria-disabled="true"],[inert],[inert] *')?target:null;
    if(next&&next!==hoverTarget){seedOrbit();alpha=0;}
    hoverTarget=next;hovering=Boolean(next);
    if(!visible){
      visible=true;
      cursor.classList.add('is-visible');
      root.classList.add('veluwe-cursor-active');
    }
    if(hovering!==wasHovering)cursor.classList.toggle('is-hovering',hovering);
    if(hovering||wasHovering)wake();
  }
  function pop(event){
    active=!window.veluweNavigation||window.veluweNavigation.isActive();
    pointerClickPending=false;
    if(!active||!ready||!fine.matches||event.button!==0||(event.pointerType&&event.pointerType!=='mouse')||event.target.closest?.(nativeCursor))return;
    update(event);pointerClickPending=true;
    if(effectsAllowed(event.target))burst(event.clientX,event.clientY);
  }
  function cursorReady(){
    ready=true;
    if(lastTarget)update({target:lastTarget,clientX:x,clientY:y,pointerType:'mouse'});
  }
  ear.onload=cursorReady;
  ear.onerror=()=>{ready=false;hide();};
  const loadOverlayEar=()=>{ear.src=new URL('ear.webp',base).href;};
  if(document.querySelector('.hero__foreground')){
    // Give the pointer itself to the browser. The DOM only draws its effects.
    const pointer=new Image();
    pointer.onload=()=>{
      root.classList.add('veluwe-cursor-native-ear');
      cursorReady();
    };
    pointer.onerror=loadOverlayEar;
    pointer.src=new URL('ear-pointer.png',base).href;
  }else loadOverlayEar();
  // Decode the existing small painted sprites without blocking native cursor fallback.
  for(const kind of ['oak','beech','birch']){const image=new Image();image.src=new URL(`leaves/leaf-${kind}.webp`,base).href;}
  document.addEventListener('pointermove',update,{passive:true});document.addEventListener('pointerover',update,{passive:true});document.addEventListener('pointerdown',pop,{passive:true});
  document.addEventListener('click',event=>{
    active=!window.veluweNavigation||window.veluweNavigation.isActive();
    const fromPointer=pointerClickPending;pointerClickPending=false;
    if(fromPointer||!active||!ready||!fine.matches||!effectsAllowed(event.target)||(event.pointerType&&event.pointerType!=='mouse')||event.target.closest?.(nativeCursor))return;
    const target=event.target.closest?.(interactive);if(!target||target.matches(':disabled,[aria-disabled="true"],[inert],[inert] *'))return;
    const rect=target.getBoundingClientRect();burst(event.clientX||rect.left+rect.width*.65,event.clientY||rect.top+rect.height*.5);
  },{passive:true});
  document.addEventListener('pointerout',event=>{if(!event.relatedTarget)hide();},{passive:true});
  document.addEventListener('pointercancel',hide);document.addEventListener('dragstart',hide);
  document.addEventListener('keydown',event=>{pointerClickPending=false;if(event.key==='Tab')hide();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();});window.addEventListener('blur',hide);
  window.addEventListener('veluwe:page-retired',()=>{active=false;hide();modalObserver.disconnect();});
  window.addEventListener('pageshow',()=>{active=!window.veluweNavigation||window.veluweNavigation.isActive();if(!active)hide();});
  window.addEventListener('scroll',()=>{if(visible)update({target:document.elementFromPoint(x,y),clientX:x,clientY:y,pointerType:'mouse'});},{passive:true,capture:true});
  fine.addEventListener('change',()=>{if(!fine.matches)hide();});reduced.addEventListener('change',hide);
  window.veluweNavigation?.registerCursor?.({
    position:()=>lastTarget?{x,y}:null,
    activate(point){
      active=true;
      if(point)update({target:document.elementFromPoint(point.x,point.y),clientX:point.x,clientY:point.y,pointerType:'mouse'});
      else if(lastTarget)update({target:lastTarget,clientX:x,clientY:y,pointerType:'mouse'});
    },
    deactivate(){active=false;hide();}
  });
  window.veluweCursor=Object.freeze({get ready(){return ready;},get visible(){return visible;},get hovering(){return hovering;},get activeBursts(){return new Set(particles.map(p=>p.group)).size;}});
  report();
  window.dispatchEvent(new CustomEvent('veluwe:cursor-prepare'));
})();
