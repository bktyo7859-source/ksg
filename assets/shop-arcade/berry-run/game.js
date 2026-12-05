(() => {
  'use strict';
  const Model=window.VeluweBerryModel;
  const root=document.documentElement, view=document.querySelector('#arcadeView');
  const camera=document.querySelector('#arcadeCamera'), wide=document.querySelector('#wideScene');
  const persistence=window.veluweBerrySave, key=persistence.key, assets='/assets/shop-arcade/berry-run/';
  const saved=persistence.read();
  const merchText=(en,nl)=>root.lang.startsWith('en')?en:nl;
  const merchRedeemed=()=>window.veluweMerch?.state.couponUsed===true;
  let starting=false,devPaused=false,retired=false,lastPlayable=null;
  let resumeArcade=false;
  try {if(!persistence.sandbox)resumeArcade=sessionStorage.getItem('veluwe-shop-view')==='arcade';}catch(_){}
  view.dataset.gameRestored=saved?.mode||'new';
  let state=Model.create(saved), loaded=false, frame=0, previous=0, accumulator=0, lastSave=0, lastThumbnail=0;
  let input={x:0,y:0,jump:false,jumpHeld:false}, particles=[], hop=0, saveError=false, dirty=false;
  let landing=0, berryPulse=0, celebrationUntil=0, lastDust=0;
  const motionQuery = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  let reducedMotion = motionQuery.matches;
  motionQuery.addEventListener('change', event => { reducedMotion = event.matches; });
  const buffer=document.createElement('canvas'); buffer.width=768; buffer.height=512;
  const ctx=buffer.getContext('2d'); ctx.imageSmoothingEnabled=false;
  function surface(parent,type) {
    const wrapper=document.createElement('div'); wrapper.className='berry-screen berry-screen--'+type; wrapper.setAttribute('aria-hidden','true');
    const canvas=document.createElement('canvas'); canvas.width=768; canvas.height=512; wrapper.append(canvas); parent.append(wrapper);
    return canvas;
  }
  const front=surface(camera,'front'), thumbnail=surface(wide,'wide');
  const frontCtx=front.getContext('2d'), thumbCtx=thumbnail.getContext('2d');
  frontCtx.imageSmoothingEnabled=false; thumbCtx.imageSmoothingEnabled=false;
  const plane=document.querySelector('.arcade-input-plane');
  const start=document.createElement('button'); start.type='button'; start.className='berry-screen-start';
  start.setAttribute('aria-label','Start Berry Run'); start.title='Start Berry Run'; plane.append(start);
  const replay=document.createElement('button'); replay.type='button'; replay.className='berry-screen-replay'; replay.setAttribute('aria-label','Play Berry Run again'); replay.hidden=true; plane.append(replay);
  const mainMenu=document.createElement('button'); mainMenu.type='button'; mainMenu.className='berry-screen-replay berry-screen-menu'; mainMenu.setAttribute('aria-label','Return to Berry Run main menu'); mainMenu.title='Main menu'; mainMenu.hidden=true; plane.append(mainMenu);
  const announcement=document.createElement('p'); announcement.className='berry-screen-status'; announcement.setAttribute('role','status'); announcement.setAttribute('aria-live','polite'); view.append(announcement);
  const images={};
  const sources={title:'berry-run-start-v2.webp',fox:'fox-idle-v3.png',panorama:'woodland-panorama-v2.webp',run:'fox-run-strip-v3.png',island:'grass-island.png',berry:'berry-pickup.png'};
  const active=()=>document.body.dataset.view==='arcade' && !view.hidden && !view.inert;
  const unlocked=()=>window.veluweShopInventory?.state.arcadeUnlocked===true;
  const playable=()=>!retired && !devPaused && active() && unlocked() && view.dataset.coinInserting!=='true' && !document.hidden && !root.classList.contains('woodland-menu-open') && !document.querySelector('dialog[open]');
  function save() {
    if(dirty) {
      try {
        saveError=!persistence.write(Model.snapshot(state)); dirty=saveError;
      } catch (_) { saveError=true; }
    }
    view.dataset.gameSave=persistence.sandbox?'temporary':saveError?'unavailable':'saved';
    view.dataset.gameMode=state.mode; view.dataset.berries=String(state.collected.length);
    view.dataset.gamePosition=String(Math.round(state.x)); lastSave=performance.now();
  }
  function text(value,x,y,size=9,color='#f3e6c8',align='left') {
    ctx.font='bold '+size+'px monospace'; ctx.textAlign=align; ctx.textBaseline='top'; ctx.fillStyle='#082d29'; ctx.fillText(value,Math.round(x)+1,Math.round(y)+1); ctx.fillStyle=color; ctx.fillText(value,Math.round(x),Math.round(y));
  }
  function flowers(x,y,seed) {
    ctx.fillStyle='#294e35';
    ctx.fillRect(x,y-9,1,10);ctx.fillRect(x+4,y-13,1,14);ctx.fillRect(x+8,y-7,1,8);
    ctx.fillStyle=seed%2?'#df6a9d':'#e9a4b3';
    for(const [dx,dy] of [[0,-10],[4,-14],[4,-10],[8,-8]])ctx.fillRect(x+dx-1,y+dy,3,3);
    ctx.fillStyle='#758a38';ctx.fillRect(x-3,y-4,4,2);ctx.fillRect(x+5,y-5,5,2);
  }
  function terrain(p,cam,index) {
    const x=Math.round(p.x-cam), y=p.y, image=images.island, h=p.thin?48:76;
    // The flat grass surface is source row 29. Put it on the physics line.
    const top=y-Math.round(29/150*h);
    ctx.drawImage(image,0,0,40,150,x,top,20,h);
    ctx.drawImage(image,40,0,100,150,x+20,top,p.w-40,h);
    ctx.drawImage(image,140,0,40,150,x+p.w-20,top,20,h);
    flowers(x+12,y,index);flowers(x+p.w-23,y,index+1);
    ctx.fillStyle='#d2cf58';
    for(let i=31;i<p.w-28;i+=29) {ctx.fillRect(x+i,y-3,1,4);ctx.fillRect(x+i+2,y-2,1,3);}
    ctx.fillStyle='#3d5833';
    for(let i=26;i<p.w-14;i+=37)ctx.fillRect(x+i,y+14+(index%3)*3,4,2);
  }
  function finishArch(x,y) {
    ctx.fillStyle='#553e2c';ctx.fillRect(x-15,y-43,4,44);ctx.fillRect(x+15,y-43,4,44);
    ctx.fillStyle='#a97c44';ctx.fillRect(x-19,y-46,42,6);ctx.fillRect(x-15,y-41,2,39);ctx.fillRect(x+15,y-41,2,39);
    ctx.fillStyle='#f4e2af';ctx.fillRect(x-12,y-37,28,11);
    text('HOME',x+2,y-35,6,'#123c32','center');
    ctx.fillStyle='#efbd56';ctx.fillRect(x-18,y-30,4,6);ctx.fillRect(x+18,y-30,4,6);
    flowers(x-27,y,1);flowers(x+25,y,2);
  }
  function drawWorld() {
    const cam=Math.max(0,Math.min(Model.worldWidth-384,state.x-140));
    const t=reducedMotion?0:state.elapsed;
    // A full-height illustrated panorama moves more slowly than the course.
    ctx.drawImage(images.panorama,-Math.round(cam/(Model.worldWidth-384)*384),0,768,256);
    // A few moving water highlights and small butterflies bring the scene to life.
    ctx.fillStyle='#edf0c479';
    for(let i=0;i<16;i++) {
      const x=((i*61-cam*.4+t*5)%418+418)%418;
      ctx.fillRect(Math.round(x),237+i%5*4,7+i%3*5,1);
    }
    for(let i=0;i<3;i++) {
      const x=Math.round(155+i*335-cam*.7+Math.sin(t*.8+i)*9),y=Math.round(98+i%2*30+Math.sin(t*1.2+i)*5);
      ctx.fillStyle=i%2?'#f0db8a':'#f6d0c6';const wing=Math.sin(t*8+i)>0?2:1;
      ctx.fillRect(x-wing-1,y,wing,2);ctx.fillRect(x+1,y,wing,2);
    }
    Model.platforms.forEach((p,index)=>{if(p.x+p.w>=cam-15&&p.x<cam+400)terrain(p,cam,index);});
    for(const berry of Model.berries)if(!state.collected.includes(berry.id)){
      const x=Math.round(berry.x-cam);
      if(x>-15&&x<399) {
        // Collectibles remain planted on the grass; the glint moves, not the berry.
        ctx.drawImage(images.berry,x-8,berry.y-5,16,15);
        if(!reducedMotion&&Math.sin(t*2.5+berry.id*1.7)>.92){
          ctx.fillStyle='#fff2bb';ctx.fillRect(x+9,berry.y-6,1,5);ctx.fillRect(x+7,berry.y-4,5,1);
        }
      }
    }
    const goalX=Model.finishX-cam;
    if(goalX<414)finishArch(Math.round(goalX),Model.platforms.at(-1).y);
    const running=state.grounded&&Math.abs(state.vx)>8;
    if(state.grounded){ctx.fillStyle='#153a303d';ctx.fillRect(Math.round(state.x-cam-2),state.y+19,24,2);}
    // Every pose is drawn from its feet; running never lifts it off the surface.
    ctx.save();ctx.translate(Math.round(state.x-cam+7),Math.round(state.y+19));
    const squash=reducedMotion?0:Math.sin(landing/.16*Math.PI)*.12;
    ctx.scale(state.facing*(1+squash*.6),1-squash);
    if(running||!state.grounded){
      const frameIndex=running?Math.floor(state.elapsed*13)%6:(state.vy<0?3:4);
      ctx.drawImage(images.run,frameIndex*256,0,256,160,-31,-31,50,31);
    }else ctx.drawImage(images.fox,-31,-31,50,31);
    ctx.restore();
    for(const particle of particles){
      ctx.globalAlpha=Math.min(1,particle.life*3);ctx.fillStyle=particle.color;
      ctx.fillRect(Math.round(particle.x-cam),Math.round(particle.y),particle.dust?3:2,particle.dust?1:2);
    }
    ctx.globalAlpha=1;
    // One compact HUD, placed wholly inside the curved screen's safe area.
    ctx.fillStyle='#092e29dc';ctx.fillRect(44,12,292,27);
    ctx.fillStyle='#ead9a42e';ctx.fillRect(44,12,292,1);ctx.fillRect(44,38,292,1);
    text('BERRY RUN',52,22,8);
    for(let i=0;i<Model.berries.length;i++){
      const x=143+i*20;
      if(state.collected.includes(i))ctx.drawImage(images.berry,x,18,13,13);
      else {ctx.globalAlpha=.28;ctx.drawImage(images.berry,x,18,13,13);ctx.globalAlpha=1;}
    }
    text(state.collected.length+'/'+Model.berries.length,322,21,11,berryPulse>0?'#fff0a6':'#f3e6c8','right');
    if(state.elapsed<4){ctx.fillStyle='#123c32d9';ctx.fillRect(99,46,186,17);text('SIX BERRIES. ONE LITTLE ADVENTURE.',192,51,6,'#f3e6c8','center');}
    if(hop>0){ctx.fillStyle='#f3e6c8';ctx.fillRect(133,46,118,15);text('BACK TO THE START',192,50,7,'#0756a6','center');}
  }
  function completion() {
    ctx.fillStyle='#082b27f0';ctx.fillRect(47,54,290,168);
    ctx.strokeStyle='#b2b96e';ctx.lineWidth=1;ctx.strokeRect(50.5,57.5,283,161);
    for(let i=0;i<6;i++)ctx.drawImage(images.berry,136+i*19,67,16,15);
    text('A BERRY GOOD RUN!',192,91,14,'#f6d989','center');
    text(merchRedeemed()?merchText('YOUR DISCOUNT HAS BEEN USED','JE KORTING IS GEBRUIKT'):state.rewardClaimed?merchText('YOUR 10% DISCOUNT IS READY','JE 10% KORTING STAAT KLAAR'):merchText('YOU EARNED 10% OFF MERCH','JE VERDIENT 10% MERCHKORTING'),192,114,9,'#f3e6c8','center');
    ctx.fillStyle='#783d25';ctx.fillRect(91,134,204,29);
    ctx.fillStyle=state.rewardClaimed?'#0756a6':'#f4511e';ctx.fillRect(90,131,204,29);
    text(state.rewardClaimed?merchText('10% DISCOUNT CLAIMED','10% KORTING GECLAIMD'):merchText('CLAIM 10% DISCOUNT','CLAIM 10% KORTING'),192,140,11,'#fff0d1','center');
    text(merchText('REDEEM WITH THE FOX IN THE SHOP','REKEN AF BIJ DE VOS IN DE WINKEL'),192,174,8,'#f6d989','center');
    text(merchRedeemed()?merchText('THANK YOU FOR SHOPPING WITH US','BEDANKT VOOR JE BEZOEK'):state.rewardClaimed?merchText('SAVED IN YOUR WOODLAND BAG','BEWAARD IN JE BOSTAS'):merchText('ONE ORDER. FOUR WOODLAND TREASURES.','EEN BESTELLING. VIER BOSSCHATTEN.'),192,187,6,'#c3d4aa','center');
    ctx.fillStyle='#f4511e';ctx.fillRect(90,196,96,18);ctx.fillRect(198,196,96,18);
    text('PLAY AGAIN',138,201,8,'#fff0d1','center');
    text('MAIN MENU',246,201,8,'#fff0d1','center');
    if(!reducedMotion&&performance.now()<celebrationUntil){
      const phase=(2500-(celebrationUntil-performance.now()))/1000;
      for(let i=0;i<30;i++){
        ctx.fillStyle=['#efc568','#ea6e9a','#80b594','#f3e6c8'][i%4];
        const x=55+(i*67%275)+Math.sin(phase*2+i)*8,y=(phase*(22+i%6*8)+i*31)%238;
        ctx.fillRect(Math.round(x),Math.round(y),2,3);
      }
    }
  }
  function draw(forceMirror=false) {
    if(!loaded&&!(state.mode==='title'&&images.title)) return;
    ctx.setTransform(2,0,0,2,0,0); ctx.imageSmoothingEnabled=false;
    if(state.mode==='title') ctx.drawImage(images.title,0,0,384,256);
    else {drawWorld();if(state.mode==='complete')completion();}
    frontCtx.drawImage(buffer,0,0);
    if(forceMirror || performance.now()-lastThumbnail>100) {thumbCtx.drawImage(buffer,0,0);lastThumbnail=performance.now();}
    start.hidden=state.mode==='playing'; start.disabled=!playable()||(state.mode==='complete'&&state.rewardClaimed);
    function place(button,x,y,w,h) {
      Object.assign(button.style,{left:(554+x*428/384)+'px',top:(248+y*290/256)+'px',width:(w*428/384)+'px',height:(h*290/256)+'px'});
    }
    if(state.mode==='complete')place(start,90,131,204,29);else place(start,130,108,124,37);
    start.setAttribute('aria-label',state.mode==='complete'?(merchRedeemed()?merchText('Your merchandise discount has been redeemed.','Je merchkorting is gebruikt.'):state.rewardClaimed?merchText('Your 10% merchandise discount is ready in your bag.','Je 10% merchkorting staat klaar in je tas.'):merchText('Claim 10% off merchandise in the woodland shop','Claim 10% merchkorting in de boswinkel')):'Start Berry Run');
    start.title=start.getAttribute('aria-label');
    replay.hidden=state.mode!=='complete';replay.disabled=!playable();place(replay,90,196,96,18);
    mainMenu.hidden=state.mode!=='complete';mainMenu.disabled=!playable();place(mainMenu,198,196,96,18);
    view.dataset.couponClaimed=String(state.rewardClaimed);
  }
  function claimCoupon() {
    if(state.mode!=='complete'||!playable()||state.rewardClaimed)return;
    state.rewardClaimed=true;dirty=true;save();draw(true);
    announcement.textContent=merchText('Your 10% merchandise discount is ready in your bag. Check out with the fox to use it.','Je 10% merchkorting staat klaar in je tas. Reken af bij de vos om hem te gebruiken.');
    document.dispatchEvent(new CustomEvent('veluwe:merch-coupon-claimed',{detail:{game:'berry-run',status:'ready',discountPercent:10}}));
  }

  async function begin() {
    if(starting||!loaded||!playable()||state.mode==='playing')return;
    starting=true;
    try {
      window.veluweShopVoice?.prepare();
      const insertion=window.veluweArcadeCoin?.insert() ?? Promise.resolve(true);
      draw(true);
      if(!await insertion||!playable())return;
      if(state.mode==='complete') {const reward=state.rewardEarned,claimed=state.rewardClaimed;state=Model.create();state.rewardEarned=reward;state.rewardClaimed=claimed;}
      state.mode='playing'; input.jump=false; input.x=0; dirty=true;
      save(); window.veluweShopVoice?.arcadeStart();
      announcement.textContent='Berry Run started. Collect all '+Model.berries.length+' berries. Move left/right with A/D, the arrow keys or the joystick. Jump with Space or the cream button.';
      document.querySelector('[data-control=joystick]')?.focus({preventScroll:true}); draw(true); schedule();
    } finally { starting=false;draw(true); }
  }
  function returnToMainMenu() {
    if(!loaded||!playable()||state.mode!=='complete')return;
    const reward=state.rewardEarned,claimed=state.rewardClaimed;
    pause();window.veluweShopVoice?.stop();
    state=Model.create();state.rewardEarned=reward;state.rewardClaimed=claimed;
    particles=[];hop=0;landing=0;berryPulse=0;celebrationUntil=0;
    input={x:0,y:0,jump:false,jumpHeld:false};dirty=true;
    save();draw(true);announcement.textContent='Berry Run main menu. Your merch reward is still saved.';
    start.focus({preventScroll:true});
  }
  mainMenu.addEventListener('click',returnToMainMenu);
  start.addEventListener('click',()=>state.mode==='complete'?claimCoupon():begin());
  replay.addEventListener('click',begin);
  document.addEventListener('veluwe:arcade-start-request',begin);
  document.addEventListener('veluwe:arcade-input',event=>{
    if(!playable()) return;
    window.veluweShopVoice?.prepare();
    const detail=event.detail; input.x=detail.x; input.y=detail.y; input.jumpHeld=detail.jump;
    if(detail.kind==='jump'&&detail.jump) {if(state.mode==='title')begin();else if(state.mode==='complete')claimCoupon();else input.jump=true;}
  });
  function tick(now) {
    frame=0;
    if(!playable()) {previous=0;accumulator=0;save();draw(true);return;}
    if(state.mode==='complete') {draw();schedule();return;}
    if(state.mode!=='playing')return;
    const elapsed=previous?Math.min(.08,(now-previous)/1000):0; previous=now; accumulator+=elapsed;
    while(accumulator>=1/120) {
      const wasGrounded=state.grounded;
      const events=Model.step(state,1/120,input); dirty=true; input.jump=false; accumulator-=1/120;
      if(!reducedMotion&&!wasGrounded&&state.grounded){
        landing=.16;
        for(let i=0;i<5;i++)particles.push({x:state.x+7,y:state.y+19,vx:(i-2)*13,vy:-8-Math.random()*15,life:.26,dust:true,color:'#e6d29c'});
      }
      if(!reducedMotion&&state.grounded&&Math.abs(state.vx)>20&&state.elapsed-lastDust>.12){
        particles.push({x:state.x+3,y:state.y+18,vx:-state.facing*12,vy:-6,life:.22,dust:true,color:'#cfbb87'});lastDust=state.elapsed;
      }
      for(const event of events) {
        if(event.type==='berry') {
          window.veluweShopVoice?.coin();
          berryPulse=.35;
          const berry=Model.berries[event.id];
          for(let i=0;i<9;i++)particles.push({x:berry.x,y:berry.y,vx:(Math.random()-.5)*70,vy:-35-Math.random()*40,life:.6,color:i%2?'#f7df8e':'#e84380'});
          announcement.textContent=state.collected.length+' of '+Model.berries.length+' berries collected.'; save();
        }
        if(event.type==='fall'){hop=1.4;announcement.textContent='Back to the beginning. Your collected berries are kept.';}
        if(event.type==='complete') {
          window.veluweShopVoice?.victory();
          celebrationUntil=reducedMotion?0:now+2500;
          save();announcement.textContent=merchText('Trail complete! Claim 10% off merchandise on the screen, then check out with the fox.','Route voltooid! Claim 10% merchkorting op het scherm en reken af bij de vos.');
          document.dispatchEvent(new CustomEvent('veluwe:merch-reward-earned',{detail:{game:'berry-run',status:'ready',discountPercent:10,berries:state.collected.length}}));
        }
      }
      for(const particle of particles){particle.x+=particle.vx/120;particle.y+=particle.vy/120;particle.vy+=140/120;particle.life-=1/120;}
      particles=particles.filter(p=>p.life>0);hop=Math.max(0,hop-1/120);landing=Math.max(0,landing-1/120);berryPulse=Math.max(0,berryPulse-1/120);
    }
    if(now-lastSave>700)save();draw();schedule();
  }
  function schedule() {if(!frame&&loaded&&playable()&&(state.mode==='playing'||(state.mode==='complete'&&performance.now()<celebrationUntil)))frame=requestAnimationFrame(tick);}
  function pause() {if(frame)cancelAnimationFrame(frame);frame=0;previous=0;accumulator=0;input={x:0,y:0,jump:false,jumpHeld:false};save();if(!retired)draw(true);}
  function sync() {const next=playable();if(next===lastPlayable)return;lastPlayable=next;if(next) {draw(true);schedule();}else pause();}
  const imageLoads=new Map();
  function loadImage(name) {
    if(!imageLoads.has(name))imageLoads.set(name,(async()=>{
      const image=new Image();image.src=assets+sources[name];await image.decode();
      if(retired){image.removeAttribute('src');return;}
      images[name]=image;
    })().catch(error=>{imageLoads.delete(name);throw error;}));
    return imageLoads.get(name);
  }
  let preparation=null,releaseTimer=0;
  function scheduleRelease(){
    clearTimeout(releaseTimer);
    if(document.body.dataset.view!=='arcade')releaseTimer=setTimeout(()=>{
      if(retired||document.body.dataset.view==='arcade'||!loaded)return;
      for(const name of Object.keys(images))if(name!=='title'){images[name].removeAttribute('src');delete images[name];}
      imageLoads.clear();if(images.title)imageLoads.set('title',Promise.resolve());
      loaded=false;preparation=null;view.dataset.gameArt='preview';
    },30000);
  }
  function prepareGame() {
    if(retired)return Promise.resolve();
    clearTimeout(releaseTimer);
    if(preparation){if(loaded&&document.body.dataset.view==='wide')scheduleRelease();return preparation;}
    preparation=Promise.all(Object.keys(sources).map(loadImage)).then(()=>{
      if(retired)return;
      loaded=true;view.dataset.gameArt='ready';draw(true);sync();scheduleRelease();
      if(resumeArcade&&unlocked())document.dispatchEvent(new CustomEvent('veluwe:resume-arcade'));
    }).catch(error=>{preparation=null;view.dataset.gameArt='error';announcement.textContent='Berry Run could not load. Please refresh and try again.';throw error;});
    return preparation;
  }
  // The wide shop still gets the identical title screen. Course textures are
  // needed only at the arcade; a saved in-progress thumbnail loads as before.
  if(state.mode!=='title'||resumeArcade||persistence.sandbox)prepareGame().catch(()=>{});
  else loadImage('title').then(()=>{if(!retired)draw(true);}).catch(()=>prepareGame().catch(()=>{}));
  new MutationObserver(()=>{
    try {if(!persistence.sandbox)sessionStorage.setItem('veluwe-shop-view',document.body.dataset.view);}catch(_){}
    clearTimeout(releaseTimer);
    scheduleRelease();
    sync();
  }).observe(document.body,{attributes:true,attributeFilter:['data-view']});
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('veluwe:inventory-change',sync);
  document.addEventListener('veluwe:merch-change',()=>{if(!retired)draw(true);});
  document.addEventListener('veluwe:language-change',()=>{if(!retired)draw(true);});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('storage',event=>{
    if(persistence.sandbox || event.key!==key || playable() || !event.newValue) return;
    try { state=Model.create(JSON.parse(event.newValue)); dirty=false; save(); if(!loaded&&state.mode!=='title')prepareGame().catch(()=>{});else draw(true); } catch (_) {}
  });
  window.addEventListener('blur',()=>{lastPlayable=false;pause();});window.addEventListener('focus',sync);window.addEventListener('pagehide',()=>{lastPlayable=false;pause();});
  window.addEventListener('veluwe:page-retired',()=>{
    retired=true;clearTimeout(releaseTimer);pause();
    for(const canvas of [buffer,front,thumbnail])canvas.width=canvas.height=1;
    Object.values(images).forEach(image=>image.removeAttribute('src'));
  },{once:true});
  const dev=persistence.sandbox?Object.freeze({
    screen(name){
      if(!loaded)throw Error('Game artwork is still loading.');
      if(!['title','playing','win','claimed','near-finish','fall'].includes(name))throw Error('Unknown arcade screen.');
      pause();window.veluweArcadeControls?.reset();window.veluweShopVoice?.stop();
      devPaused=false;state=Model.create();particles=[];hop=0;landing=0;berryPulse=0;celebrationUntil=0;
      input={x:0,y:0,jump:false,jumpHeld:false};
      if(name!=='title')state.mode='playing';
      if(['win','claimed','near-finish'].includes(name)){
        const last=Model.platforms.at(-1);state.x=name==='near-finish'?last.x+24:Model.finishX+4;state.y=last.y-19;state.grounded=true;state.elapsed=20;
        state.collected=Model.berries.slice(0,name==='near-finish'?-1:undefined).map(berry=>berry.id);
      }
      if(name==='win'||name==='claimed'){state.mode='complete';state.rewardEarned=true;state.rewardClaimed=name==='claimed';}
      if(name==='fall')state.y=310;
      dirty=true;save();draw(true);schedule();announcement.textContent='Test screen: '+name+'.';return Model.snapshot(state);
    },
    pause(value=true){devPaused=Boolean(value);sync();return devPaused;},
    get paused(){return devPaused;}
  }):undefined;
  window.veluweBerryRun={prepare:prepareGame,get state(){return Model.snapshot(state);},...(dev?{dev}:{})};
})();
