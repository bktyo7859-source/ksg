(() => {
  'use strict';
  let maskReady;
  function prepareMask() {
    if (!maskReady) {
      const mask = new Image();
      mask.src = '/verkennen/heidehuis/illustrations/landscape-botanical-mask-v2.webp';
      maskReady = mask.decode().then(() => true, () => false);
    }
    return maskReady;
  }
  window.veluweSyncStayArtwork?.();

  window.veluweCabinOpening = {
    create(source, className) {
      const element = document.createElement('div');
      element.className = className;
      element.setAttribute('aria-hidden', 'true');
      const masked = new Image();
      masked.src = source; masked.alt = ''; masked.className = 'stay-opening__masked';
      const plain = new Image();
      plain.src = source; plain.alt = ''; plain.className = 'stay-opening__plain';
      element.append(masked, plain);
      return {
        element,
        ready: Promise.all([plain.decode(), masked.decode(), prepareMask()]).then(([, , ready]) => {
          if (!ready) throw new Error('Cabin opening mask could not load.');
        }),
        async expand(frames, options) {
          // The phone hero is taller than the desktop panorama. Carry its exact
          // cover crop through the expansion instead of jumping at page handoff.
          if(matchMedia('(max-width:760px)').matches){
            const width=parseFloat(element.style.width)||document.documentElement.clientWidth;
            const height=Math.max(330,Math.min(520,width*.91));
            const position=source.includes('boshuis')?'35% center':source.includes('waterhuis')?'57% center':'44% center';
            for(const image of [plain,masked]){image.style.objectFit='cover';image.style.objectPosition=position;}
            frames=frames.map((frame,index)=>({...frame,height:index===frames.length-1?height+'px':element.style.height}));
          }
          // The organic edge appears before expansion finishes and stays identical
          // to the first destination frame. The two copies share one transform.
          await Promise.all([
            element.animate(frames, options).finished,
            plain.animate([
              {opacity: 1, offset: 0},
              {opacity: 1, offset: .42},
              {opacity: 0, offset: .84},
              {opacity: 0, offset: 1}
            ], {...options, easing: 'ease-in-out'}).finished
          ]);
        }
      };
    }
  };
})();
