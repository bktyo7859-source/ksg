/* Painted signposts; every floating cloud uses its own day/night page artwork. */
window.veluweSignpostReady = (async () => {
  'use strict';
  const menu = document.querySelector('#woodland-menu');
  if (!menu || menu.classList.contains('signpost-menu')) return;
  const path = '/assets/menu/signpost/';
  let config;
  try {
    const response = await fetch(path+'boards.json?v=1');
    if (!response.ok) return;
    config = await response.json();
  } catch { return; }
  const root = document.documentElement;
  const inner = menu.querySelector('.woodland-menu__inner');
  const nav = menu.querySelector('nav');
  const stage = document.createElement('div');
  stage.className = 'signpost-stage';
  inner.append(stage);
  stage.append(nav);
  const thought = document.createElement('div');
  thought.className = 'signpost-thought';
  thought.setAttribute('aria-hidden','true');
  const dots = Array.from({length:3},(_,index)=>{
    const dot = document.createElement('span');
    dot.className = 'signpost-thought-dot';
    dot.setAttribute('aria-hidden','true');
    dot.style.setProperty('--thought-order',index);
    stage.append(dot);
    return dot;
  });
  const compactFox = document.createElement('span');
  compactFox.className = 'signpost-thinking-fox';
  compactFox.setAttribute('aria-hidden','true');
  stage.append(thought,compactFox);
  const scene = new Image(config.width,config.height);
  scene.className = 'signpost-scene';
  scene.alt = '';
  scene.decoding = 'async';
  scene.draggable = false;
  const dayScene=path+'woodland-scene.webp';
  const nightScene=path+'night-scene-v2.webp';
  let prepared=false,sceneReady=Promise.resolve();
  function syncScene() {
    const source=root.dataset.theme==='night'?nightScene:dayScene;
    if(scene.dataset.src===source)return sceneReady;
    scene.dataset.src=source;
    if(prepared){scene.src=source;sceneReady=scene.decode().catch(()=>{});}
    return sceneReady;
  }
  syncScene();
  new MutationObserver(syncScene).observe(root,{attributes:true,attributeFilter:['data-theme']});
  const stem = document.createElement('div');
  stem.className = 'signpost-stem';
  stem.setAttribute('aria-hidden','true');
  stage.prepend(scene,stem);
  const status = document.createElement('span');
  status.className = 'signpost-status';
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  status.setAttribute('aria-atomic','true');
  inner.append(status);
  const previewSources={
    woodland:{day:'/assets/stays/houses/boshuis-painted-v01.webp',night:'/assets/stays/houses/boshuis-night-v02.webp'},
    heathland:{day:'/assets/stays/houses/heidehuis-painted-v01.webp',night:'/assets/stays/houses/heidehuis-night-v02.webp'},
    lakeside:{day:'/assets/stays/houses/waterhuis-painted-v01.webp',night:'/assets/stays/houses/waterhuis-night-v02.webp'},
    shop:{day:path+'dreams/shop-day-v1.webp',night:'/assets/shop-night/closed-desktop-en-v1.webp'},
    home:{day:path+'dreams/home-day-v1.webp',night:path+'dreams/home-night-v1.webp'}
  };
  const links = new Map(), previews = new Map();
  const nodes = config.boards.map(board => {
    const link = document.createElement('a');
    link.className = 'signpost-board';
    link.href = board.href;
    link.dataset.signpost = board.id;
    link.setAttribute('aria-label',board.title);
    link.style.clipPath = `polygon(${board.polygon.map(([x,y])=>`${x}% ${y}%`).join(',')})`;
    link.innerHTML = `<img class="signpost-board__green" alt="" width="${board.width}" height="${board.height}" decoding="async" draggable="false" data-src="${path+board.id}-green.webp"><img class="signpost-board__orange" alt="" width="${board.width}" height="${board.height}" decoding="async" draggable="false" data-src="${path+board.id}-orange.webp"><span class="signpost-label">${board.title}</span>`;
    const preview = document.createElement('figure');
    preview.className = 'signpost-preview';
    preview.setAttribute('aria-hidden','true');
    preview.dataset.preview=board.id;
    preview.innerHTML = `<div class="woodland-hero-dream" data-page="${board.id}"><img class="woodland-hero-dream__picture" alt="" decoding="async" draggable="false" data-src="${previewSources[board.id].day}"><img class="woodland-hero-dream__frame" alt="" decoding="async" draggable="false" data-src="${path}dreams/cloud-frame-v1.webp"></div>`;
    thought.append(preview);
    links.set(board.id,link); previews.set(board.id,preview);
    return link;
  });
  nav.replaceChildren(...nodes);
  menu.classList.add('signpost-menu');
  const compactShop=matchMedia('(max-width:700px)');
  function syncPreviewArtwork() {
    const theme=root.dataset.theme==='night'?'night':'day';
    const language=root.lang.startsWith('nl')?'nl':'en';
    config.boards.forEach(board=>{
      const cloud=previews.get(board.id).querySelector('.woodland-hero-dream');
      const picture=cloud.querySelector('.woodland-hero-dream__picture');
      const source=board.id==='shop'&&theme==='night'
        ? `/assets/shop-night/closed-${compactShop.matches?'mobile':'desktop'}-${language}-v1.webp`
        : previewSources[board.id][theme];
      cloud.dataset.heroSource=source;cloud.dataset.theme=theme;
      picture.dataset.src=source;
      if(picture.hasAttribute('src')&&picture.getAttribute('src')!==source)picture.src=source;
    });
  }
  compactShop.addEventListener('change',syncPreviewArtwork);
  syncPreviewArtwork();
  new MutationObserver(syncPreviewArtwork).observe(root,{attributes:true,attributeFilter:['data-theme','lang']});
  function freezePreview(id='woodland') {
    const cloud=previews.get(id).querySelector('.woodland-hero-dream');
    // Only the painted rim is copied. The same hero remains on the camera plane.
    const frozen=document.createElement('div');
    frozen.className='woodland-hero-dream';
    frozen.append(cloud.querySelector('.woodland-hero-dream__frame').cloneNode(true));
    return frozen;
  }

  let ready;
  function prepare() {
    syncScene();
    if (!ready) {
      prepared=true;
      // Only visible menu art blocks opening; page previews load when selected.
      const images=[scene,...nav.querySelectorAll('img[data-src]')];
      images.forEach(image=>{image.src=image.dataset.src;});
      ready=Promise.all(images.map(image=>image.decode().catch(()=>{}))).then(()=>{
        menu.classList.add('is-signpost-ready');
      });
    }
    return Promise.all([ready,sceneReady]);
  }
  let hovered = null, focused = null, navigating = false, navigationId = null;
  function activate() {
    const selected = navigating && navigationId ? navigationId : hovered || focused;
    menu.classList.toggle('has-signpost-thought',Boolean(selected));
    const compact=menu.classList.contains('is-signpost-compact');
    if(selected&&previews.has(selected)&&!compact){
      previews.get(selected).querySelectorAll('img[data-src]').forEach(image=>{
        if(image.getAttribute('src')!==image.dataset.src)image.src=image.dataset.src;
      });
    }
    const painted = Boolean(selected && previews.has(selected) && !compact);
    thought.classList.toggle('is-painted-thought',painted);
    menu.classList.toggle('has-painted-thought',painted);
    config.boards.forEach(board => {
      links.get(board.id).classList.toggle('is-signpost-active',selected===board.id);
      previews.get(board.id).classList.toggle('is-signpost-visible',selected===board.id);
    });
    const board = config.boards.find(board=>board.id===selected);
    status.textContent = board && !compact ? `${root.lang.startsWith('en') ? 'The fox is thinking of' : 'De vos denkt aan'} ${board.title}` : '';
  }
  nav.addEventListener('pointerover',event=>{
    if (event.pointerType==='touch') return;
    const link = event.target.closest('[data-signpost]');
    hovered = link?.dataset.signpost || null;
    activate();
  });
  nav.addEventListener('pointerout',event=>{
    const next = event.relatedTarget?.closest?.('[data-signpost]');
    hovered = next?.dataset.signpost || null;
    activate();
  });
  nav.addEventListener('focusin',event=>{
    focused = event.target.closest('[data-signpost]')?.dataset.signpost || null;
    activate();
  });
  nav.addEventListener('focusout',event=>{
    focused = event.relatedTarget?.closest?.('[data-signpost]')?.dataset.signpost || null;
    activate();
  });
  nav.addEventListener('pointerdown',event=>{
    const link = event.target.closest('[data-signpost]');
    if (link) { hovered=link.dataset.signpost; activate(); }
  });
  // The existing navigation listener owns click, modifiers, close and page handoff.
  // These links intentionally have no specialized cabin-card transition attributes.
  nav.addEventListener('click',event=>{
    if (event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.target.closest('a')) navigating=true;
  },true);
  const trigger = document.querySelector('.woodland-toggle');
  trigger?.addEventListener('pointerenter',prepare,{once:true});
  trigger?.addEventListener('focus',prepare,{once:true});
  document.addEventListener('veluwe:menu-open',()=>{
    hovered=focused=null; navigating=false; navigationId=null; menu.scrollTop=0; activate(); prepare(); layout();
  });
  document.addEventListener('veluwe:menu-close',()=>{
    hovered=focused=null; activate();
    if (!navigating) trigger?.focus({preventScroll:true});
  });
  function layout() {
    const origin = trigger?.getBoundingClientRect();
    if (origin) {
      menu.style.setProperty('--menu-origin-x',origin.left+origin.width/2+'px');
      menu.style.setProperty('--menu-origin-y',origin.top+origin.height/2+'px');
    }
    const width=menu.clientWidth || innerWidth, height=menu.clientHeight || innerHeight;
    const landscape=width>600&&height<540;
    const compact=width<=760||(width<=1000&&landscape);
    menu.classList.toggle('is-signpost-compact',compact);
    menu.classList.toggle('is-signpost-landscape',compact&&landscape);
    if(compact){
      const gap=10,safeBottom=24;
      const total=config.boards.reduce((sum,board)=>sum+board.height,0);
      const maxWidth=Math.max(...config.boards.map(board=>board.width));
      let sceneHeight;
      if(landscape){
        const scale=Math.min((width-64)/2/maxWidth,.57);
        const rowHeight=150*scale+gap,top=88,poleTop=60;
        sceneHeight=Math.max(height,top+rowHeight*3+safeBottom);
        config.boards.forEach((board,index)=>{
          const column=index%2,row=Math.floor(index/2),w=board.width*scale,h=board.height*scale;
          Object.assign(links.get(board.id).style,{left:(column+.5)*width/2-w/2+'px',top:top+row*rowHeight+'px',width:w+'px',height:h+'px'});
        });
        Object.assign(stem.style,{left:width/4-17+'px',top:poleTop+'px',width:'34px',height:sceneHeight-poleTop+'px'});
        Object.assign(compactFox.style,{right:width*.12+'px',top:top+rowHeight*2-8+'px',width:'110px',height:'100px'});
        Object.assign(thought.style,{left:width*.38+'px',top:'70px',width:width*.3+'px',height:'120px'});
      }else{
        const top=Math.max(100,Math.min(136,height*.15));
        const poleTop=Math.max(70,top-30);
        const scale=Math.min((width-16)/maxWidth,.82);
        const fullHeight=total*scale+gap*4;
        sceneHeight=Math.max(height,top+fullHeight+safeBottom);
        let y=top;
        config.boards.forEach((board,index)=>{
          const w=board.width*scale,h=board.height*scale;
          Object.assign(links.get(board.id).style,{left:(width-w)/2+(index%2?3:-3)+'px',top:y+'px',width:w+'px',height:h+'px'});
          y+=h+gap;
        });
        Object.assign(stem.style,{left:width/2-17+'px',top:poleTop+'px',width:'34px',height:sceneHeight-poleTop+'px'});
        Object.assign(thought.style,{left:'16px',top:'72px',width:width*.62+'px',height:Math.max(74,top-92)+'px'});
        Object.assign(compactFox.style,{right:'14px',top:top-112+'px',width:'92px',height:'104px'});
        dots.forEach((dot,index)=>{
          const size=8+index*6;
          Object.assign(dot.style,{left:width-88-index*17+'px',top:top-70-index*15+'px',width:size+'px',height:size*.88+'px'});
        });
      }
      inner.style.height=sceneHeight+'px';
      // Crop to the original scene's right-hand landscape. Its baked signs and
      // small fox stay outside the phone canvas, including landscape phones.
      const backgroundScale=Math.max(width/(config.width-932),sceneHeight/config.height);
      const backgroundWidth=config.width*backgroundScale,backgroundHeight=config.height*backgroundScale;
      Object.assign(scene.style,{left:width-backgroundWidth+'px',top:sceneHeight-backgroundHeight+'px',width:backgroundWidth+'px',height:backgroundHeight+'px'});
    } else {
      inner.style.removeProperty('height');
      // Cover the viewport while keeping all five boards inside the visible area.
      const coverage=Math.max(width/config.width,height/config.height);
      const first=config.boards[0], lastBoard=config.boards.at(-1);
      const fits=(lastBoard.y+lastBoard.height-first.y)*coverage <= height-68;
      const scale=fits ? coverage : Math.min(width/config.width,height/config.height);
      const x=(width-config.width*scale)/2;
      const minY=66-config.boards[0].y*scale;
      const last=config.boards.at(-1);
      const maxY=height-16-(last.y+last.height)*scale;
      let y=(height-config.height*scale)/2;
      if (minY<=maxY) y=Math.min(maxY,Math.max(minY,y));
      if (fits) y=Math.min(0,Math.max(height-config.height*scale,y));
      Object.assign(scene.style,{left:x+'px',top:y+'px',width:config.width*scale+'px',height:config.height*scale+'px'});
      Object.assign(stem.style,{left:x+445*scale+'px',top:y+25*scale+'px',height:730*scale+'px',width:44*scale+'px'});
      config.boards.forEach(board=>Object.assign(links.get(board.id).style,{
        left:x+board.x*scale+'px',top:y+board.y*scale+'px',width:board.width*scale+'px',height:board.height*scale+'px'
      }));
      Object.assign(thought.style,{
        left:x+940*scale+'px',top:Math.max(82,y+105*scale)+'px',width:620*scale+'px',height:390*scale+'px'
      });
      [[823,624,19],[869,566,30],[928,512,42]].forEach(([dx,dy,size],index)=>{
        Object.assign(dots[index].style,{left:x+dx*scale+'px',top:y+dy*scale+'px',width:size*scale+'px',height:size*.88*scale+'px'});
      });
    }
  }
  addEventListener('resize',layout,{passive:true});
  addEventListener('orientationchange',layout);
  layout();
  window.veluweSignpost = {prepare,freezePreview,freezeWoodland:()=>freezePreview('woodland'),beginNavigation(id) {navigationId=id; hovered=id; focused=null; navigating=true; activate();}};
  if (menu.open) prepare();
  // Hidden menu paintings are optional until a phone visitor opens the menu.
  else if (matchMedia('(min-width:761px) and (hover:hover) and (pointer:fine)').matches && !navigator.connection?.saveData) {
    if ('requestIdleCallback' in window) requestIdleCallback(prepare,{timeout:1800});
    else setTimeout(prepare,800);
  }
})();
