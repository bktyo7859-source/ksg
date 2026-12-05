/* Retain the native scroll parents of the canopy and flower bank on phones.
   The portrait painting and animal placements remain owned by the pond.
   On phones the canopy becomes its own sticky layer of the pond story so the
   leaves stop at the top of the screen; on larger screens it returns to the
   cabins. */
(() => {
 'use strict';
 const pond=document.querySelector('#pond');if(!pond)return;
 const phone=matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
 const canopy=document.querySelector('.pond-story--canopy .pond-canopy');
 const housing=canopy?.parentElement,story=housing?.parentElement;
 function placeCanopy(){
  if(!canopy||!housing||!story)return;
  if(phone.matches){if(canopy.parentElement!==story)housing.after(canopy);}
  else if(canopy.parentElement!==housing)housing.append(canopy);
 }
 function sync(){placeCanopy();pond.dataset.mobileLife=String(phone.matches);dispatchEvent(new Event('resize'));}
 phone.addEventListener('change',sync);sync();
 addEventListener('veluwe:page-retired',()=>phone.removeEventListener('change',sync),{once:true});
})();
