(() => {
 const key='veluwe-intro-fox-placement-v1', root=document.documentElement;
 // Approved placement copied from the user's first-frame editor.
 const defaults=Object.freeze({x:38.426836545261665,y:70.10041943772673,size:100});
 window.veluweIntroPlacementDefault=defaults;
 function apply(raw) {
  let value; try {value=JSON.parse(raw);} catch (_) {return;}
  if(!value || !['x','y','size'].every(k=>Number.isFinite(value[k]))) return;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  root.style.setProperty('--intro-fox-x',clamp(value.x,-50,150)+'%');
  root.style.setProperty('--intro-fox-y',clamp(value.y,-50,150)+'%');
  root.style.setProperty('--intro-fox-width',clamp(value.size,20,180)+'vw');
  root.dataset.introFoxPlacement='saved';
 }
 apply(JSON.stringify(defaults));
 try {apply(localStorage.getItem(key));}catch(_){}
 window.addEventListener('storage',e=>{if(e.key===key) apply(e.newValue);});
})();
