/* A phone speech card and a short curved tail follow the current fox pose. */
(() => {
 'use strict';
 const bubble=document.querySelector('.speech-bubble'),shop=document.querySelector('.shop');
 if(!bubble||!shop)return;
 const phone=matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.classList.add('phone-speech-tail');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('fill','#f3e6c8');svg.append(path);
 bubble.before(svg);let frame=0;
 function draw(){
  frame=0;if(!phone.matches||document.body.dataset.view!=='close')return;
  const pose=document.querySelector('.merchant-pose.is-active');if(!pose)return;
  const host=shop.getBoundingClientRect(),paper=bubble.getBoundingClientRect(),fox=pose.getBoundingClientRect();
  const mx=fox.left+fox.width*.58-host.left,my=fox.top+fox.height*.38-host.top;
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const startX=paper.left+paper.width*.78-host.left,startY=paper.bottom-host.top-3;
  const targetX=clamp(mx,24,host.width-24),targetY=clamp(my-20,startY+12,host.height-80);
  const length=Math.max(1,Math.hypot(targetX-startX,targetY-startY));
  const endX=startX+(targetX-startX)*Math.min(1,42/length),endY=startY+(targetY-startY)*Math.min(1,42/length);
  svg.setAttribute('viewBox',`0 0 ${host.width} ${host.height}`);
  if(phone.matches&&host.width>host.height){
   const x=paper.left-host.left+3,y=paper.top+paper.height*.65-host.top;
   path.setAttribute('d',`M${x} ${y-8} Q${x-25} ${y+10} ${mx+20} ${my-16} Q${x-8} ${y+24} ${x} ${y+8}Z`);
  }else path.setAttribute('d',`M${startX-9} ${startY} Q${startX-8} ${startY+20} ${endX} ${endY} Q${startX+4} ${startY+20} ${startX+9} ${startY}Z`);
 }
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};
 const observer=new MutationObserver(schedule);observer.observe(document.body,{attributes:true,attributeFilter:['data-view','data-mood']});
 const poseObserver=new MutationObserver(schedule);poseObserver.observe(document.querySelector('.merchant'),{subtree:true,attributes:true,attributeFilter:['class']});
 const resize=new ResizeObserver(schedule);resize.observe(bubble);resize.observe(shop);
 addEventListener('resize',schedule);phone.addEventListener('change',schedule);schedule();
 addEventListener('veluwe:page-retired',()=>{cancelAnimationFrame(frame);observer.disconnect();poseObserver.disconnect();resize.disconnect();removeEventListener('resize',schedule);phone.removeEventListener('change',schedule);},{once:true});
})();
