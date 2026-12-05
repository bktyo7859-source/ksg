(() => {
  'use strict';
  const camera=document.querySelector('#arcadeCamera'),view=document.querySelector('#arcadeView');
  if(!camera||!view||window.veluweArcadeCoin)return;
  const source='/assets/shop-arcade/coin/gold-coin-edge-v2.webp';
  const preview=document.documentElement.dataset.coinPreview==='true';
  const saved=preview?null:window.veluweBerrySave?.read();
  let inserted=saved?.mode==='playing'||saved?.mode==='complete'||saved?.rewardEarned===true;
  let pending=null,animation=null,cancelled=false;
  const reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const slot=document.createElement('div');slot.className='arcade-coin-slot';slot.setAttribute('aria-hidden','true');
  slot.innerHTML='<span class="arcade-coin-slot__window"><img class="arcade-coin-slot__coin" alt="" width="80" height="80" draggable="false" hidden></span>';
  const coin=slot.querySelector('img');coin.src=source;camera.append(slot);
  const action=document.createElement('div');action.className='arcade-coin-action arcade-access';
  action.innerHTML='<button type="button" class="fox-button" data-fox-button data-fox-variant="03" data-fox-motion="ribbon" data-fox-label="Use coin"><span class="fox-button__fallback" aria-hidden="true"></span><span class="arcade-access__label">Use coin</span></button>';
  const button=action.querySelector('button');view.append(action);window.veluwePaintedButtons?.enhance(button);
  const status=document.createElement('p');status.className='sr-only';status.setAttribute('role','status');status.setAttribute('aria-live','polite');view.append(status);
  const active=()=>document.body.dataset.view==='arcade'&&!view.hidden&&!view.inert&&!document.hidden&&document.documentElement.dataset.theme!=='night'&&!document.documentElement.classList.contains('woodland-menu-open');
  const unlocked=()=>preview||window.veluweShopInventory?.state.arcadeUnlocked===true;
  const sound=window.VeluweCoinSound?new window.VeluweCoinSound({view,isActive:active}):null;
  function sync(){
    view.dataset.coinInserted=String(inserted);
    view.dataset.coinInserting=String(Boolean(pending));
    action.hidden=!unlocked()||(!preview&&inserted)||Boolean(pending);
    button.disabled=!active()||!unlocked()||Boolean(pending)||view.dataset.gameArt!=='ready';
    const label=preview?(document.documentElement.lang.startsWith('nl')?'Speel opnieuw':'Replay coin'):(document.documentElement.lang.startsWith('nl')?'Gebruik munt':'Use coin');
    button.dataset.foxLabel=label;button.querySelector('.arcade-access__label').textContent=label;
  }
  function publish(){sync();document.dispatchEvent(new CustomEvent('veluwe:arcade-coin-change',{detail:{inserted,busy:Boolean(pending)}}));}
  function cancel(){sound?.stop();if(!pending)return;cancelled=true;animation?.cancel();}
  function insert(){
    if(inserted&&!preview)return Promise.resolve(true);
    if(pending)return pending;
    if(!active()||!unlocked())return Promise.resolve(false);
    cancelled=false;if(preview)inserted=false;window.veluweArcadeControls?.reset();
    const soundReady=sound?.prepare();
    pending=(async()=>{
      try{
        await Promise.all([coin.decode(),soundReady]);
        if(cancelled||!active())return false;
        coin.hidden=false;
        status.textContent=document.documentElement.lang.startsWith('nl')?'De munt gaat in de automaat.':'Inserting your coin.';
        // The side view is painted into the sprite. Only slide it through
        // the fixed deck opening; never squash or rotate the face in CSS.
        animation=coin.animate(reduced.matches?[
          {transform:'translate(-50%,calc(-50% - 26px))'},
          {transform:'translate(-50%,calc(-50% + 64px))'}
        ]:[
          {transform:'translate(-50%,calc(-50% - 70px))',offset:0},
          {transform:'translate(-50%,calc(-50% - 70px))',offset:.16},
          {transform:'translate(-50%,calc(-50% + 58px))',offset:.9},
          {transform:'translate(-50%,calc(-50% + 64px))',offset:1}
        ],{duration:reduced.matches?100:1100,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
        sound?.play(reduced.matches?0:.32);
        await animation.finished;
        if(cancelled||!active())return false;
        inserted=true;
        status.textContent=document.documentElement.lang.startsWith('nl')?'Munt gebruikt. Veel speelplezier!':'Coin accepted. Enjoy the game!';
        return true;
      }catch(_){
        if(!cancelled)status.textContent=document.documentElement.lang.startsWith('nl')?'Probeer de munt opnieuw.':'Please try the coin again.';
        return false;
      }finally{
        coin.hidden=true;animation?.cancel();animation=null;pending=null;publish();
      }
    })();
    publish();return pending;
  }
  button.addEventListener('click',()=>preview?insert():document.dispatchEvent(new CustomEvent('veluwe:arcade-start-request')));
  new MutationObserver(()=>{if(!active())cancel();sync();}).observe(document.body,{attributes:true,attributeFilter:['data-view']});
  new MutationObserver(()=>{if(!active())cancel();}).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  new MutationObserver(sync).observe(view,{attributes:true,attributeFilter:['data-game-art']});
  document.addEventListener('veluwe:inventory-change',sync);
  document.addEventListener('veluwe:language-change',sync);
  window.addEventListener('pagehide',cancel);
  window.addEventListener('veluwe:page-retired',cancel);
  const dev=window.veluweBerrySave?.sandbox?Object.freeze({async setInserted(value){cancel();if(pending)await pending;inserted=Boolean(value);publish();return inserted;}}):undefined;
  window.veluweArcadeCoin=Object.freeze({insert,...(dev?{dev}:{}),get inserted(){return inserted;},get busy(){return Boolean(pending);}});
  sync();
})();
