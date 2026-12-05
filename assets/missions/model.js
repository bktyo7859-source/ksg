/* Mission rules are independent from painting, audio and page loading. */
(() => {
  'use strict';
  const ids=['fire','berry','oak','explore'];
  const pages=['/','/verkennen/boshuis/','/verkennen/heidehuis/','/verkennen/waterhuis/','/water/','/shop/'];
  const cabins=pages.slice(1,4);
  const exploration=['home-day','home-night','cabin-day','cabin-night'];
  const path=value=>String(value||'').split(/[?#]/)[0].replace(/index\.html$/,'').replace(/\/?$/,'/');
  function clean(value){
    const done={};for(const id of ids)if(Number.isFinite(value?.done?.[id])&&value.done[id]>0)done[id]=value.done[id];
    const visited=pages.filter(p=>Array.isArray(value?.visited)&&value.visited.includes(p));
    // Older earned stamps remain earned; bare legacy visits cannot reveal their theme.
    const explored=done.explore&&value?.version!==2?[...exploration]:exploration.filter(id=>Array.isArray(value?.explored)&&value.explored.includes(id));
    return {version:2,done,visited,explored,pending:ids.filter(id=>done[id]&&Array.isArray(value?.pending)&&value.pending.includes(id)),claimedAt:ids.every(id=>done[id])&&Number.isFinite(value?.claimedAt)?Math.max(0,value.claimedAt):0};
  }
  const ready=s=>ids.every(id=>Boolean(s.done[id]));
  function step(input,event,now=Date.now()){
    const state=clean(input);let id=null;
    if(event.type==='visit'){
      const page=path(event.path);if(pages.includes(page)&&!state.visited.includes(page))state.visited.push(page);
      const kind=page==='/'?'home':cabins.includes(page)?'cabin':null;
      if(kind&&event.visible===true&&['day','night'].includes(event.theme)){
        const view=kind+'-'+event.theme;
        if(!state.explored.includes(view))state.explored.push(view);
        if(exploration.every(view=>state.explored.includes(view)))id='explore';
      }
    }
    if(event.type==='fire'&&['boshuis','heidehuis','waterhuis'].includes(event.cabin)&&event.lit===true)id='fire';
    if(event.type==='berry'&&event.won===true&&event.sandbox!==true)id='berry';
    if(event.type==='oak'&&event.shaken===true)id='oak';
    if(id&&!state.done[id]){state.done[id]=Math.max(1,now);state.pending.push(id);}
    if(event.type==='collect')state.pending=state.pending.filter(id=>!event.ids?.includes(id));
    if(event.type==='claim'&&event.atFox===true&&ready(state)&&!state.claimedAt)state.claimedAt=Math.max(1,now);
    return state;
  }
  const api=Object.freeze({ids,pages,cabins,exploration,path,clean,step,ready});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.VeluweMissionModel=api;
})();
