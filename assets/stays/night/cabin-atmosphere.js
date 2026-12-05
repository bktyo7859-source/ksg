(() => {
 'use strict';
 const root=document.documentElement;
 if(!root.dataset.stayPage||document.querySelector('.cabin-night-fireflies'))return;
 const reduced=(window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
 const points=[[.06,.31],[.29,.29],[.59,.33],[.89,.35],[.17,.43],
  [.43,.47],[.74,.44],[.94,.54],[.08,.61],[.34,.63],[.65,.59],
  [.81,.69],[.14,.78],[.29,.86],[.48,.9],[.64,.84],[.81,.79],
  [.94,.88],[.07,.94],[.72,.95]];
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('class','cabin-night-fireflies');
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 svg.setAttribute('preserveAspectRatio','none');
 svg.innerHTML=`<defs>
  <radialGradient id="cabin-firefly-halo"><stop stop-color="#ffe695" stop-opacity=".65"/><stop offset=".25" stop-color="#ffdc73" stop-opacity=".28"/><stop offset="1" stop-color="#eeb945" stop-opacity="0"/></radialGradient>
  <radialGradient id="cabin-firefly-core"><stop stop-color="#fff7cf" stop-opacity=".95"/><stop offset=".25" stop-color="#ffe995" stop-opacity=".8"/><stop offset="1" stop-color="#f4bd40" stop-opacity="0"/></radialGradient>
 </defs>${points.map(()=>'<g class="cabin-night-firefly"><circle r="34" fill="url(#cabin-firefly-halo)"/><circle r="16" fill="url(#cabin-firefly-core)"/><ellipse rx="3" ry="4" fill="#fff4c4"/><ellipse cx="-.3" cy="-.4" rx="1.4" ry="2.2" fill="#fffbe5"/></g>').join('')}`;
 document.body.append(svg);
 const lights=[...svg.querySelectorAll('.cabin-night-firefly')];
 let width=0,height=0,frame=0,previous=0,elapsed=0,lastPaint=0;
 let retired=false,suspended=false;
 const active=()=>!retired&&!suspended&&!document.hidden&&root.dataset.theme==='night'&&!document.querySelector('dialog[open]');
 const wrap=(value,span)=>((value%span)+span)%span;
 function paint(time){
  const travel=height+140,scroll=window.scrollY*.38;
  lights.forEach((mark,index)=>{
   if(width<761&&index>=12)return;
   const phase=time*Math.PI*2/(8.7+index%7*.67)+index*1.31;
   const drift=(index%2?-1:1)*(29+index%4*9);
   let x=points[index][0]*width+(Math.sin(phase)+.2*Math.sin(phase*1.73+index))*drift;
   let y=wrap(points[index][1]*travel-scroll+(Math.sin(phase+.7)+.3*Math.sin(phase*.63+index))*(24+index%5*5),travel)-70;
   const flee=reduced.matches?[0,0]:(window.veluweInsectCursor?.offset(mark,x,y)||[0,0]);
   x+=flee[0];y+=flee[1];
   mark.setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${.58+index%5*.09})`);
   mark.style.opacity=String(.72+(.5+.5*Math.sin(time*1.1+index*1.31))*.28);
  });
 }
 function layout(){
  width=innerWidth;height=innerHeight;
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  lights.forEach((mark,index)=>{mark.style.display=width<761&&index>=12?'none':'';});
  if(active())paint(elapsed);
 }
 function tick(now){
  frame=0;if(!active()||reduced.matches)return;
  if(previous)elapsed+=Math.min(now-previous,80)/1000;
  previous=now;
  if(now-lastPaint>=32){paint(elapsed);lastPaint=now;}
  frame=requestAnimationFrame(tick);
 }
 function sync(){
  if(frame)cancelAnimationFrame(frame);
  frame=0;previous=0;
  svg.dataset.state=retired?'retired':active()?(reduced.matches?'still':'running'):root.dataset.theme==='night'?'paused':'day';
  if(!active())return;
  layout();
  if(!reduced.matches)frame=requestAnimationFrame(tick);
 }
 function scroll(){if(active()&&reduced.matches)paint(elapsed);}
 function hide(){suspended=true;sync();}
 function show(){suspended=false;sync();}
 function retire(){
  retired=true;sync();observer.disconnect();dialogObserver.disconnect();
  removeEventListener('resize',layout);removeEventListener('scroll',scroll);
  removeEventListener('pagehide',hide);removeEventListener('pageshow',show);
  document.removeEventListener('veluwe:menu-open',sync);document.removeEventListener('veluwe:menu-close',sync);
  document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);
 }
 // Observe future dialogs too: the fireplace/other enhancements can mount after this script.
 const dialogObserver=new MutationObserver(records=>{if(records.some(record=>record.target.matches('dialog')))sync();});
 dialogObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 // Track dialogs and the shared menu's open/close lifecycle.
 const observer=new MutationObserver(sync);
 observer.observe(root,{attributes:true,attributeFilter:['data-theme']});
 addEventListener('resize',layout,{passive:true});addEventListener('scroll',scroll,{passive:true});
 document.addEventListener('veluwe:menu-open',sync);document.addEventListener('veluwe:menu-close',sync);
 document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
 addEventListener('pagehide',hide);addEventListener('pageshow',show);
 addEventListener('veluwe:page-retired',retire,{once:true});
 layout();sync();
})();
