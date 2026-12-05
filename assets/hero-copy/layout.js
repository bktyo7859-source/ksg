(() => {
  'use strict';
  const root=document.documentElement;
  const plane=document.querySelector('.hero__copy-window');
  const controlsPlane=document.querySelector('.hero__controls-window');
  const scene=document.querySelector('.hero__scene');
  const panel=document.querySelector('.hero-layout-panel');
  const toggle=document.querySelector('.hero-layout-toggle');
  if(!plane||!panel||!toggle)return;
  const key='veluwe-hero-copy-layout-v2';
  const defaults={
    desktop:{headline:{x:50,y:42,size:10.4},button:{x:50,y:63,size:20.5}},
    mobile:{headline:{x:50,y:36,size:19.5},button:{x:50,y:47.5,size:58}}
  };
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(key))||{};}catch(_){}
  const profiles=structuredClone(defaults);
  for(const profile of ['desktop','mobile'])for(const item of ['headline','button'])for(const field of ['x','y','size']){
    const value=saved[profile]?.[item]?.[field];
    if(Number.isFinite(value)&&value>=0&&value<=100)profiles[profile][item][field]=value;
  }
  const mobile=matchMedia('(max-width: 700px)');
  const profile=()=>mobile.matches?'mobile':'desktop';
  let selected='headline',editing=false,drag=null;
  const item=()=>profiles[profile()][selected];
  const elements=[...scene.querySelectorAll('[data-layout-item]')];
  const fields=[...panel.querySelectorAll('[data-layout-field]')];
  function apply(){
    for(const type of ['headline','button'])for(const field of ['x','y','size']){
      const value=profiles[profile()][type][field];
      plane.style.setProperty(`--${type}-${field}`,String(value)+(field==='size'?'':'%'));
      controlsPlane.style.setProperty(`--${type}-${field}`,String(value)+(field==='size'?'':'%'));
    }
  }
  function persist(){
    try{localStorage.setItem(key,JSON.stringify(profiles));}catch(_){}
    panel.querySelector('[data-layout-status]').textContent=`Bewaard in deze browser · ${mobile.matches?'mobiele':'desktop'} plaatsing.`;
  }
  function sync(){
    panel.querySelectorAll('[data-layout-select]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.layoutSelect===selected)));
    elements.forEach(el=>el.classList.toggle('is-layout-selected',editing&&el.dataset.layoutItem===selected));
    fields.forEach(input=>{
      const field=input.dataset.layoutField;
      if(field==='size'){input.min=selected==='headline'?5:12;input.max=selected==='headline'?28:90;}
      input.value=item()[field];
      panel.querySelector(`[data-layout-output="${field}"]`).textContent=Number(item()[field]).toFixed(1)+(field==='size'?' vw':'%');
    });
    panel.querySelector('[data-layout-size-label]').textContent=selected==='headline'?'Lettergrootte':'Knopbreedte';
  }
  function setEditing(value){
    editing=value;panel.hidden=!editing;
    toggle.setAttribute('aria-expanded',String(editing));
    root.classList.toggle('is-hero-layout-editing',editing);
    sync();
  }
  toggle.addEventListener('click',()=>setEditing(!editing));
  panel.querySelector('[data-layout-close]').addEventListener('click',()=>setEditing(false));
  panel.querySelectorAll('[data-layout-select]').forEach(button=>button.addEventListener('click',()=>{selected=button.dataset.layoutSelect;sync();}));
  fields.forEach(input=>input.addEventListener('input',()=>{item()[input.dataset.layoutField]=Number(input.value);apply();persist();sync();}));
  panel.querySelector('[data-layout-reset]').addEventListener('click',()=>{profiles[profile()][selected]={...defaults[profile()][selected]};apply();persist();sync();});
  panel.querySelector('[data-layout-export]').addEventListener('click',()=>{
    const blob=new Blob([JSON.stringify({version:1,...profiles},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='veluwe-hero-placement.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  elements.forEach(el=>el.addEventListener('pointerdown',event=>{
    if(!editing||event.button!==0)return;
    event.preventDefault();selected=el.dataset.layoutItem;sync();
    drag={pointer:event.pointerId,x:event.clientX,y:event.clientY,start:{...item()},el};
    el.setPointerCapture(event.pointerId);root.classList.add('is-hero-layout-dragging');
  }));
  scene.addEventListener('pointermove',event=>{
    if(!drag||drag.pointer!==event.pointerId)return;
    const rect=plane.getBoundingClientRect();
    item().x=Math.max(0,Math.min(100,drag.start.x+(event.clientX-drag.x)/rect.width*100));
    item().y=Math.max(0,Math.min(100,drag.start.y+(event.clientY-drag.y)/rect.height*100));
    apply();sync();
  });
  const finish=()=>{if(!drag)return;drag=null;root.classList.remove('is-hero-layout-dragging');persist();};
  scene.addEventListener('pointerup',finish);scene.addEventListener('pointercancel',finish);scene.addEventListener('lostpointercapture',finish);
  scene.addEventListener('click',event=>{if(editing){event.preventDefault();event.stopPropagation();}},true);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&editing){finish();setEditing(false);toggle.focus();}});
  mobile.addEventListener('change',()=>{apply();sync();});
  apply();sync();
  const editingAllowed=new URLSearchParams(location.search).get('edit')==='layout';
  toggle.hidden=!editingAllowed;
  if(editingAllowed)setEditing(true);
})();
