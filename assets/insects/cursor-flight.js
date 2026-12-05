(() => {
  'use strict';
  if (window.veluweInsectCursor) return;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const pointer = {x:0,y:0,active:false};
  const flights = new WeakMap();
  let sequence = 0;
  addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    pointer.x=event.clientX;pointer.y=event.clientY;pointer.active=true;
  }, {passive:true});
  addEventListener('pointerout', event => {if (!event.relatedTarget) pointer.active=false;}, {passive:true});
  addEventListener('blur', () => {pointer.active=false;});

  // Screen-space forces give the same playful escape at every artwork scale.
  // The spring returns each insect to its own roaming patch after the scare.
  window.veluweInsectCursor = Object.freeze({
    offset(mark,x,y,scaleX=1,scaleY=scaleX) {
      if (reduced.matches) return [0,0];
      const now=performance.now();
      let flight=flights.get(mark);
      if (!flight) {
        flight={x:0,y:0,vx:0,vy:0,previous:now,near:false,angle:sequence++*2.39996};
        flights.set(mark,flight);
      }
      const dt=Math.min(.05,Math.max(0,(now-flight.previous)/1000));
      flight.previous=now;
      let dx=x+flight.x-pointer.x,dy=y+flight.y-pointer.y;
      const distance=Math.hypot(dx,dy);
      const near=pointer.active && distance<125;
      if (near) {
        if (distance<1) {dx=Math.cos(flight.angle);dy=Math.sin(flight.angle);}
        const length=Math.max(1,Math.hypot(dx,dy)),nx=dx/length,ny=dy/length;
        const strength=Math.pow(1-distance/125,1.5);
        const turn=Math.sin(flight.angle)>.0?.3:-.3;
        if (!flight.near) {
          flight.vx+=(nx-ny*turn)*100*strength;
          flight.vy+=(ny+nx*turn)*100*strength;
        }
        flight.vx+=(nx-ny*turn)*2600*strength*dt;
        flight.vy+=(ny+nx*turn)*2600*strength*dt;
      }
      flight.near=near;
      const drag=Math.exp(-3.4*dt);
      flight.vx=(flight.vx-flight.x*3.8*dt)*drag;
      flight.vy=(flight.vy-flight.y*3.8*dt)*drag;
      flight.x+=flight.vx*dt;flight.y+=flight.vy*dt;
      const reach=Math.hypot(flight.x,flight.y);
      if (reach>185) {flight.x*=185/reach;flight.y*=185/reach;}
      const state=near?'fleeing':reach>2?'returning':'roaming';
      if (mark.dataset.cursorFlight !== state) mark.dataset.cursorFlight=state;
      return [flight.x/Math.max(.01,scaleX),flight.y/Math.max(.01,scaleY)];
    }
  });
})();
