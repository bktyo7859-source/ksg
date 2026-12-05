(() => {
  'use strict';
  const water = document.querySelector('[data-home-pond]');
  const pond = water?.querySelector('#pond');
  if (!pond || water.dataset.fieldGuide === 'ready') return;
  const root = document.documentElement;
  const mobile = matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
  const markers = [...pond.querySelectorAll('[data-animal]')];
  const species = [
    {id:'frog', en:'Moor frog', nl:'Heikikker', short:'Frog', shortNl:'Kikker', selector:'.pond__frog:not(.pond__frog-entry)', anchor:[.85,.22], side:'right', copy:'This little frog saves its brightest outfit for spring. During the breeding season, males can turn a striking blue, sometimes for just a few days. For the rest of the year, a pale stripe along the back is often a useful clue to its identity. Moor frogs favour damp heathland and the sheltered plants around shallow pools. Take a quiet moment by the bank and see who is hiding among the stems.', copyNl:'Deze kleine kikker bewaart zijn opvallendste outfit voor het voorjaar. In de paartijd kunnen mannetjes felblauw kleuren, soms maar een paar dagen lang. De rest van het jaar verraadt vaak een lichte streep op de rug wie je voor je hebt. Heikikkers houden van vochtige heide en beschutte planten rond ondiep water. Blijf even rustig aan de oever staan: tussen al die stengels zit misschien meer leven dan je denkt.', url:'https://www.ravon.nl/publicaties/atlastekst-heikikker/'},
    {id:'dragonfly', en:'Dragonfly', nl:'Libel', short:'Dragonfly', shortNl:'Libel', selector:'.pond__dragonfly-video', anchor:[.43,.40], side:'left', copy:'Four wings and very little trouble with parking. A dragonfly can fly forwards, backwards, upwards and sideways, changing direction with remarkable ease. Look closely and you can see a fine network of veins supporting those delicate wings. Around the pond, a quick dart or a sudden turn can make this little acrobat surprisingly easy to lose sight of. Pick a spot by the water and see if you can follow its next move.', copyNl:'Vier vleugels en geen moeite met inparkeren. Een libel kan vooruit, achteruit, omhoog en opzij vliegen en wisselt met gemak van richting. Kijk eens goed naar het fijne netwerk van adertjes dat de tere vleugels stevigheid geeft. Boven de vijver is deze kleine luchtacrobaat soms ineens weer uit beeld: een snelle bocht en weg is hij. Kies een plekje aan het water en probeer zijn volgende beweging te volgen.', url:'https://natuurwijzer.naturalis.nl/leerobjecten/vliegende-insecten'},
    {id:'tadpoles', en:'Tadpoles', nl:'Kikkervisjes', short:'Tadpoles', shortNl:'Kikkervisjes', selector:'.pond__tadpoles', anchor:[.48,.43], side:'right', copy:'Those tiny tails belong to frogs in the making. Tadpoles hatch from frogspawn and begin life breathing through gills, rather like fish. Then the makeover begins: back legs appear, front legs follow, and the tail gradually disappears as lungs develop. Eventually, the little swimmers are ready for their first hops onto land. Watch closely and see whether you can spot a tail, a pair of legs, or someone halfway between swimming and hopping.', copyNl:'Die kleine staartjes horen bij kikkers in wording. Kikkervisjes komen uit kikkerdril en ademen eerst met kieuwen, net als vissen. Daarna begint de grote verbouwing: eerst verschijnen achterpootjes, dan voorpootjes. De staart verdwijnt langzaam en er ontwikkelen zich longen. Uiteindelijk zijn de kleine zwemmers klaar voor hun eerste sprongetjes aan land. Kijk goed: zie je alleen een staart, al een paar pootjes, of iemand die nog midden in de verandering zit?', url:'https://www.natuurmonumenten.nl/kinderen/speeltips/van-kikkerdril-tot-kikker'}
  ];
  let selected = -1, opener = null, retired = false, scrollFrame = 0;
  let mobileStage = null, previousOverflow = '';
  const backgroundInert=new Map();
  const phoneNav=document.createElement('nav');phoneNav.className='pond-phone-nav';
  phoneNav.innerHTML=`<p></p><div>${species.map(s=>`<button type="button" data-phone-animal="${s.id}" aria-controls="pond-field-guide" aria-expanded="false"></button>`).join('')}</div>`;
  const geometry = {width:0,height:0,left:0,top:0};
  const scene = document.createElement('div'); scene.className = 'pond__scene';
  for (const child of [...pond.children]) {
    if (!child.matches('button,.pond__tools')) scene.append(child);
  }
  pond.prepend(scene);
  const scrim = document.createElement('div'); scrim.className = 'pond-focus-scrim'; scrim.setAttribute('aria-hidden','true');
  const back = document.createElement('button'); back.type='button'; back.className='pond-focus-back'; back.hidden=true;
  pond.append(scrim,back,phoneNav);
  const guide = document.createElement('aside');
  guide.className='pond-guide'; guide.id='pond-field-guide'; guide.hidden=true; guide.tabIndex=-1;
  guide.setAttribute('role','region'); guide.setAttribute('aria-labelledby','pond-guide-heading');
  guide.innerHTML = `<svg class="pond-guide__top-edge" viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24V9C37 6 65 13 102 9S162 6 205 10S269 13 310 8S378 6 421 10S487 13 529 9S590 6 636 10S700 13 746 8S812 7 850 10S922 12 960 8L1000 10V24Z"/></svg><svg class="pond-guide__edge" viewBox="0 0 40 1000" preserveAspectRatio="none" aria-hidden="true"><path d="M40 0H15C12 24 20 42 17 68S10 106 15 133S21 180 16 207S12 255 17 287S21 329 15 363S12 405 17 437S19 480 14 513S11 554 17 588S20 633 15 669S10 706 15 742S21 788 16 820S11 859 16 896S20 946 14 973L16 1000H40Z"/></svg>
    <button class="pond-guide__close" type="button" aria-label="Close field guide">×</button>
    <header><h2 id="pond-guide-heading"></h2></header>
    <div class="pond-guide__tabs" role="tablist" aria-label="Pond animals">${species.map(s=>`<button type="button" role="tab" id="pond-guide-tab-${s.id}" aria-controls="pond-guide-detail" data-guide-animal="${s.id}" aria-selected="false" tabindex="-1"><span data-guide-name></span></button>`).join('')}</div>
    <div class="pond-guide__detail" id="pond-guide-detail" role="tabpanel">
      <img class="pond-guide__image" width="1254" height="1254" alt="" decoding="async">
      <h3 class="pond-guide__name"></h3><p class="pond-guide__copy"></p>
    </div>
    <footer><button type="button" data-guide-prev aria-label="Previous animal">←</button><button type="button" class="pond-guide__sound"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4Z"/><path class="pond-guide__sound-waves" d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/><path class="pond-guide__sound-off" d="m16 9 5 6m0-6-5 6"/></svg></button><button type="button" data-guide-next aria-label="Next animal">→</button></footer>`;
  water.append(guide);
  const tabs = [...guide.querySelectorAll('[role="tab"]')];
  const image = guide.querySelector('.pond-guide__image');
  const nl = () => root.lang.startsWith('nl');
  const name = s => nl() ? s.nl : s.en;
  markers.forEach((marker,i) => {
    marker.innerHTML='<span class="pond-poi__bubble" aria-hidden="true">···</span><span class="map-marker__label"></span>';
    marker.dataset.poiSide=species.find(s=>s.id===marker.dataset.animal).side;
    marker.classList.add('pond-poi'); marker.setAttribute('aria-controls',guide.id);
    marker.setAttribute('aria-expanded','false'); marker.setAttribute('aria-label',name(species[i]));
    marker.querySelector('.map-marker__label').textContent=name(species[i]);
  });
  function soundLabel() {
    const on=document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='true';
    const control=guide.querySelector('.pond-guide__sound');
    control.dataset.soundOn=String(on);
    const label=nl() ? on ? 'Geluid uitschakelen' : 'Geluid inschakelen' : on ? 'Turn sound off' : 'Turn sound on';
    control.setAttribute('aria-label',label);control.setAttribute('aria-pressed',String(on));control.title=label;
  }
  function language() {
    guide.querySelector('h2').textContent=nl()?'VIJVERLEVEN':'POND LIFE';
    guide.querySelector('.pond-guide__close').setAttribute('aria-label',nl()?'Veldgids sluiten':'Close field guide');
    guide.querySelector('[data-guide-prev]').setAttribute('aria-label',nl()?'Vorig dier':'Previous animal');
    guide.querySelector('[data-guide-next]').setAttribute('aria-label',nl()?'Volgend dier':'Next animal');
    tabs.forEach((tab,i)=>tab.querySelector('[data-guide-name]').textContent=nl()?species[i].shortNl:species[i].short);
    back.textContent=nl()?'← Terug naar de vijver':'← Back to the pond';
    phoneNav.setAttribute('aria-label',nl()?'Dieren in de vijver':'Pond animals');
    phoneNav.querySelector('p').textContent=pond.dataset.artProfile==='portrait'?(nl()?'Tik op het water voor rimpels':'Tap the water for ripples'):matchMedia('(orientation:landscape)').matches?(nl()?'Kies een dier en kijk van dichtbij':'Choose an animal for a closer look'):(nl()?'Veeg en ontdek de vijver':'Swipe to explore the pond');
    phoneNav.querySelectorAll('[data-phone-animal]').forEach((button,i)=>button.textContent=nl()?species[i].shortNl:species[i].short);
    if(selected>=0) content();
    soundLabel();
  }
  function content() {
    const s=species[selected]; image.src=`/water/card-art-v3/${s.id}.webp`; image.alt=name(s);
    guide.querySelector('.pond-guide__name').textContent=name(s);
    guide.querySelector('.pond-guide__copy').textContent=nl()?s.copyNl:s.copy;
    guide.querySelector('[role="tabpanel"]').setAttribute('aria-labelledby',`pond-guide-tab-${s.id}`);
    tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===selected));tab.tabIndex=i===selected?0:-1;});
  }
  function updateMarkers() {
    const width=pond.clientWidth, height=pond.clientHeight;
    markers.forEach(marker=>{
      const s=species.find(item=>item.id===marker.dataset.animal);
      const animal=scene.querySelector(s.selector);
      if(!animal || animal.dataset.positioned!=='true')return;
      // Resolve the same rotated art rectangle as the creature video, not old map percentages.
      const transform=new DOMMatrixReadOnly(getComputedStyle(animal).transform);
      const u=animal.offsetWidth*s.anchor[0], v=animal.offsetHeight*s.anchor[1];
      const x=geometry.left+animal.offsetLeft+transform.a*u+transform.c*v;
      const y=geometry.top+animal.offsetTop+transform.b*u+transform.d*v;
      marker.hidden=x<0||x>width||y<0||y>height;
      const below=mobile.matches&&s.id==='dragonfly';
      let left=x+(below?-42:s.side==='left'?-58:10);
      let top=below?Math.max(100,y+12):y-48;
      if(mobile.matches){left=Math.max(12,Math.min(width-60,left));top=Math.max(12,Math.min(geometry.height-56,top));}
      marker.style.left=`${left}px`;marker.style.top=`${top}px`;
      marker.classList.toggle('pond-poi--below',below);
      marker.dataset.targetX=x.toFixed(2);marker.dataset.targetY=y.toFixed(2);
    });
  }
  function camera() {
    if(selected<0) return;
    const animal=scene.querySelector(species[selected].selector);
    if(!animal || animal.dataset.positioned!=='true') return;
    const viewWidth=mobile.matches?pond.clientWidth:Math.max(240,pond.clientWidth-guide.getBoundingClientRect().width);
    const viewHeight=pond.clientHeight;
    const scale=selected===2?2.65:2.35;
    const x=animal.offsetLeft+animal.offsetWidth*.5, y=animal.offsetTop+animal.offsetHeight*.5;
    const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
    const tx=clamp(viewWidth*.48-geometry.left-x*scale,viewWidth-geometry.left-geometry.width*scale,-geometry.left);
    const ty=clamp(viewHeight*.52-geometry.top-y*scale,viewHeight-geometry.top-geometry.height*scale,-geometry.top);
    scene.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;
    pond.style.setProperty('--pond-focus-x',`${geometry.left+tx+x*scale}px`);
    pond.style.setProperty('--pond-focus-y',`${geometry.top+ty+y*scale}px`);
    pond.style.setProperty('--pond-focus-rx',`${Math.max(125,animal.offsetWidth*scale*.8)}px`);
    pond.style.setProperty('--pond-focus-ry',`${Math.max(125,animal.offsetHeight*scale*.8)}px`);
    water.dataset.focusScale=String(scale);
  }
  function focusAnimal(index,from=null,focusGuide=false) {
    if(retired) return;
    drag=null;delete pond.dataset.phoneDragging;
    selected=(index+species.length)%species.length; if(from)opener=from;
    if(mobile.matches) {
      if(!mobileStage) {
        mobileStage=document.createElement('div');
        mobileStage.className='home-pond has-field-guide has-pond-focus pond-focus-mobile-stage';
        document.body.append(mobileStage); mobileStage.append(pond);
        previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
      }
      document.body.append(guide);
    } else water.append(guide);
    guide.hidden=false; back.hidden=false; content();
    if(mobile.matches){
      guide.setAttribute('role','dialog');guide.setAttribute('aria-modal','true');
      for(const child of document.body.children){
        if(child===mobileStage||child===guide||child.matches('script,style,link'))continue;
        if(!backgroundInert.has(child))backgroundInert.set(child,child.inert);
        child.inert=true;
      }
    }
    phoneNav.querySelectorAll('button').forEach((button,i)=>button.setAttribute('aria-expanded',String(i===selected)));
    water.classList.add('has-pond-focus'); root.classList.add('is-pond-focused'); water.dataset.focusAnimal=species[selected].id;
    for(const chrome of document.querySelectorAll('.woodland-controls,.woodland-home,.pond__tools'))chrome.inert=true;
    markers.forEach((marker,i)=>{marker.setAttribute('aria-expanded',String(i===selected));marker.tabIndex=-1;marker.setAttribute('aria-hidden','true');});
    window.dispatchEvent(new CustomEvent('veluwe:pond-focus',{detail:{animal:species[selected].id}}));
    if(mobileStage)layout();else camera();
    soundLabel();
    water.querySelector('#animal-status').textContent=name(species[selected]);
    // A native focus/automation scroll can leave the standalone scene partly
    // above the viewport. Keep its close control and heading reachable.
    if (!mobile.matches && document.body.classList.contains('pond-page')) {
      if (window.veluweSmoothScroll) window.veluweSmoothScroll.scrollTo(water, {immediate:true});
      else water.scrollIntoView({block:'start',behavior:'instant'});
    }
    if(focusGuide)guide.focus({preventScroll:true});
  }
  function close(restore=true) {
    if(selected<0)return;
    const restoreMobile=Boolean(mobileStage);
    selected=-1; guide.hidden=true; back.hidden=true; water.append(guide);
    guide.setAttribute('role','region');guide.removeAttribute('aria-modal');
    backgroundInert.forEach((inert,element)=>{element.inert=inert;});backgroundInert.clear();
    phoneNav.querySelectorAll('button').forEach(button=>button.setAttribute('aria-expanded','false'));
    if(mobileStage) {
      water.insertBefore(pond,water.querySelector('.water-card'));
      mobileStage.remove();mobileStage=null;document.body.style.overflow=previousOverflow;
    }
    scene.style.transform=''; water.classList.remove('has-pond-focus'); root.classList.remove('is-pond-focused'); delete water.dataset.focusAnimal;delete water.dataset.focusScale;
    for(const chrome of document.querySelectorAll('.woodland-controls,.woodland-home,.pond__tools'))chrome.inert=false;
    markers.forEach(marker=>{marker.setAttribute('aria-expanded','false');marker.tabIndex=0;marker.removeAttribute('aria-hidden');});
    water.querySelector('#animal-status').textContent='';
    // Restore the inline artboard before focus or another tap can reuse its old camera coordinates.
    if(restoreMobile)layout();
    window.dispatchEvent(new CustomEvent('veluwe:pond-focus',{detail:{animal:null}}));
    requestAnimationFrame(()=>window.dispatchEvent(new Event('veluwe:pond-camera-settled')));
    if(restore)opener?.focus({preventScroll:true});
  }
  function layout() {
    // A source-ratio artboard lets the focus camera pan beyond the overview crop.
    scene.style.transition='none'; scene.style.transform='';
    const width=pond.clientWidth;
    const phoneControls=0;
    const height=mobile.matches&&selected<0?Math.max(1,pond.clientHeight-phoneControls):pond.clientHeight;
    const aspect=Number(pond.dataset.artWidth)/Number(pond.dataset.artHeight)||1586/992;
    geometry.width=Math.max(width,height*aspect);geometry.height=Math.max(height,width/aspect);
    geometry.left=(width-geometry.width)/2;geometry.top=(height-geometry.height)/2;
    if(mobile.matches&&selected<0)geometry.left=Math.max(width-geometry.width,Math.min(0,geometry.left+pan));
    Object.assign(scene.style,{width:`${geometry.width}px`,height:`${geometry.height}px`,left:`${geometry.left}px`,top:`${geometry.top}px`});
    water.dispatchEvent(new Event('veluwe:pond-layout'));
    updateMarkers(); if(selected>=0)camera();
    requestAnimationFrame(()=>{scene.style.transition='';});
  }
  let drag=null,pan=0;
  pond.addEventListener('pointerdown',event=>{
    if(!mobile.matches||pond.dataset.artProfile==='portrait'||selected>=0||event.target.closest('button,a'))return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:geometry.left,active:false};
  },{passive:true});
  pond.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId||selected>=0)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.active){
      if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
      if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.2)return;
      drag.active=true;pond.setPointerCapture(event.pointerId);pond.dataset.phoneDragging='true';
    }
    event.preventDefault();
    geometry.left=Math.max(pond.clientWidth-geometry.width,Math.min(0,drag.left+dx));
    pan=geometry.left-(pond.clientWidth-geometry.width)/2;
    scene.style.left=geometry.left+'px';updateMarkers();
  },{passive:false});
  function endDrag(event){if(drag&&event.pointerId===drag.id){drag=null;delete pond.dataset.phoneDragging;}}
  pond.addEventListener('pointerup',endDrag);pond.addEventListener('pointercancel',endDrag);
  pond.addEventListener('lostpointercapture',event=>{if(event.target===pond&&!pond.hasPointerCapture(event.pointerId))endDrag(event);});
  water.addEventListener('click',event=>{
    const marker=event.target.closest('[data-animal]'); if(!marker)return;
    event.preventDefault();event.stopImmediatePropagation();
    focusAnimal(species.findIndex(s=>s.id===marker.dataset.animal),marker,true);
  },true);
  phoneNav.querySelectorAll('button').forEach((button,i)=>button.addEventListener('click',()=>focusAnimal(i,button,true)));
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>focusAnimal(i));
    tab.addEventListener('keydown',event=>{
      const index=event.key==='ArrowRight'?i+1:event.key==='ArrowLeft'?i-1:event.key==='Home'?0:event.key==='End'?2:null;
      if(index===null)return;event.preventDefault();focusAnimal(index);tabs[selected].focus();
    });
  });
  guide.querySelector('[data-guide-prev]').addEventListener('click',()=>focusAnimal(selected-1));
  guide.querySelector('[data-guide-next]').addEventListener('click',()=>focusAnimal(selected+1));
  guide.querySelector('.pond-guide__close').addEventListener('click',()=>close());back.addEventListener('click',()=>close());
  guide.querySelector('.pond-guide__sound').addEventListener('click',()=>{document.querySelector('.sound-toggle')?.click();});
  document.addEventListener('keydown',event=>{
    if(selected<0)return;
    if(event.key==='Escape'){event.preventDefault();close();return;}
    if(event.key==='Tab'&&mobile.matches){
      const items=[back,...guide.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')].filter(e=>e.getClientRects().length);
      const first=items[0],last=items.at(-1);
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===guide)){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  });
  document.addEventListener('veluwe:language-change',language);
  const soundToggle=document.querySelector('.sound-toggle');
  if(soundToggle)new MutationObserver(soundLabel).observe(soundToggle,{attributes:true,attributeFilter:['aria-pressed']});
  scene.addEventListener('transitionend',event=>{if(event.propertyName==='transform')window.dispatchEvent(new Event('veluwe:pond-camera-settled'));});
  water.addEventListener('veluwe:pond-resize',()=>{updateMarkers();if(selected>=0)camera();});
  let phoneMode=mobile.matches;
  addEventListener('resize',()=>{if(phoneMode!==mobile.matches){phoneMode=mobile.matches;close(false);}else layout();});
  water.addEventListener('veluwe:pond-art-change',()=>{pan=0;language();layout();});
  new ResizeObserver(layout).observe(pond);
  function checkScroll() {
    scrollFrame=0;if(selected<0)return;
    const r=pond.getBoundingClientRect(),cover=pond.closest('.pond-story')?.querySelector('.stay-section').getBoundingClientRect();
    const exit=pond.closest('.pond-story')?.querySelector('.pond-exit')?.getBoundingClientRect();
    if(r.bottom<80||r.top>innerHeight-80||(cover&&cover.bottom>innerHeight*.9)||(exit&&exit.top<innerHeight*.3))close(false);
  }
  addEventListener('scroll',()=>{if(selected>=0&&!scrollFrame)scrollFrame=requestAnimationFrame(checkScroll);},{passive:true});
  addEventListener('veluwe:page-retired',()=>{retired=true;close(false);guide.remove();});
  addEventListener('pagehide',()=>close(false));
  water.classList.add('has-field-guide');water.dataset.fieldGuide='ready';language();layout();
})();
