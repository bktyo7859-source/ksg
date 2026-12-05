(() => {
  'use strict';
  const section = document.querySelector('.stay-section');
  const bank = document.querySelector('.pond-story__bank, .stay-decoration--border');
  if (!section || !bank) return;
  // The cabin lights belong to the cabin section even when its bank moves below the pond.
  const housing = section.closest('.pond-story__housing') || section;
  const root = document.documentElement;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  // Scattered across the cabins and the planted edge, with independent clocks.
  const points = [[.06,.31],[.29,.29],[.59,.33],[.89,.35],[.17,.43],
    [.43,.47],[.74,.44],[.94,.54],[.08,.61],[.34,.63],[.65,.59],
    [.81,.69],[.14,.78],[.29,.86],[.48,.9],[.64,.84],[.81,.79],
    [.94,.88],[.07,.94],[.72,.95]];
  const addField=window.veluweFireflyField;
  if(!addField)return;
  addField(bank,housing,points);
  const canopy=section.querySelector('.section-divider');
  if (canopy) addField(canopy,section,[[.055,.25],[.17,.39],[.29,.33],[.4,.46],
    [.51,.53],[.62,.4],[.73,.34],[.85,.45],[.95,.24],[.22,.58],[.68,.62]],'transition',true);
  // Reuse the same twenty-light field, SVG marks, glow, clocks and cursor flight.
  // Only placement and artwork registration differ between homepage sections.
  if(document.querySelector('[data-home-pond]')) {
    const pond=document.querySelector('#pond'),scene=pond.querySelector('.pond__scene');
    const water=pond.closest('[data-home-pond]');
    const shop=document.querySelector('[data-shop-preview]');
    const exposedPond=()=>{
      if(water.dataset.focusAnimal)return false;
      const r=pond.getBoundingClientRect(),cover=section.getBoundingClientRect();
      const exit=pond.closest('.shop-reveal')?.querySelector('.pond-exit')?.getBoundingClientRect();
      return Math.min(innerHeight,r.bottom,exit?.top??Infinity)-Math.max(0,r.top,cover.bottom)>24;
    };
    if(scene)addField(pond.querySelector('.pond__foreground'),scene,points,'pond',false,{home:true,fit:true,visible:exposedPond});
    if(shop)addField(shop.querySelector('.shop-preview__picture--night img'),shop,
      [[.06,.16],[.2,.18],[.38,.2],[.58,.14],[.83,.17],
       [.08,.32],[.22,.38],[.41,.32],[.14,.5],[.33,.55],
       [.05,.64],[.23,.7],[.44,.64],[.08,.82],[.31,.85],
       [.51,.88],[.65,.86],[.78,.91],[.9,.83],[.95,.61]],'shop-preview',false,
      {home:true,fit:true,avoid:'.shop-preview__content',visible:()=>{
        const r=shop.getBoundingClientRect(),cover=shop.closest('.shop-reveal').querySelector('.pond-story').getBoundingClientRect();
        return Math.min(innerHeight,r.bottom)-Math.max(0,r.top,cover.bottom)>24;
      }});

  }
})();
