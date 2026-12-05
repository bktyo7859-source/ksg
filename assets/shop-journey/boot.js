(() => {
  'use strict';
  const root=document.documentElement,path=location.pathname+location.search;
  try {
    const door=JSON.parse(sessionStorage.getItem('veluwe-door-arrival'));
    const leaf=JSON.parse(sessionStorage.getItem('veluwe-leaf-arrival'));
    if (door?.path===path && Date.now()-door.at<15000) root.classList.add('door-arrival');
    if (leaf?.path===path && Date.now()-leaf.at<15000) root.classList.add('leaf-arrival');
    const record=[door,leaf].find(item=>item?.path===path&&Date.now()-item.at<15000);
    if (record && ['day','night'].includes(record.theme)) {
      window.veluweIncomingTheme=record.theme;root.dataset.theme=record.theme;
    }
  } catch (_) {}
  setTimeout(()=>root.classList.remove('door-arrival','leaf-arrival'),9000);
})();
