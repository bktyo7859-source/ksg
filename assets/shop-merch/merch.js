(() => {
  'use strict';
  const root=document.documentElement, body=document.body, shop=document.querySelector('.shop');
  const wide=document.querySelector('#wideControls'), header=document.querySelector('.shop-header');
  const model=window.veluweMerchCart, storageKey='veluwe-shop-merch-v1', base='/assets/shop-merch/';
  if (!shop || !model) return;
  const lifetime=new AbortController(), on=(el,type,fn,options={})=>el.addEventListener(type,fn,{...options,signal:lifetime.signal});
  const reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)')), sandbox=window.veluweBerrySave?.sandbox;
  const english=()=>root.lang.startsWith('en'), t=(en,nl)=>english()?en:nl;
  const money=cents=>new Intl.NumberFormat(english()?'en-IE':'nl-NL',{style:'currency',currency:'EUR'}).format(cents/100);
  const catalog=[
    {id:'mug',name:['Mussoorie','Mussoorie'],description:['Scenic hill station · Queen of the Hills','Schilderachtig bergstadje · Queen of the Hills'],placeImage:base+'places/mussoorie.jpg',googleUrl:'https://www.google.com/search?q=Mussoorie',rect:[1024,492,1192,646],spot:[1064,539,1153,617],focus:[1108,584]},
    {id:'cap',name:['Kesharwala View Point','Kesharwala View Point'],description:['Theva–Maldevta Road · Raipur/Kesharwala, Dehradun','Theva–Maldevta Road · Raipur/Kesharwala, Dehradun'],placeImage:base+'places/kesharwala.jpg',googleUrl:'https://www.google.com/search?kgmid=%2Fg%2F11tdnk_z79',rect:[216,592,448,836],spot:[250,710,433,823],focus:[340,765]},
    {id:'notebook',name:["Gucchupani Robbers' Cave","Gucchupani Robbers' Cave"],description:['Popular natural water spot in Dehradun','Populaire natuurlijke waterplek in Dehradun'],placeImage:base+'places/gucchupani.jpg',googleUrl:'https://www.google.com/search?kgmid=%2Fg%2F11t7_v372z',rect:[88,88,248,268],spot:[115,123,204,231],focus:[160,179]},
    {id:'print',name:['Tapkeshwar Mahadev Mandir','Tapkeshwar Mahadev Mandir'],description:['Well-known spiritual stop around Dehradun','Bekende spirituele plek rondom Dehradun'],placeImage:base+'places/tapkeshwar.jpg',googleUrl:'https://www.google.com/search?kgmid=%2Fm%2F0k5wr7h',rect:[488,608,712,888],spot:[517,635,690,870],focus:[599,742]}
  ];
  const named=item=>item.name[english()?0:1], description=item=>item.description[english()?0:1];
  let state=read(), retired=false, operation=0, current=null, opener=null, hideTimer=0, takingTimer=0, noticeTimer=0;
  let restoreOverflow='', dialogOpener=null, cursorHomes=[];
  const images=new Map(), triggers=new Map(), patches=new Map();
  function read(fallback) {try{return model.clean(JSON.parse(sandbox?'null':localStorage.getItem(storageKey)));}catch(_){return model.clean(fallback);}}
  function reward() {return window.veluweBerrySave?.read();}
  function quote() {return model.quote(state,reward());}
  function inStock(id) {return !state.bag.includes(id);}
  function node(tag,className,text) {const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
  function painted(label,className) {
    const button=node('button','fox-button '+className);button.type='button';
    Object.assign(button.dataset,{foxButton:'',foxVariant:'03',foxMotion:'ribbon',foxLabel:''});
    const fallback=node('span','fox-button__fallback');fallback.setAttribute('aria-hidden','true');
    button.append(fallback,node('span','merch-cta-label',label));return button;
  }
  function labelButton(button,label) {button.querySelector('.merch-cta-label').textContent=label;button.setAttribute('aria-label',label);}
  function notice(message) {status.textContent=message;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{status.textContent='';},4200);}
  function commit(next) {
    state=model.clean(next);
    try{if(!sandbox)localStorage.setItem(storageKey,JSON.stringify(state));}catch(_){}
    render();document.dispatchEvent(new CustomEvent('veluwe:merch-change',{detail:{count:state.bag.length}}));
  }
  function refreshState() {if(!sandbox){state=read(state);render();}}
  function loadImage(src) {
    if (!images.has(src)) {const image=new Image();image.src=src;images.set(src,image.decode().then(()=>image).catch(error=>{images.delete(src);throw error;}));}
    return images.get(src);
  }
  const rail=node('nav','merch-mobile-rail');rail.setAttribute('translate','no');
  const patchNodes=[];
  for(const item of catalog) {
    const [x,y,x2,y2]=item.rect, patch=node('img','merch-patch');patch.alt='';patch.draggable=false;patch.width=x2-x;patch.height=y2-y;
    Object.assign(patch.style,{left:x/1536*100+'%',top:y/1024*100+'%',width:(x2-x)/1536*100+'%',height:(y2-y)/1024*100+'%'});
    patches.set(item.id,patch);patchNodes.push(patch);
    const button=node('button','merch-hotspot');button.type='button';button.dataset.merch=item.id;button.setAttribute('translate','no');
    const [sx,sy,sx2,sy2]=item.spot;
    Object.assign(button.style,{left:sx/1536*100+'%',top:sy/1024*100+'%',width:(sx2-sx)/1536*100+'%',height:(sy2-sy)/1024*100+'%'});
    button.append(node('span','merch-hotspot__dot','+'),node('span','merch-hotspot__label'));
    const shortcut=node('button','merch-mobile-item');shortcut.type='button';shortcut.dataset.merch=item.id;
    const thumb=node('img');thumb.src=item.placeImage;thumb.alt='';thumb.width=52;thumb.height=44;thumb.loading='lazy';shortcut.append(thumb);
    triggers.set(item.id,[button,shortcut]);rail.append(shortcut);wide.querySelector('.hotspot-board').append(button);
    for(const trigger of [button,shortcut]) {
      trigger.setAttribute('aria-controls','merchScene');trigger.setAttribute('aria-expanded','false');
      on(trigger,'click',()=>open(item,trigger));
      for(const event of ['pointerenter','focusin','pointerdown']) on(trigger,event,()=>prepare(item).catch(()=>{}),{passive:true});
    }
  }
  document.querySelector('.arcade-corner-patch').after(...patchNodes);wide.append(rail);
  const scene=node('section','merch-scene');scene.id='merchScene';scene.hidden=true;scene.inert=true;scene.setAttribute('translate','no');
  const picture=node('picture'), mobile=node('source'), painting=node('img','merch-scene__painting');
  mobile.media='(max-width:700px)';painting.alt='';painting.draggable=false;picture.append(mobile,painting);
  const back=node('button','merch-scene__back','←');back.type='button';
  const caption=node('div','merch-scene__caption'), title=node('h2'), detail=node('p'), price=node('p','merch-scene__price');caption.append(title,detail,price);
  const take=painted('','merch-take');scene.append(picture,back,caption,take);shop.append(scene);
  const bagButton=node('button','merch-bag');bagButton.type='button';bagButton.hidden=true;bagButton.setAttribute('translate','no');bagButton.setAttribute('aria-haspopup','dialog');bagButton.setAttribute('aria-controls','merchBag');
  const icon=node('img');icon.alt='';icon.width=64;icon.height=64;
  const count=node('span','merch-bag__count');bagButton.append(icon,count);shop.append(bagButton);
  const status=node('p','merch-notice');status.setAttribute('role','status');status.setAttribute('translate','no');shop.append(status);
  const dialog=node('dialog','merch-inventory');dialog.id='merchBag';dialog.dataset.lenisPrevent='';dialog.setAttribute('translate','no');dialog.setAttribute('aria-labelledby','merchBagTitle');
  const mat=node('div','merch-inventory__mat'), workspace=node('div','merch-inventory__workspace');
  const closeRail=node('div','merch-inventory__close-rail'), closeBag=node('button','merch-simple merch-inventory__close','×');closeBag.type='button';closeRail.append(closeBag);
  const display=node('section','merch-inventory__display'), decoration=node('img','merch-inventory__open-bag');decoration.src=base+'inventory/open-bag.webp';decoration.alt='';decoration.width=220;decoration.height=220;decoration.draggable=false;
  const bagList=node('ul','merch-inventory__items'), empty=node('div','merch-inventory__empty');
  const emptyArt=node('img');emptyArt.src=base+'inventory/open-bag.webp';emptyArt.alt='';emptyArt.width=260;emptyArt.height=260;emptyArt.draggable=false;
  const emptyMessage=node('p');empty.append(emptyArt,emptyMessage);display.append(decoration,bagList,empty);
  const receipt=node('section','merch-inventory__receipt'), dialogHead=node('div','merch-inventory__head'), dialogTitle=node('h2');dialogTitle.id='merchBagTitle';
  const headerStamp=node('img','merch-inventory__stamp');headerStamp.src=base+'inventory/berry-stamp.webp';headerStamp.alt='';headerStamp.width=60;headerStamp.height=44;
  dialogHead.append(dialogTitle,headerStamp);
  const receiptItems=node('ul','merch-inventory__receipt-items'), summary=node('dl','merch-inventory__summary');summary.setAttribute('aria-live','polite');summary.setAttribute('aria-atomic','true');
  const coupon=node('div','merch-inventory__reward'), couponStamp=node('img');couponStamp.src=base+'inventory/berry-stamp.webp';couponStamp.alt='';couponStamp.width=48;couponStamp.height=40;
  const couponNote=node('p','merch-inventory__coupon');coupon.append(couponStamp,couponNote);
  const checkout=painted('','merch-checkout'), continueButton=node('button','merch-simple merch-inventory__continue');continueButton.type='button';
  const demo=node('p','merch-inventory__demo');receipt.append(dialogHead,receiptItems,summary,coupon,checkout,continueButton,demo);
  workspace.append(display,receipt);mat.append(closeRail,workspace);dialog.append(mat);shop.append(dialog);
  const bagRows=new Map();
  function bagName(item) {
    const names={mug:['Woodland mug','Bosmok'],cap:['Blue cap','Blauwe bospet'],notebook:['Fox notebook','Vossenboek'],print:['Moonlit print','Maanlichtprint']};
    return names[item.id][english()?0:1];
  }
  function warmBag() {
    if(retired)return Promise.resolve();
    const files=['linen-mat','receipt-paper','open-bag','price-tag','berry-stamp',...state.bag.map(id=>id+'-object')];
    return Promise.allSettled(files.map(id=>loadImage(base+'inventory/'+id+'.webp')));
  }

  function render() {
    if(retired)return;
    count.textContent=state.bag.length;count.hidden=!state.bag.length;
    bagButton.setAttribute('aria-label',t(`Your bag, ${state.bag.length} items`,`Je tas, ${state.bag.length} artikelen`));
    rail.setAttribute('aria-label',t('Take a closer look at the merchandise','Bekijk de winkelspullen van dichtbij'));
    for(const item of catalog) {
      const stock=inStock(item.id), patch=patches.get(item.id);
      patch.hidden=true;
      for(const button of triggers.get(item.id)) {button.hidden=!stock;button.setAttribute('aria-label',t('Look at ','Bekijk ')+named(item));button.title=named(item);}
      triggers.get(item.id)[0].querySelector('.merch-hotspot__label').textContent=named(item)+' ↗';
    }
    rail.hidden=!catalog.some(item=>inStock(item.id));
    if(current){title.textContent=named(current);detail.textContent=description(current);price.textContent=t('Nearby Place · Dehradun & Mussoorie','In de buurt · Dehradun & Mussoorie');scene.setAttribute('aria-label',named(current));}
    back.setAttribute('aria-label',t('Back to Nearby Places','Terug naar In de buurt'));
    labelButton(take,t('View on Google ↗','Bekijk op Google ↗'));
    renderBag();
  }
  function renderBag() {
    if(!dialog.open)return;
    const shown=catalog.filter(item=>state.bag.includes(item.id)), bill=quote(), closed=root.dataset.theme==='night';
    const focusedItem=document.activeElement?.closest('[data-bag-item]')?.dataset.bagItem;
    dialog.dataset.count=String(shown.length);
    dialogTitle.textContent=t('Your woodland bag','Je bostas');
    closeBag.setAttribute('aria-label',t('Close your bag','Sluit je tas'));
    display.setAttribute('aria-label',t('The treasures in your bag','De schatten in je tas'));
    bagList.setAttribute('aria-label',t('Packed items','Ingepakte artikelen'));
    receiptItems.setAttribute('aria-label',t('Receipt items','Artikelen op de bon'));
    empty.hidden=!!shown.length;bagList.hidden=!shown.length;
    emptyMessage.textContent=t('A little room for woodland treasures. Find something you love on the shelves.','Nog alle ruimte voor bosschatten. Zoek iets moois op de planken.');
    for(const [id,row] of bagRows)if(!state.bag.includes(id)){row.remove();bagRows.delete(id);}
    shown.forEach((item,index)=>{
      let row=bagRows.get(item.id);
      if(!row) {
        row=node('li','merch-inventory__item');row.dataset.bagItem=item.id;
        const photo=node('div','merch-inventory__photo'), image=node('img');image.src=base+'inventory/'+item.id+'-object.webp';image.alt='';image.width=420;image.height=420;image.decoding='async';image.draggable=false;
        const fallback=node('span','merch-inventory__art-fallback');
        image.addEventListener('error',()=>{row.dataset.art='unavailable';});
        photo.append(image,fallback);
        const tag=node('div','merch-inventory__tag'), copy=node('div','merch-inventory__item-copy'), name=node('h3'), amount=node('p');copy.append(name,amount);
        const remove=node('button','merch-simple merch-inventory__remove');remove.type='button';
        remove.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 4-5 5 5 5M3 9h10a6 6 0 0 1 0 12H9"/></svg>';
        remove.addEventListener('click',()=>{
          const at=[...bagList.children].indexOf(row);
          refreshState();commit(model.remove(state,item.id));
          const remaining=[...bagList.querySelectorAll('button')];
          (remaining[Math.min(at,remaining.length-1)]||continueButton).focus({preventScroll:true});
          notice(t('Back on the shelf.','Weer op de plank.'));
        });
        tag.append(copy,remove);row.append(photo,tag);bagRows.set(item.id,row);
      }
      row.querySelector('h3').textContent=bagName(item);
      row.querySelector('.merch-inventory__item-copy p').textContent=money(model.prices[item.id]);
      row.querySelector('.merch-inventory__art-fallback').textContent=bagName(item);
      const remove=row.querySelector('button');remove.setAttribute('aria-label',t('Put back ','Leg terug: ')+named(item));remove.title=t('Put back on the shelf','Terug op de plank');
      if(bagList.children[index]!==row)bagList.insertBefore(row,bagList.children[index]||null);
    });
    if(focusedItem&&!bagRows.has(focusedItem))(bagList.querySelector('button')||continueButton).focus({preventScroll:true});
    receiptItems.replaceChildren();
    for(const item of shown){const line=node('li');line.append(node('span','',bagName(item)),node('span','',money(model.prices[item.id])));receiptItems.append(line);}
    receiptItems.hidden=!shown.length;
    summary.hidden=false;summary.replaceChildren();
    for(const [label,amount] of [[t('Subtotal','Subtotaal'),bill.subtotal],...(bill.discount?[[t('Berry Run · 10%','Berry Run · 10%'),-bill.discount]]:[]),[t('Total','Totaal'),bill.total]])summary.append(node('dt','',label),node('dd','',money(amount)));
    couponStamp.hidden=!bill.eligible;
    couponNote.textContent=closed?t('The fox is asleep. Come back by day to check out.','De vos slaapt. Kom overdag terug om af te rekenen.'):
      bill.eligible?(shown.length?t('Berry Run reward: 10% off this order.','Berry Run-beloning: 10% korting op deze bestelling.'):t('Your 10% Berry Run reward is ready for a woodland treasure.','Je 10% Berry Run-beloning staat klaar voor een bosschat.')):
      state.couponUsed?t('Your Berry Run discount has been used.','Je Berry Run-korting is gebruikt.'):
      reward()?.rewardEarned&&!reward()?.rewardClaimed?t('Your arcade reward is waiting. Claim it on the games screen.','Je arcadebeloning wacht op je. Claim hem op het spelscherm.'):
      t('A full Berry Run earns 10% off one order.','Een complete Berry Run geeft 10% korting op één bestelling.');
    labelButton(checkout,t('Check out with the fox','Afrekenen bij de vos'));checkout.hidden=!shown.length;checkout.disabled=closed;
    continueButton.textContent=t('Keep exploring','Verder rondkijken');
    demo.textContent=t('Demo checkout · no payment is taken.','Demo-aankoop · er wordt niets afgeschreven.');
  }

  function source(item){return item.placeImage || (base+item.id+(matchMedia('(max-width:700px)').matches?'-mobile.webp':'-close.webp'));}
  function prepare(item){if(retired)return Promise.reject(new Error('Retired'));return loadImage(source(item));}
  async function open(item,trigger) {
    refreshState();
    if(retired||root.dataset.theme==='night'||body.dataset.view!=='wide'||!inStock(item.id))return;
    clearTimeout(hideTimer);current=item;opener=trigger;const token=++operation;
    triggers.get(item.id).forEach(button=>button.setAttribute('aria-busy','true'));
    shop.style.setProperty('--merch-shift-x',(50-item.focus[0]/1536*100)*1.8+'%');
    shop.style.setProperty('--merch-shift-y',(50-item.focus[1]/1024*100)*1.8+'%');
    body.dataset.view='merch-entering';wide.inert=true;header.inert=true;
    try {
      await Promise.all([prepare(item),new Promise(resolve=>setTimeout(resolve,reduced.matches?0:420))]);
      if(retired||token!==operation||root.dataset.theme==='night'||body.dataset.view!=='merch-entering')return;
      painting.dataset.product=item.id;mobile.srcset=source(item);painting.src=source(item);
      render();take.disabled=false;scene.hidden=false;scene.inert=false;scene.getBoundingClientRect();body.dataset.view='merch';
      triggers.get(item.id).forEach(button=>button.setAttribute('aria-expanded','true'));back.focus({preventScroll:true});
    } catch(_) {
      if(token!==operation)return;close(false,true);notice(t('This shelf could not load. Please try again.','Deze plank kon niet laden. Probeer het opnieuw.'));
    } finally {triggers.get(item.id).forEach(button=>button.removeAttribute('aria-busy'));}
  }
  function close(restore=true,immediate=false) {
    if(!current&&!['merch','merch-entering'].includes(body.dataset.view))return;
    ++operation;clearTimeout(hideTimer);clearTimeout(takingTimer);scene.inert=true;
    if(['merch','merch-entering'].includes(body.dataset.view))body.dataset.view='wide';
    wide.hidden=false;wide.inert=root.dataset.theme==='night';wide.style.opacity='';wide.style.pointerEvents='';header.inert=false;
    for(const buttons of triggers.values())for(const button of buttons){button.removeAttribute('aria-busy');button.setAttribute('aria-expanded','false');}
    if(immediate||reduced.matches)scene.hidden=true;else hideTimer=setTimeout(()=>{scene.hidden=true;},1200);
    if(restore&&root.dataset.theme!=='night') {
      const destination=opener&&!opener.hidden?opener:bagButton;
      destination.focus({preventScroll:true});
    }
    current=null;
  }
  function collect() {
    if(!current||take.disabled||body.dataset.view!=='merch')return;
    if(current.googleUrl){window.open(current.googleUrl,'_blank','noopener,noreferrer');return;}
  }
  function moveCursor() {
    if(!dialog.open)return;
    for(const cursor of document.querySelectorAll('.veluwe-cursor,.veluwe-cursor-burst'))if(cursor.parentNode!==dialog){cursorHomes.push({cursor,parent:cursor.parentNode,next:cursor.nextSibling});dialog.append(cursor);}
  }
  function openBag() {
    if(retired||dialog.open)return;
    refreshState();dialogOpener=document.activeElement;restoreOverflow=root.style.overflow;
    dialog.showModal();root.style.overflow='hidden';moveCursor();render();warmBag();closeBag.focus({preventScroll:true});
  }
  function dismissBag() {if(dialog.open)dialog.close();}
  function restoreDialog() {
    root.style.overflow=restoreOverflow;
    for(const {cursor,parent,next} of cursorHomes)if(parent?.isConnected){if(next?.parentNode===parent)parent.insertBefore(cursor,next);else parent.append(cursor);}cursorHomes=[];
    if(!retired&&dialogOpener?.isConnected&&!dialogOpener.inert)dialogOpener.focus({preventScroll:true});
  }
  on(dialog,'close',restoreDialog);
  on(dialog,'keydown',event=>{
    if(event.key!=='Tab')return;
    const controls=[...dialog.querySelectorAll('button:not(:disabled),a[href],input,select,textarea,[tabindex="0"]')].filter(el=>el.checkVisibility({visibilityProperty:true})&&!el.closest('[inert]'));
    const first=controls[0],last=controls.at(-1);
    if(!first){event.preventDefault();return;}
    if(event.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement))){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  });
  on(window,'veluwe:cursor-prepare',moveCursor);
  on(closeBag,'click',dismissBag);on(continueButton,'click',dismissBag);on(bagButton,'click',openBag);
  for(const event of ['pointerenter','focusin','pointerdown'])on(bagButton,event,()=>warmBag(),{passive:true});
  let backdropDown=false;
  on(dialog,'pointerdown',event=>{backdropDown=event.target===dialog&&outside(event);});
  function outside(event){const r=dialog.getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;}
  on(dialog,'click',event=>{if(event.target===dialog&&backdropDown&&outside(event))dismissBag();backdropDown=false;});
  on(checkout,'click',async()=>{
    if(!state.bag.length||root.dataset.theme==='night')return;
    dismissBag();close(false,true);status.textContent='';clearTimeout(noticeTimer);
    await window.veluweShop?.startCheckout();
  });
  on(back,'click',()=>close());on(take,'click',collect);
  on(document,'keydown',event=>{if(event.key==='Escape'&&['merch','merch-entering'].includes(body.dataset.view)&&!dialog.open&&!root.classList.contains('woodland-menu-open')){event.preventDefault();close();}});
  on(document,'veluwe:language-change',render);on(document,'veluwe:merch-coupon-claimed',()=>{render();notice(t('10% off is ready in your bag.','10% korting staat klaar in je tas.'));});
  on(window,'storage',event=>{if([storageKey,window.veluweBerrySave?.key].includes(event.key)){refreshState();document.dispatchEvent(new CustomEvent('veluwe:merch-change'));}});
  const themeObserver=new MutationObserver(()=>{if(root.dataset.theme==='night'){close(false,true);dismissBag();}render();});themeObserver.observe(root,{attributes:true,attributeFilter:['data-theme']});
  on(window,'veluwe:page-retired',()=>{retired=true;++operation;clearTimeout(hideTimer);clearTimeout(takingTimer);clearTimeout(noticeTimer);if(dialog.open){dismissBag();restoreDialog();}themeObserver.disconnect();lifetime.abort();images.clear();painting.removeAttribute('src');mobile.removeAttribute('srcset');scene.remove();dialog.remove();},{once:true});
  window.veluweMerch=Object.freeze({openBag,quote,format:money,
    purchase(expected){refreshState();const result=model.purchase(state,reward(),expected);if(!result)return null;commit(result.state);return result.receipt;},
    get state(){return model.clean(state);}
  });
  render();window.veluwePaintedButtons?.enhanceAll?.(scene);window.veluwePaintedButtons?.enhanceAll?.(dialog);
})();
