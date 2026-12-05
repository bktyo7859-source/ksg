/* Touch taps do not leave a focus panel; keyboard navigation keeps its ring. */
(() => {
 const root=document.documentElement;
 document.addEventListener('pointerdown',()=>{root.dataset.inputModality='pointer';},{capture:true,passive:true});
 document.addEventListener('touchstart',()=>{root.dataset.inputModality='pointer';},{capture:true,passive:true});
 document.addEventListener('keydown',event=>{if(!event.metaKey&&!event.ctrlKey&&!event.altKey)root.dataset.inputModality='keyboard';},{capture:true});
})();
