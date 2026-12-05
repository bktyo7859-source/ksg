/* Little adventures: real interaction events, device-local progress, no analytics. */
(() => {
  'use strict';
  if(window.veluweMissionsReady)return;
  const base='/assets/missions/',key='veluwe-little-adventures-v1';
  window.veluweMissionsReady=(async()=>{
    if(!window.VeluweMissionModel)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=base+'model.js?v=20261102-day-night-5';s.onload=resolve;s.onerror=reject;document.head.append(s);});
    const Model=window.VeluweMissionModel;
    if(!Model.pages.includes(Model.path(location.pathname)))return;
    if(!window.VeluwePostcard)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=base+'postcard/postcard.js?v=20261102-quest-4';script.onload=resolve;script.onerror=reject;document.head.append(script);});
    const root=document.documentElement,scope=new AbortController(),signal=scope.signal;
    const on=(target,type,fn,options={})=>target.addEventListener(type,fn,{...options,signal});
    const t=(en,nl)=>root.lang.startsWith('nl')?nl:en;
    const motion=window.veluweMotion?.query||matchMedia('(prefers-reduced-motion: reduce)');
    const shared=window.parent.veluweNavigationHost?window.parent:window;
    let retired=false,opening=false,processing=false,toastTimer=0,visitTimer=0,audio=null,output=null,lastOpener=null;
    const flights=new Set(),queue=[];
    function read(){try{const value=localStorage.getItem(key);if(value)return Model.clean(JSON.parse(value));}catch(_){}return Model.clean(shared.veluweMissionMemory);}
    let state=read();
    const ready=()=>Model.ready(state),count=()=>Model.ids.filter(id=>state.done[id]).length;
    function save(next){state=Model.clean(next);shared.veluweMissionMemory=state;try{localStorage.setItem(key,JSON.stringify(state));}catch(_){}render();document.dispatchEvent(new CustomEvent('veluwe:missions-change',{detail:{complete:count(),ready:ready(),claimed:Boolean(state.claimedAt)}}));}
    const names={fire:['LIGHT THE FIRE','STEEK HET VUUR AAN'],berry:['BERRY CHAMPION','BESSENKAMPIOEN'],oak:['RUSTLE THE BRANCHES','SCHUD DE TAKKEN'],explore:['KNOW YOUR WAY','KEN DE WEG']};
    const icons={fire:'mission-fire',berry:'mission-berry',oak:'mission-oak',explore:'mission-fox'};
    const explorationStops=[
      {id:'home-day',href:'/?intro=0&theme=day',label:['Home page · day','Startpagina · overdag']},
      {id:'home-night',href:'/?intro=0&theme=night',label:['Home page · night','Startpagina · nacht']},
      {id:'cabin-day',href:'/verkennen/boshuis/?theme=day',label:['Any cabin · day','Een huisje · overdag']},
      {id:'cabin-night',href:'/verkennen/boshuis/?theme=night',label:['Any cabin · night','Een huisje · nacht']}
    ];
    const image=(name,cls='')=>{
      const version=name==='popup-shell'||name.startsWith('thumb-')?'?v=menu-2':'';
      return `<img class="${cls}" data-mission-src="${base+name}.webp${version}" alt="" decoding="async">`;
    };
    const launch=document.createElement('button');launch.type='button';launch.className='mission-launcher';launch.setAttribute('aria-haspopup','dialog');launch.setAttribute('aria-controls','little-adventures');launch.setAttribute('aria-expanded','false');launch.innerHTML='<img alt="" width="57" height="57">';
    const language=document.querySelector('.woodland-language-toggle'),dock=document.querySelector('.woodland-sound')||document.querySelector('.woodland-controls');
    if(!dock)return;
    if(language){language.before(launch);const setting=document.createElement('div');setting.className='mission-language-setting';setting.setAttribute('translate','no');setting.innerHTML='<span>Language / Taal</span>';setting.append(language);document.querySelector('.woodland-volume').append(setting);}else dock.prepend(launch);
    const popup=document.createElement('dialog');popup.id='little-adventures';popup.className='mission-popup';popup.setAttribute('translate','no');popup.setAttribute('aria-labelledby','mission-title');
    const pictures={fire:image('thumb-stove'),berry:image('thumb-arcade'),oak:image('thumb-pond')+image('thumb-oak','mission-card__oak'),explore:image('thumb-map')};
    const destinations={fire:'/verkennen/boshuis/#boshuis-fireplace-painting',berry:'/shop/',oak:'/?intro=0#water',explore:'/?intro=0'};
    popup.innerHTML=`<div class="mission-popup__panel"><div class="mission-popup__content">${image('popup-shell','mission-popup__paper')}<header class="mission-popup__heading"><h2 id="mission-title"></h2><button class="mission-popup__close" type="button">×</button></header><div class="mission-progress"><span class="mission-progress__count"></span><div class="mission-tokens">${Model.ids.map(id=>`<span class="mission-token" data-token="${id}" style="--mission-token:url('${base+icons[id]}.webp')">${image(icons[id])}</span>`).join('')}</div></div><div class="mission-grid">${Model.ids.map(id=>`<article class="mission-card" data-mission="${id}"><div class="mission-card__picture">${pictures[id]}</div><span class="mission-card__stamp" hidden></span><h3><a href="${destinations[id]}" data-leaf-link></a></h3><p></p></article>`).join('')}</div><div class="mission-prize"><p></p><a class="mission-shop-link fox-button" href="/shop/" data-leaf-link data-fox-variant="03" data-fox-motion="ribbon" data-fox-label hidden><span></span></a></div><details class="mission-places"><summary></summary><nav>${explorationStops.map((stop,i)=>`<a href="${stop.href}" data-place="${i}" data-leaf-link></a>`).join('')}</nav></details></div></div>`;
    const toast=document.createElement('div');toast.className='mission-toast';toast.hidden=true;toast.setAttribute('translate','no');toast.setAttribute('role','status');toast.innerHTML='<img alt=""><small></small><strong></strong><span></span>';
    const postcard=window.VeluwePostcard.create({onClose(opener){if(!retired&&opener?.isConnected)opener.focus({preventScroll:true});},onFlip:()=>play('pop')});
    const award=postcard.dialog;
    document.body.append(popup,toast,award);
    const popupImages=[...popup.querySelectorAll('[data-mission-src]')];
    let popupWarmup=null,renderedProgress;
    function preparePopupArt(priority) {
      for(const image of popupImages){
        const fetchPriority=priority==='auto'&&image.classList.contains('mission-popup__paper')?'high':priority;
        if(image.hasAttribute('src')){
          if(priority==='auto'&&!image.complete)image.fetchPriority=fetchPriority;
          continue;
        }
        image.fetchPriority=fetchPriority;
        image.src=image.dataset.missionSrc;
        image.decode?.().catch(()=>{});
      }
    }
    function canWarmPopup() {
      return !retired && !document.hidden && document.readyState==='complete' &&
        !root.classList.contains('is-intro-loading') && !navigator.connection?.saveData &&
        (!window.veluweNavigation || window.veluweNavigation.isActive());
    }
    function schedulePopupWarmup() {
      if(popupWarmup!==null || popupImages[0].hasAttribute('src') || !canWarmPopup())return;
      const warm=()=>{
        popupWarmup=null;
        if(canWarmPopup())preparePopupArt('low');
      };
      popupWarmup=window.requestIdleCallback?window.requestIdleCallback(warm,{timeout:1500}):setTimeout(warm,350);
    }
    function cancelPopupWarmup() {
      if(popupWarmup===null)return;
      if(window.cancelIdleCallback)window.cancelIdleCallback(popupWarmup);
      else clearTimeout(popupWarmup);
      popupWarmup=null;
    }
    function renderLauncher(){
      launch.disabled=processing;
      const n=count(),badge=state.claimedAt?'icon-prize-claimed':n===4?'icon-prize-ready':state.pending.length?'icon-new-completion':n?'icon-progress-'+n:popup.open?'icon-menu-open':'icon-idle';
      const src=base+badge+'.webp';if(launch.firstElementChild.getAttribute('src')!==src)launch.firstElementChild.src=src;
      launch.setAttribute('aria-label',t(`Little adventures, ${n} of 4 discovered${state.pending.length?', new keepsakes waiting':''}`,`Kleine avonturen, ${n} van 4 ontdekt${state.pending.length?', nieuwe vondsten wachten':''}`));launch.setAttribute('aria-expanded',String(popup.open));
    }
    function render(){
      renderedProgress=JSON.stringify(state);
      renderLauncher();
      const n=count();
      popup.querySelector('h2').textContent=t('LITTLE ADVENTURES','KLEINE AVONTUREN');popup.querySelector('.mission-popup__close').setAttribute('aria-label',t('Close adventures','Sluit avonturen'));
      popup.querySelector('.mission-progress__count').textContent=t(`${n} OF 4 DISCOVERED`,`${n} VAN 4 ONTDEKT`);
      popup.querySelectorAll('[data-token]').forEach(el=>{const id=el.dataset.token;el.classList.toggle('is-collected',Boolean(state.done[id])&&!state.pending.includes(id));el.setAttribute('aria-label',t(...names[id])+': '+t(state.done[id]?'discovered':'not discovered',state.done[id]?'ontdekt':'nog niet ontdekt'));});
      const hints={fire:t('Light a fire in any cabin, day or night.','Steek een vuur aan in een van de huisjes, overdag of ’s nachts.'),berry:t('Win Berry Run in the woodland shop.','Win Berry Run in de boswinkel.'),oak:t('Give the oak by the pond a shake.','Schud de eik bij de vijver.'),explore:t(`Visit the home page and any cabin in both day and night mode. ${state.explored.length}/4 views discovered.`,`Bezoek de startpagina en een huisje, allebei overdag én ’s nachts. ${state.explored.length}/4 weergaven ontdekt.`)};
      popup.querySelectorAll('[data-mission]').forEach(el=>{const id=el.dataset.mission;el.querySelector('h3 a').textContent=t(...names[id]);el.querySelector('p').textContent=hints[id];const stamp=el.querySelector('.mission-card__stamp');stamp.hidden=!state.done[id];stamp.textContent=t('✓ DISCOVERED','✓ ONTDEKT');});
      popup.querySelector('.mission-prize p').innerHTML=state.claimedAt?t('Friend of the Woods.<br>The fox’s thank-you is yours.','Vriend van het bos.<br>Een bedankje van de vos, voor jou.'):ready()?t('All four keepsakes collected.<br>The fox has a little thank-you for you.','Alle vier de vondsten verzameld.<br>De vos heeft een bedankje voor je.'):t('Collect all four little keepsakes.<br>Then talk to the fox in the woodland shop.','Verzamel alle vier de vondsten.<br>Praat daarna met de vos in de boswinkel.');
      const shop=popup.querySelector('.mission-shop-link'),night=root.dataset.theme==='night';shop.hidden=!ready();shop.href='/shop/?adventures=1';shop.dataset.dayVisit=String(night);shop.querySelector('span').textContent=night?t('Visit shop by day →','Overdag naar de winkel →'):t('Visit the shop →','Naar de winkel →');
      if(!shop.hidden&&!shop.hasAttribute('data-fox-button')){
        shop.setAttribute('data-fox-button','');
        window.veluwePaintedButtons?.enhance?.(shop);
      }
      popup.querySelector('.mission-places summary').textContent=t(`Day & night views · ${state.explored.length}/4`,`Dag- en nachtweergaven · ${state.explored.length}/4`);
      popup.querySelector('.mission-places').hidden=Boolean(state.done.explore);
      popup.querySelectorAll('[data-place]').forEach(a=>{const stop=explorationStops[Number(a.dataset.place)];a.textContent=t(...stop.label);a.dataset.visited=String(state.explored.includes(stop.id));});
      const nextView=explorationStops.find(stop=>!state.explored.includes(stop.id));
      popup.querySelector('[data-mission="explore"] h3 a').href=nextView?.href||destinations.explore;
      postcard.setLanguage();
      const fox = document.querySelector('.fox-hotspot');
      if(fox&&ready())postcard.preload().catch(()=>{});
      const rewardIcon = base + (state.claimedAt ? 'icon-prize-claimed' : 'icon-prize-ready') + '.webp';
      if (fox) {
        fox.classList.toggle('mission-reward-complete', ready());
        fox.classList.toggle('mission-reward-ready', ready() && !state.claimedAt);
        let marker = fox.querySelector('.mission-quest-marker');
        if (ready() && !marker) {
          marker = document.createElement('img'); marker.className = 'mission-quest-marker';
          marker.alt = ''; marker.setAttribute('aria-hidden', 'true'); marker.width = marker.height = 80; marker.draggable = false;
          fox.append(marker);
        }
        if (marker) { marker.hidden = !ready(); if (ready() && marker.getAttribute('src') !== rewardIcon) marker.src = rewardIcon; }
        fox.setAttribute('aria-label', ready() ? t('Woodland award — talk to the fox', 'Bosonderscheiding — praat met de vos') : t('Chat with the fox behind the counter', 'Praat met de vos achter de toonbank'));
        const label = fox.querySelector('.hotspot-label')?.firstChild;
        if (label?.nodeType === Node.TEXT_NODE) label.nodeValue = ready() ? t('Woodland award ', 'Bosonderscheiding ') : t('Fancy a chat? ', 'Even een praatje? ');
      }
      document.querySelectorAll('.reply--mission').forEach(button => {
        button.dataset.missionReady = String(ready() && !state.claimedAt);
        const icon = button.querySelector('.mission-reply-icon');
        if (icon && icon.getAttribute('src') !== rewardIcon) icon.src = rewardIcon;
      });
      root.dataset.missionsComplete=String(n);root.dataset.missionAward=state.claimedAt?'claimed':ready()?'ready':'locked';
    }
    function soundAllowed(){return !retired&&!document.hidden&&root.dataset.audioOutput!=='silent'&&document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='true';}
    function volume(){try{const v=localStorage.getItem('veluwe-master-volume');return v!==null&&Number.isFinite(Number(v))?Math.max(0,Math.min(1,Number(v))):.65;}catch(_){return .65;}}
    function prepareAudio(){
      if(!soundAllowed())return false;
      try{
        if(!audio){audio=shared.veluweMissionAudio;if(!audio||audio.state==='closed'){audio=new (shared.AudioContext||shared.webkitAudioContext)();shared.veluweMissionAudio=audio;}output=audio.createGain();output.connect(audio.destination);}
        output.gain.value=volume();audio.resume().catch(()=>{});return true;
      }catch(_){return false;}
    }
    function play(kind='chime',index=0,delay=0){
      if(!prepareAudio())return;
      try{
        const now=audio.currentTime+delay;
        function tone(from,to,duration,gain,start=now){const o=audio.createOscillator(),g=audio.createGain();o.frequency.setValueAtTime(from,start);if(to)o.frequency.exponentialRampToValueAtTime(to,start+duration*.8);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(gain,start+.004);g.gain.exponentialRampToValueAtTime(.0001,start+duration);o.connect(g);g.connect(output);o.onended=()=>{o.disconnect();g.disconnect();};o.start(start);o.stop(start+duration+.01);return o;}
        if(kind==='pop'){
          const pitch=1+index*.025,o=tone(230*pitch,null,.105,.095);o.frequency.exponentialRampToValueAtTime(620*pitch,now+.009);o.frequency.exponentialRampToValueAtTime(125*pitch,now+.082);tone(105,60,.09,.025);
          const b=audio.createBuffer(1,Math.ceil(audio.sampleRate*.014),audio.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);const click=audio.createBufferSource(),g=audio.createGain();click.buffer=b;g.gain.value=.007;click.connect(g);g.connect(output);click.onended=()=>{click.disconnect();g.disconnect();};click.start(now);
        }else [659.25,880,1046.5].forEach((f,i)=>tone(f,null,.44,.035,now+i*.09));
      }catch(_){}
    }
    const animation=async(el,frames,options)=>{if(motion.matches||retired)return;const a=el.animate(frames,options);flights.add(a);try{await a.finished;}catch(_){}finally{flights.delete(a);}};
    // Share the modal top layer, outside the scrolling/animated paper panel.
    const cursorParents=new Map();
    function placeCursor(){
      if(!popup.open)return;
      document.querySelectorAll('.veluwe-cursor-burst,.veluwe-cursor').forEach(layer=>{
        if(!cursorParents.has(layer))cursorParents.set(layer,layer.parentElement);
        if(layer.parentElement!==popup)popup.append(layer);
      });
    }
    function restoreCursor(){
      if(popup.open)return;
      for(const [layer,parent]of cursorParents){
        if(layer.parentElement===popup)(parent?.isConnected&&!parent.closest('dialog:not([open])')?parent:document.body).append(layer);
      }
      cursorParents.clear();
    }
    async function open(){
      if(popup.open||opening||retired)return;opening=true;toast.hidden=true;clearTimeout(toastTimer);
      state=read();
      if(JSON.stringify(state)!==renderedProgress)render();
      cancelPopupWarmup();
      document.querySelector('#woodland-menu[open]')?.close();popup.showModal();placeCursor();requestAnimationFrame(placeCursor);renderLauncher();
      const reveal=animation(popup.querySelector('.mission-popup__panel'),[{transform:'translate(10px,-12px) scale(.72)',opacity:0},{transform:'scale(1.035)',opacity:1,offset:.65},{transform:'scale(.987)',opacity:1,offset:.85},{transform:'scale(1)',opacity:1}],{duration:340,easing:'cubic-bezier(.2,.8,.2,1)'});
      preparePopupArt('auto');
      await reveal;
      if(!popup.open||retired){opening=false;return;}
      const pending=[...state.pending];
      await Promise.all(pending.map(async(id,i)=>{const img=popup.querySelector(`[data-token="${id}"] img`);play('pop',i,motion.matches?i*.09:.25+i*.11);await animation(img,[{transform:'scale(.05) rotate(-40deg)',opacity:0},{transform:'scale(1.4) rotate(12deg)',opacity:1,offset:.58},{transform:'scale(.87) rotate(-5deg)',opacity:1,offset:.78},{transform:'scale(1.06)',opacity:1,offset:.91},{transform:'scale(1)',opacity:1}],{duration:460,delay:i*110,fill:'forwards',easing:'cubic-bezier(.18,.9,.25,1)'});img.getAnimations().forEach(a=>a.cancel());}));
      if(popup.open&&!retired&&pending.length)save(Model.step(read(),{type:'collect',ids:pending}));opening=false;
    }
    async function celebrate(){
      if(processing||retired)return;processing=true;root.classList.remove('woodland-mobile-resting');render();
      while(queue.length&&!retired){
        const {id,origin}=queue.shift();if(popup.open)popup.close();
        const target=launch.getBoundingClientRect(),from=origin||{x:innerWidth*.48,y:innerHeight*.55},to={x:target.x+target.width/2,y:target.y+target.height/2};
        const img=new Image();img.className='mission-flight';img.alt='';img.src=base+icons[id]+'.webp';document.body.append(img);
        const frames=[];for(let i=0;i<=24;i++){const s=i/24,u=1-s,x=u*u*u*from.x+3*u*u*s*(from.x-45)+3*u*s*s*(to.x-95)+s*s*s*to.x,y=u*u*u*from.y+3*u*u*s*Math.max(35,from.y-170)+3*u*s*s*(to.y+90)+s*s*s*to.y;frames.push({transform:`translate(${x-32}px,${y-32}px) rotate(${-35+350*s}deg) scale(${1.1-.68*s})`,opacity:i?1:0,offset:s});}
        await animation(img,frames,{duration:980,fill:'forwards',easing:'cubic-bezier(.3,.02,.4,1)'});img.remove();if(retired)break;
        render();play();await animation(launch,[{transform:'scale(1)'},{transform:'scale(1.25) rotate(9deg)',offset:.28},{transform:'scale(.9) rotate(-7deg)',offset:.6},{transform:'scale(1.07)',offset:.82},{transform:'scale(1)'}],{duration:420});
        toast.querySelector('img').src=base+icons[id]+'.webp';toast.querySelector('small').textContent=t('LITTLE ADVENTURE DISCOVERED','KLEIN AVONTUUR ONTDEKT');toast.querySelector('strong').textContent=t(...names[id]);toast.querySelector('span').textContent=t('Your keepsake is waiting. Open the blue badge.','Je vondst wacht op je. Open het blauwe blad.');toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},5000);
      }processing=false;render();
    }
    function complete(event,element){
      if(retired||window.veluweNavigation&&!window.veluweNavigation.isActive())return;
      const before=read(),next=Model.step(before,event),added=Model.ids.filter(id=>next.done[id]&&!before.done[id]);save(next);
      const rect=element?.getBoundingClientRect();const origin=rect&&rect.width&&rect.top<innerHeight&&rect.bottom>0?{x:rect.left+rect.width/2,y:Math.max(40,Math.min(innerHeight-40,rect.top+rect.height/2))}:null;
      for(const id of added)queue.push({id,origin});if(added.length)celebrate();
    }
    const isHome=Model.path(location.pathname)==='/';
    function visit(){
      clearTimeout(visitTimer);visitTimer=0;
      if(retired||document.hidden||window.veluweNavigation&&!window.veluweNavigation.isActive())return;
      if(root.classList.contains('is-intro-loading')||root.classList.contains('is-intro-welcome'))return;
      if(isHome&&root.dataset.sceneReady!=='true')return;
      // Credit the selected scene once its transition cover has opened.
      if(window.veluweTransition?.busy){visitTimer=setTimeout(visit,200);return;}
      const event={type:'visit',path:location.pathname,theme:root.dataset.theme,visible:true};
      const before=read(),next=Model.step(before,event);
      if(JSON.stringify(next)!==JSON.stringify(before))complete(event,isHome?document.querySelector('.hero'):null);
    }
    function claim(opener){
      state=read();if(!ready()||Model.path(location.pathname)!=='/shop/'||document.querySelector('#conversation')?.hidden!==false||document.body.dataset.mood!=='happy')return false;
      save(Model.step(state,{type:'claim',atFox:true}));lastOpener=opener||document.activeElement;if(popup.open)popup.close();postcard.open(lastOpener);play();return true;
    }
    on(launch,'click',()=>popup.open?popup.close():open());on(popup.querySelector('.mission-popup__close'),'click',()=>popup.close());on(popup,'click',e=>{if(e.target===popup)popup.close();});
    const warmOnIntent=()=>{if(!navigator.connection?.saveData)preparePopupArt('auto');};
    on(launch,'pointerenter',warmOnIntent);on(launch,'focus',warmOnIntent);
    on(window,'load',schedulePopupWarmup,{once:true});
    on(window,'veluwe:page-active',schedulePopupWarmup);on(window,'veluwe:intro-complete',schedulePopupWarmup);
    on(popup,'close',()=>{restoreCursor();renderLauncher();launch.focus({preventScroll:true});});on(popup,'click',e=>{if(e.target.closest('a'))popup.close();});
    on(window,'veluwe:hearth-lit',e=>complete({type:'fire',...e.detail},document.querySelector('.fireplace-game')));
    on(window,'veluwe:tree-shake',()=>complete({type:'oak',shaken:true},document.querySelector('.pond__tree-layer,.pond__tree')));
    on(document,'veluwe:merch-reward-earned',e=>{const run=window.veluweBerryRun?.state;if(e.detail?.game==='berry-run'&&run?.mode==='complete'&&run.rewardEarned)complete({type:'berry',won:true,sandbox:window.veluweBerrySave?.sandbox===true},document.querySelector('#arcadeView'));});
    on(window,'veluwe:page-active',visit);on(window,'pageshow',visit);on(window,'veluwe:intro-complete',visit);on(window,'resize',visit,{passive:true});
    on(document,'pointerdown',e=>{if(e.isTrusted)prepareAudio();},{capture:true,passive:true});on(document,'keydown',e=>{if(e.isTrusted)prepareAudio();},{capture:true});
    on(window,'storage',e=>{if(e.key===key){state=read();render();}if(output)output.gain.value=soundAllowed()?volume():0;});
    on(document,'veluwe:volume-change',()=>{if(output)output.gain.value=soundAllowed()?volume():0;});
    const observer=new MutationObserver(records=>{
      if(records.some(({attributeName})=>attributeName==='lang'||attributeName==='data-theme'))render();
      if(records.some(({attributeName})=>attributeName==='data-theme'||attributeName==='data-scene-ready'))visit();
      if(output)output.gain.value=soundAllowed()?volume():0;
    });
    observer.observe(root,{attributes:true,attributeFilter:['lang','data-theme','data-scene-ready']});
    const soundObserver=new MutationObserver(()=>{if(output)output.gain.value=soundAllowed()?volume():0;});const soundToggle=document.querySelector('.sound-toggle');if(soundToggle)soundObserver.observe(soundToggle,{attributes:true,attributeFilter:['aria-pressed']});
    on(document,'visibilitychange',()=>{if(document.hidden)audio?.suspend();else{visit();schedulePopupWarmup();}});
    on(window,'veluwe:page-retired',()=>{retired=true;cancelPopupWarmup();scope.abort();observer.disconnect();soundObserver.disconnect();clearTimeout(visitTimer);clearTimeout(toastTimer);for(const a of flights)a.cancel();document.querySelectorAll('.mission-flight').forEach(el=>el.remove());if(popup.open)popup.close();restoreCursor();postcard.destroy();toast.remove();output?.disconnect();},{once:true});
    window.veluweMissions=Object.freeze({get ready(){state=read();return ready();},get claimed(){state=read();return Boolean(state.claimedAt);},get state(){return Model.clean(read());},claim,open});
    render();visit();schedulePopupWarmup();
    const previousRun=window.veluweBerrySave?.read();if(!window.veluweBerrySave?.sandbox&&previousRun?.mode==='complete'&&previousRun.rewardEarned)complete({type:'berry',won:true});
    if(ready()&&Model.path(location.pathname)==='/shop/'&&new URLSearchParams(location.search).get('adventures')==='1'&&root.dataset.theme==='night'){
      // The explicitly labelled daytime visit arrives beneath the existing cover.
      // Starting another theme transition here would collide with that arrival.
      root.dataset.theme='day';window.veluweIncomingTheme='day';try{localStorage.setItem('veluwe-scene-theme','day');}catch(_){}
      document.querySelectorAll('[data-scene-theme]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.sceneTheme==='day')));
    }
  })().catch(error=>console.warn('Little adventures could not load.',error));
})();
