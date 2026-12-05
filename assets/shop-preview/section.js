(() => {
 'use strict';
 const section=document.querySelector('[data-shop-preview]');
 if(!section)return;
 const root=document.documentElement,reveal=section.closest('.shop-reveal');
 const exit=reveal.querySelector('.pond-exit'),bank=exit.querySelector('.pond-story__bank');
 const bankFrame=document.createElement('div');bankFrame.className='pond-bank';
 bankFrame.setAttribute('aria-hidden','true');bankFrame.append(bank);section.prepend(bankFrame);
 const cta=section.querySelector('.shop-preview__cta');
 function language(){
  const nl=root.lang==='nl';
  section.querySelectorAll('[data-shop-en]').forEach(el=>el.textContent=nl?el.dataset.shopNl:el.dataset.shopEn);
  cta.dataset.foxLabel=nl?'Stap binnen in de winkel':'Step inside the shop';
  cta.setAttribute('aria-label',nl?'Stap binnen in het Veluwe winkeltje':'Step inside the Veluwe woodland shop');
  section.querySelector('.shop-preview__picture--day img').alt=nl?'De vos achter de houten toonbank van het Veluwe winkeltje.':'The fox behind the wooden counter in the Veluwe woodland shop.';
  const night=section.querySelector('.shop-preview__picture--night');
  const version=nl?'nl':'en';
  const mobile=`/assets/shop-night/closed-mobile-${version}-v1.webp`,desktop=`/assets/shop-night/closed-desktop-${version}-v1.webp`;
  if(night.querySelector('source').getAttribute('srcset')!==mobile)night.querySelector('source').srcset=mobile;
  if(night.querySelector('img').getAttribute('src')!==desktop)night.querySelector('img').src=desktop;
  night.querySelector('img').alt=nl?'De blauwe winkeldeuren zijn gesloten voor de nacht, met warm licht achter de ramen.':'The blue shop doors are closed for the night, with warm light behind the windows.';
 }
 let near=false;
 function loadVisibleArtwork(){
  if(!near)return;
  const theme=root.dataset.theme==='night'?'night':'day';
  section.querySelectorAll('.shop-preview__picture').forEach(picture=>{
   const image=picture.querySelector('img');
   const active=picture.classList.contains(`shop-preview__picture--${theme}`);
   image.loading=active?'eager':'lazy';
   if(active)image.decode().catch(()=>{});
  });
 }
 const preload=new IntersectionObserver(entries=>{
  near=entries.some(e=>e.isIntersecting);loadVisibleArtwork();
 },{rootMargin:'800px'});preload.observe(section);
 const artworkObserver=new MutationObserver(loadVisibleArtwork);
 artworkObserver.observe(root,{attributes:true,attributeFilter:['data-theme']});
 document.addEventListener('veluwe:language-change',language);language();
 addEventListener('veluwe:page-retired',()=>{preload.disconnect();artworkObserver.disconnect();document.removeEventListener('veluwe:language-change',language);},{once:true});
})();
