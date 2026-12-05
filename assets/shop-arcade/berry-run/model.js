(() => {
  'use strict';
  const platforms = [[0,220,150],[195,196,90],[244,130,70],[368,174,82],[414,108,70],[552,156,94],[696,202,140]].map(([x,y,w],index) => ({x,y,w,thin:index===2||index===4}));
  const worldWidth=858, finishX=805, maxX=822;
  const berries = platforms.slice(1).map((p,id) => ({id,x:p.x+p.w*.58,y:p.y-11,platform:id+1}));
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const finite = (v,fallback) => Number.isFinite(v) ? v : fallback;
  function create(saved) {
    // Carry completed rewards and earned berries over from the longer prototype.
    if(saved?.version===1) {
      const index=clamp(Math.floor(finite(saved.x,0)/2130*platforms.length),0,platforms.length-1), p=platforms[index];
      saved={...saved,version:2,x:p.x+28,y:p.y-19,vy:0,checkpoint:clamp(Math.floor(finite(saved.checkpoint,0)/2),0,6),
        collected:Array.isArray(saved.collected)?saved.collected.filter(id=>Number.isInteger(id)&&id>=0&&id<12).map(id=>Math.floor(id/2)):[]};
    }
    if(saved?.version===2) {
      const count=Array.isArray(saved.collected)?new Set(saved.collected.filter(id=>Number.isInteger(id)&&id>=0&&id<6)).size:0;
      const p=platforms[Math.min(count,6)];
      saved={...saved,version:3,x:p.x+20,y:p.y-19,vy:0,checkpoint:0};
    }
    const valid = saved?.version === 3;
    const collected = valid && Array.isArray(saved.collected) ? [...new Set(saved.collected.filter(id => Number.isInteger(id) && id >= 0 && id < berries.length))] : [];
    const p = platforms[0];
    return {version:3,mode:valid && ['playing','complete'].includes(saved.mode) ? saved.mode : 'title',
      x:valid ? clamp(finite(saved.x,p.x+40),0,maxX) : 40,
      y:valid ? clamp(finite(saved.y,p.y-19),-40,285) : p.y-19,
      vx:0,vy:valid ? clamp(finite(saved.vy,0),-260,330) : 0,
      checkpoint:0,collected,elapsed:valid ? clamp(finite(saved.elapsed,0),0,1e7) : 0,
      rewardEarned:valid && saved.rewardEarned === true,rewardClaimed:valid && saved.rewardClaimed === true,grounded:false,coyote:0,jumpBuffer:0,facing:1,falls:valid ? clamp(finite(saved.falls,0),0,1e6) : 0};
  }
  function step(state,dt,input = {}) {
    if (state.mode !== 'playing') return [];
    dt=clamp(dt,0,1/30); state.elapsed+=dt;
    const events=[], oldBottom=state.y+19;
    state.jumpBuffer=input.jump ? .13 : Math.max(0,state.jumpBuffer-dt);
    state.coyote=state.grounded ? .1 : Math.max(0,state.coyote-dt);
    const target=clamp(finite(input.x,0),-1,1)*105;
    state.vx += clamp(target-state.vx,-690*dt,690*dt);
    if (input.x) state.facing=Math.sign(input.x);
    if (state.jumpBuffer>0 && state.coyote>0) {
      state.vy=-250; state.grounded=false; state.coyote=0; state.jumpBuffer=0; events.push({type:'jump'});
    }
    state.vy=Math.min(330,state.vy+(state.vy<0 && input.jumpHeld===false ? 690 : 420)*dt);
    state.x=clamp(state.x+state.vx*dt,0,maxX); state.y+=state.vy*dt; state.grounded=false;
    if (state.vy>=0) for (const p of platforms) {
      if (state.x+14>p.x && state.x<p.x+p.w && oldBottom<=p.y+1 && state.y+19>=p.y) {
        state.y=p.y-19; state.vy=0; state.grounded=true; break;
      }
    }
    for (const berry of berries) {
      if (!state.collected.includes(berry.id) && Math.abs(state.x+7-berry.x)<18 && Math.abs(state.y+10-berry.y)<22) {
        state.collected.push(berry.id); events.push({type:'berry',id:berry.id});
      }
    }
    if (state.y>290) {
      state.x=40; state.y=platforms[0].y-19;
      state.vx=0; state.vy=0; state.grounded=true; state.coyote=0;state.jumpBuffer=0;
      state.falls++; events.push({type:'fall'});
    }
    if (state.x>finishX && state.collected.length===berries.length) {
      state.mode='complete'; state.rewardEarned=true; events.push({type:'complete'});
    }
    return events;
  }
  function snapshot(state) {
    return Object.fromEntries(['version','mode','x','y','vy','checkpoint','collected','elapsed','rewardEarned','rewardClaimed','falls'].map(k=>[k,k==='collected'?[...state[k]]:state[k]]));
  }
  window.VeluweBerryModel={platforms,berries,worldWidth,finishX,create,step,snapshot};
})();
