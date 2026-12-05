(() => {
  'use strict';
  const water = document.querySelector('[data-home-pond]');
  if (!water) return;
  const pond = water.querySelector('#pond');
  const canvas = pond.querySelector('canvas');
  const painting = pond.querySelector('img');
  const root = document.documentElement;
  const phoneScreen=matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
  const blocked=()=>document.documentElement.classList.contains('is-intro-loading')||(phoneScreen.matches&&root.classList.contains('woodland-menu-open'));
  const sceneImages = {day:new Image(),night:new Image()};
  const portraitScreen=matchMedia('(max-width:760px) and (orientation:portrait), (max-width:1000px) and (pointer:coarse) and (orientation:portrait)');
  let portrait=portraitScreen.matches;
  const landscapeSources={day:painting.dataset.daySrc || painting.getAttribute('src'),night:painting.dataset.nightSrc};
  const portraitSources={day:'/water/mobile/pond-day-v1.webp',night:'/water/mobile/pond-night-v1.webp'};
  const sceneSources={...(portrait?portraitSources:landscapeSources)};
  const artWidth=()=>portrait?1024:1586, artHeight=()=>portrait?1536:992;
  function reportArtProfile(){
    pond.dataset.artProfile=portrait?'portrait':'landscape';
    pond.dataset.artWidth=String(artWidth());pond.dataset.artHeight=String(artHeight());
  }
  reportArtProfile();
  if(portrait)painting.src=sceneSources[root.dataset.theme==='night'?'night':'day'];
  const sceneLoads = new Map();
  let scenePrepared=false,sceneTheme='day',sceneRevision=0;
  const isNight=()=>root.dataset.theme==='night';
  pond.dataset.artTheme='day';
  function loadPainting(theme) {
    if (!sceneSources[theme]) return Promise.reject(new Error('Pond artwork is unavailable.'));
    if (!sceneLoads.has(theme)) {
      const image=sceneImages[theme];image.src=sceneSources[theme];
      sceneLoads.set(theme,image.decode().then(()=>image).catch(error=>{sceneLoads.delete(theme);throw error;}));
    }
    return sceneLoads.get(theme);
  }
  async function syncSceneArtwork() {
    if (!scenePrepared || retired) return;
    const theme=isNight()?'night':'day',revision=++sceneRevision;
    pond.dataset.lighting='loading';
    try {
      const [image,dayImage]=await Promise.all([loadPainting(theme),loadPainting('day')]);
      if (retired || revision!==sceneRevision || theme!==(isNight()?'night':'day')) return;
      painting.src=image.src;
      await painting.decode();
      if (retired || revision!==sceneRevision || theme!==(isNight()?'night':'day')) return;
      if (gl && imageTexture) {
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,imageTexture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        if(surfaceTexture){
          gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,surfaceTexture);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,dayImage);
        }
      }
      sceneTheme=theme;pond.dataset.artTheme=theme;pond.dataset.lighting='ready';
      surfacePixels=canopyPixels=foregroundPixels=null;
      resize();water.dispatchEvent(new Event('veluwe:pond-art-change'));
      draw();
    } catch(error) {
      if (retired || revision!==sceneRevision) return;
      pond.dataset.lighting='fallback';
      console.warn('Keeping the available pond painting:',error.message);
    }
  }
  const shakeButton = pond.querySelector('#shake-tree');
  const treeLayer = pond.querySelector('.pond__tree');
  const foregroundLayer = pond.querySelector('.pond__foreground');
  const frogVideo = pond.querySelector('.pond__frog');
  const dragonflyVideo = pond.querySelector('.pond__dragonfly-video');
  const restingDragonfly = document.createElement('img');
  restingDragonfly.className='pond__dragonfly-rest';
  restingDragonfly.alt='';
  restingDragonfly.setAttribute('aria-hidden','true');restingDragonfly.draggable=false;
  restingDragonfly.loading='lazy';restingDragonfly.decoding='async';
  dragonflyVideo.after(restingDragonfly);
  function syncNightProfile() {
    const night=isNight(),changed=pond.dataset.nightWildlife!==String(night);
    pond.dataset.nightWildlife=String(night);
    frogVideo.defaultPlaybackRate=frogVideo.playbackRate=night?.65:1;
    tadpoleVideo.defaultPlaybackRate=tadpoleVideo.playbackRate=night?.5:1;
    frogVideo.dataset.behaviour=night?'awake-and-breathing':'day-idle';
    dragonflyVideo.dataset.behaviour=night?'resting':'day-flight';
    tadpoleVideo.dataset.behaviour=night?'slow-swimming':'day-swimming';
    if (night) dragonflyVideo.pause();
    if (changed) window.dispatchEvent(new Event('veluwe:pond-night-change'));
  }
  const landscapePlacements={frog:{x:180,y:650,width:172,height:172},
    dragonfly:{x:1286.0890768831218,y:208.8274734971517,width:200.64,height:200.64,rotation:-10},
    tadpoles:{x:849,y:657,width:190,height:190}};
  const portraitPlacements={frog:{x:145,y:520,width:240,height:240},
    dragonfly:{x:650,y:345,width:220,height:220,rotation:-10},
    tadpoles:{x:430,y:900,width:220,height:220}};
  const placements=()=>portrait?portraitPlacements:landscapePlacements;
  const frogPlacement={...placements().frog};
  const dragonflyPlacement={...placements().dragonfly};
  // The entrance shares the idle frog's art coordinates and only plays once.
  const frogEntrance = document.createElement('video');
  frogEntrance.className = 'pond__frog pond__frog-entry';
  frogEntrance.muted = true; frogEntrance.playsInline = true;
  frogEntrance.preload = 'none'; frogEntrance.width = frogEntrance.height = 480;
  frogEntrance.setAttribute('aria-hidden', 'true'); frogEntrance.tabIndex = -1;
  frogVideo?.after(frogEntrance);
  pond.dataset.frogEntrance = frogVideo ? 'pending' : 'complete';
  let frogEntranceLoading = false, frogEntrancePlayPending = false;
  let frogEntranceTimeout = 0;
  const tadpoleVideo = pond.querySelector('.pond__tadpoles');
  const tadpolePlacement={...placements().tadpoles};
  const tadpolePoster = new Image();
  const animalVideos = [
    {video: frogVideo, placement: frogPlacement, name: 'frog-loop-v1'},
    {video: frogEntrance, placement: frogPlacement, name: 'frog-entry-v1'},
    {video: dragonflyVideo, placement: dragonflyPlacement, name: 'dragonfly-loop-v1'},
    {video: tadpoleVideo, placement: tadpolePlacement, name: 'tadpoles-loop-v1'}
  ];
  const animalAlpha=new Map();
  const syncAnimalPoster=video=>animalAlpha.get(video)?.syncStyle();
  const dragonflyImage = new Image();
  function prepareAnimals() {
    for (const {video, name} of animalVideos) {
      if (video.dataset.poster) video.poster = video.dataset.poster;
      animalAlpha.set(video,new window.VeluweAlphaVideo(video,{source:`/water/${name}-packed.mp4`,width:480,height:480,overlay:true}));
      if (video !== frogEntrance && !reducedMotion.matches) {
        video.preload='auto';
        if (video.readyState<2) video.load();
      }
    }
    restingDragonfly.src = dragonflyVideo.poster;
    dragonflyImage.src = dragonflyVideo.poster;
    tadpolePoster.src = tadpoleVideo.poster;
  }
  let treeShakeAnimation = null;
  const burstTimers = new Set();
  // 40% of the previous full-burst wait (fall, float and sink).
  const treeShakeCooldown = 5316;
  let shakeCooldownTimer = 0;
  const animals = [...water.querySelectorAll('[data-animal]')];
  const card = water.querySelector('#animal-card');
  const closeCardButton = card.querySelector('.water-card__close');
  let cardOpener = null;
  let facts = {
    frog: ['MOOR FROG', 'This little frog saves its brightest outfit for spring. During the breeding season, males can turn a striking blue, sometimes for just a few days. For the rest of the year, a pale stripe along the back is often a useful clue to its identity. Moor frogs favour damp heathland and the sheltered plants around shallow pools. Take a quiet moment by the bank and see who is hiding among the stems.', 'https://www.ravon.nl/publicaties/atlastekst-heikikker/'],
    dragonfly: ['DRAGONFLY', 'Four wings and very little trouble with parking. A dragonfly can fly forwards, backwards, upwards and sideways, changing direction with remarkable ease. Look closely and you can see a fine network of veins supporting those delicate wings. Around the pond, a quick dart or a sudden turn can make this little acrobat surprisingly easy to lose sight of. Pick a spot by the water and see if you can follow its next move.', 'https://natuurwijzer.naturalis.nl/leerobjecten/vliegende-insecten'],
    tadpoles: ['TADPOLES', 'Those tiny tails belong to frogs in the making. Tadpoles hatch from frogspawn and begin life breathing through gills, rather like fish. Then the makeover begins: back legs appear, front legs follow, and the tail gradually disappears as lungs develop. Eventually, the little swimmers are ready for their first hops onto land. Watch closely and see whether you can spot a tail, a pair of legs, or someone halfway between swimming and hopping.', 'https://www.natuurmonumenten.nl/kinderen/speeltips/van-kikkerdril-tot-kikker'],
  };
  const englishFacts = facts;
  const dutchFacts = {
    frog: ['HEIKIKKER', 'Deze kleine kikker bewaart zijn opvallendste outfit voor het voorjaar. In de paartijd kunnen mannetjes felblauw kleuren, soms maar een paar dagen lang. De rest van het jaar verraadt vaak een lichte streep op de rug wie je voor je hebt. Heikikkers houden van vochtige heide en beschutte planten rond ondiep water. Blijf even rustig aan de oever staan: tussen al die stengels zit misschien meer leven dan je denkt.', englishFacts.frog[2]],
    dragonfly: ['LIBEL', 'Vier vleugels en geen moeite met inparkeren. Een libel kan vooruit, achteruit, omhoog en opzij vliegen en wisselt met gemak van richting. Kijk eens goed naar het fijne netwerk van adertjes dat de tere vleugels stevigheid geeft. Boven de vijver is deze kleine luchtacrobaat soms ineens weer uit beeld: een snelle bocht en weg is hij. Kies een plekje aan het water en probeer zijn volgende beweging te volgen.', englishFacts.dragonfly[2]],
    tadpoles: ['KIKKERVISJES', 'Die kleine staartjes horen bij kikkers in wording. Kikkervisjes komen uit kikkerdril en ademen eerst met kieuwen, net als vissen. Daarna begint de grote verbouwing: eerst verschijnen achterpootjes, dan voorpootjes. De staart verdwijnt langzaam en er ontwikkelen zich longen. Uiteindelijk zijn de kleine zwemmers klaar voor hun eerste sprongetjes aan land. Kijk goed: zie je alleen een staart, al een paar pootjes, of iemand die nog midden in de verandering zit?', englishFacts.tadpoles[2]],
  };
  function syncLanguage() {
    const nl = document.documentElement.lang === 'nl';
    facts = nl ? dutchFacts : englishFacts;
    const names = nl ? ['Heikikker', 'Libel', 'Kikkervisjes'] : ['Moor frog', 'Dragonfly', 'Tadpoles'];
    animals.forEach((button, i) => {button.setAttribute('aria-label', names[i]);button.querySelector('.map-marker__label').textContent = names[i];});
    water.querySelector('#water-title').textContent = nl ? 'Dieren in de vijver' : 'Pond wildlife';
    closeCardButton.setAttribute('aria-label', nl ? 'Dier sluiten' : 'Close animal');
    card.querySelector('a').firstChild.textContent = nl ? 'Lees meer ' : 'Read more ';
    if(shakeButton){const label=nl?'Schud de boom':'Shake tree';shakeButton.setAttribute('aria-label',label);shakeButton.title=label;shakeButton.querySelector('[data-shake-label]').textContent=label;}
    if (!card.hidden && cardOpener) {
      const fact = facts[cardOpener.dataset.animal];
      water.querySelector('#animal-title').textContent = fact[0];
      water.querySelector('#animal-copy').textContent = fact[1];
    }
  }
  document.addEventListener('veluwe:language-change', syncLanguage);
  const reducedMotion = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  let paused = reducedMotion.matches;
  let inView = false;
  const pondStory = water.closest('.pond-story');
  const revealCover = pondStory?.querySelector('.stay-section');
  let revealed = !revealCover;
  let revealFrame = 0;
  let retired = false;
  let frame = 0;
  let last = 0;
  let accumulator = 0;
  let elapsed = 0;
  let nextDrip = 1.2;
  let hintTimer = 0;
  let lastHint = null;
  let rippleCount = 0;
  let cover = [1, 1];
  let lastLayoutKey = '';
  let surfaceFallback = null;
  let gl;
  let renderProgram;
  let simulationProgram;
  let imageTexture, surfaceTexture;
  let tadpoleTexture, uploadedTadpoleFrame = -1;
  let presentedTadpoleFrame = 0, tadpoleFrameRequest = 0;
  function watchTadpoleFrame() {
    if (!gl || !tadpoleVideo?.requestVideoFrameCallback || tadpoleFrameRequest || tadpoleVideo.dataset.alphaFallback) return;
    tadpoleFrameRequest = tadpoleVideo.requestVideoFrameCallback((_, metadata) => {
      tadpoleFrameRequest = 0;
      presentedTadpoleFrame = metadata.presentedFrames;
      if (running() && water.dataset.focusAnimal==='tadpoles') draw();
      if (running()) watchTadpoleFrame();
    });
  }
  let waterMaskProgram, waterMaskTexture, waterMaskFramebuffer, waterMaskReady = false;
  let buffer;
  let activeProgram = null;
  const rippleUniforms = new Float32Array(48);
  let current = 0;
  let fields = [];
  let simulationWidth = 320;
  let simulationHeight = 200;
  const drops = [];
  let pointerDrop = null;
  const opticalRipples = [];
  const vertex = `attribute vec2 aPosition;varying vec2 vUv;void main(){vUv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;
  const packing = `float unpack16(vec2 v){return (v.x+v.y/255.)*2.-1.;}vec2 pack16(float v){v=clamp(v*.5+.5,.00001,.99999);vec2 e=fract(vec2(1.,255.)*v);e.x-=e.y/255.;return e;}float heightAt(sampler2D t,vec2 uv){return unpack16(texture2D(t,uv).rg);}`;
  const simulation = `precision highp float;varying vec2 vUv;uniform sampler2D uField;uniform vec2 uStep;uniform vec4 uDrop;uniform float uAspect;${packing}
void main(){vec4 state=texture2D(uField,vUv);float h=unpack16(state.rg);float velocity=unpack16(state.ba);float average=(heightAt(uField,vUv-vec2(uStep.x,0.))+heightAt(uField,vUv+vec2(uStep.x,0.))+heightAt(uField,vUv-vec2(0.,uStep.y))+heightAt(uField,vUv+vec2(0.,uStep.y)))*.25;velocity=(velocity+(average-h)*1.72)*.990;h=(h+velocity)*.9997;vec2 d=(vUv-uDrop.xy)*vec2(uAspect,1.);h+=exp(-dot(d,d)/max(.000001,uDrop.z*uDrop.z))*uDrop.w;float edge=smoothstep(0.,.025,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));gl_FragColor=vec4(pack16(h*mix(.9,1.,edge)),pack16(velocity*mix(.85,1.,edge)));}`;
  const rendering = `precision highp float;varying vec2 vUv;uniform sampler2D uField;uniform sampler2D uPainting;uniform sampler2D uSurface;uniform float uNight;uniform float uPhone;uniform sampler2D uWaterMask;uniform float uCachedMask;uniform sampler2D uTadpoles;uniform vec4 uTadpoleRect;uniform vec2 uTadpoleSoftness;uniform vec2 uStep;uniform vec2 uCover;uniform float uTime;uniform float uAspect;uniform vec4 uRipples[12];${packing}
vec2 imageUV(vec2 p){return (p-.5)*uCover+.5;}vec3 paint(vec2 p){return texture2D(uPainting,clamp(imageUV(p),.001,.999)).rgb;}
vec3 surface(vec2 p){return texture2D(uSurface,clamp(imageUV(p),.001,.999)).rgb;}
// Classify water from the unchanged pond, then refract the animals with the scenery.
vec4 softAnimal(vec2 t){vec4 a=texture2D(uTadpoles,clamp(t,0.,1.));return vec4(a.rgb*a.a,a.a);}
vec3 submergedPaint(vec2 p){vec3 base=paint(p);vec2 t=(imageUV(p)-uTadpoleRect.xy)/uTadpoleRect.zw;
if(t.x<0.||t.x>1.||t.y<0.||t.y>1.)return base;
vec4 animals=softAnimal(t)*.5+(softAnimal(t+vec2(uTadpoleSoftness.x,0.))+softAnimal(t-vec2(uTadpoleSoftness.x,0.))+softAnimal(t+vec2(0.,uTadpoleSoftness.y))+softAnimal(t-vec2(0.,uTadpoleSoftness.y)))*.125;
animals.rgb=mix(animals.rgb,animals.rgb*.5+vec3(.18,.25,.29)*animals.a,uNight*.65);
return base*(1.-animals.a*.6)+animals.rgb*.6;}
void main(){vec2 uv=vUv;float water;if(uCachedMask>.5){water=texture2D(uWaterMask,uv).r;}else{vec3 original=surface(uv);vec2 around=vec2(.008);vec3 area=(original*2.+surface(uv+vec2(around.x,0.))+surface(uv-vec2(around.x,0.))+surface(uv+vec2(0.,around.y))+surface(uv-vec2(0.,around.y)))/6.;water=smoothstep(.018,.13,area.b-area.r)*smoothstep(-.24,-.015,area.b-area.g);}if(water==0.){gl_FragColor=vec4(submergedPaint(uv),1.);return;}vec2 slope=vec2(heightAt(uField,uv-vec2(uStep.x,0.))-heightAt(uField,uv+vec2(uStep.x,0.)),heightAt(uField,uv-vec2(0.,uStep.y))-heightAt(uField,uv+vec2(0.,uStep.y)))*7.;for(int i=0;i<12;i++){vec4 r=uRipples[i];if(r.w>0.){float age=max(0.,uTime-r.z);vec2 delta=(uv-r.xy)*vec2(uAspect,1.);if(uPhone>.5)delta.y*=1.5;float distance=length(delta);float front=distance-age*mix(.19,.115,uPhone);if(uPhone>.5){float angle=atan(delta.y,delta.x);front-=(sin(angle*3.+r.x*13.)+sin(angle*5.-age)*.5)*.002;}if(front*front>.0676)continue;float envelope=exp(-front*front/mix(.00065,.00032,uPhone))*exp(-age*mix(.8,1.35,uPhone));vec2 direction=delta/max(distance,.001);slope+=direction*sin(front*mix(220.,120.,uPhone))*envelope*r.w;}}vec2 drift=vec2(sin(uv.y*22.+uTime*.38)+sin(uv.x*16.-uTime*.29),cos(uv.x*19.+uTime*.31)+sin(uv.y*24.-uTime*.22))*.00065;slope*=mix(1.,.28,uPhone);vec2 offset=(slope*.075+drift)*water;vec3 color=submergedPaint(uv+offset);vec3 normal=normalize(vec3(-slope*2.7,1.));float light=dot(normal,normalize(vec3(-.35,.55,1.)));float flatLight=dot(vec3(0.,0.,1.),normalize(vec3(-.35,.55,1.)));float glint=pow(max(0.,dot(normal,normalize(vec3(.28,.32,1.)))),30.);float flatGlint=pow(dot(vec3(0.,0.,1.),normalize(vec3(.28,.32,1.))),30.);float caustic=pow(max(0.,sin((uv.x+drift.x)*83.+uTime*.28)*sin((uv.y+drift.y)*61.-uTime*.21)),14.);color*=1.+(light-flatLight)*water*.8;color+=vec3(.64,.86,.80)*(glint-flatGlint)*water*.30;color+=vec3(.35,.55,.39)*caustic*water*.025;gl_FragColor=vec4(clamp(color,0.,1.),1.);}`;

  const waterMaskRendering = `precision highp float;varying vec2 vUv;uniform sampler2D uPainting;uniform vec2 uCover;
vec3 paint(vec2 p){return texture2D(uPainting,clamp((p-.5)*uCover+.5,.001,.999)).rgb;}
void main(){vec2 uv=vUv;vec3 original=paint(uv);vec2 around=vec2(.008);vec3 area=(original*2.+paint(uv+vec2(around.x,0.))+paint(uv-vec2(around.x,0.))+paint(uv+vec2(0.,around.y))+paint(uv-vec2(0.,around.y)))/6.;float water=smoothstep(.018,.13,area.b-area.r)*smoothstep(-.24,-.015,area.b-area.g);gl_FragColor=vec4(water,0.,0.,1.);}`;

  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(result));
    return result;
  }
  function program(fragment) {
    const result = gl.createProgram();
    const v = shader(gl.VERTEX_SHADER, vertex);
    const f = shader(gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(result, v); gl.attachShader(result, f); gl.bindAttribLocation(result,0,'aPosition'); gl.linkProgram(result);
    gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
    const names = ['uField','uPainting','uStep','uDrop','uAspect','uCover','uTime','uRipples[0]','uTadpoles','uTadpoleRect','uTadpoleSoftness','uWaterMask','uCachedMask','uSurface','uNight','uPhone'];
    return {handle: result, attribute: gl.getAttribLocation(result,'aPosition'), uniforms: Object.fromEntries(names.map(name => [name,gl.getUniformLocation(result,name)]))};
  }
  function use(program) {
    if (activeProgram !== program.handle) {
      gl.useProgram(program.handle);
      activeProgram = program.handle;
    }
  }
  function texture(width, height) {
    const result = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,result);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    return result;
  }
  function resetFields() {
    fields.forEach(field => {gl.deleteFramebuffer(field.framebuffer);gl.deleteTexture(field.texture);});
    fields = [0,1].map(() => {
      const t = texture(simulationWidth,simulationHeight);
      const framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Water framebuffer unavailable');
      // Encoded zero for both surface height and velocity.
      gl.clearColor(127/255,127.5/255,127/255,127.5/255);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return {texture:t,framebuffer};
    });
    current = 0;
  }
  function cacheWaterMask() {
    waterMaskReady = false;
    if (!waterMaskProgram) return;
    if (waterMaskTexture) gl.deleteTexture(waterMaskTexture);
    if (waterMaskFramebuffer) gl.deleteFramebuffer(waterMaskFramebuffer);
    waterMaskTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,waterMaskTexture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,canvas.width,canvas.height,0,gl.RGBA,gl.FLOAT,null);
    waterMaskFramebuffer = gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,waterMaskFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,waterMaskTexture,0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.deleteFramebuffer(waterMaskFramebuffer);gl.deleteTexture(waterMaskTexture);
      waterMaskFramebuffer = waterMaskTexture = null;
      pond.dataset.waterMask='direct';return;
    }
    use(waterMaskProgram);gl.viewport(0,0,canvas.width,canvas.height);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,surfaceTexture);
    gl.uniform1i(waterMaskProgram.uniforms.uPainting,1);gl.uniform2f(waterMaskProgram.uniforms.uCover,...cover);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    waterMaskReady=true;pond.dataset.waterMask='cached-float32';
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Browser toolbar changes and duplicate layout events must not cancel leaves
    // or rebuild the water buffers when the actual artboard has not changed.
    const key=[Math.round(rect.width*100),Math.round(rect.height*100),canvas.offsetLeft,canvas.offsetTop,portrait,sceneTheme,Boolean(gl),sceneImages[sceneTheme].naturalWidth,devicePixelRatio].join(':');
    if(key===lastLayoutKey)return;
    lastLayoutKey=key;clearLeaf();
    for(const layer of [treeLayer,foregroundLayer])if(layer)Object.assign(layer.style,{
      left:`${canvas.offsetLeft}px`,top:`${canvas.offsetTop}px`,width:`${rect.width}px`,
      height:`${portrait&&layer===treeLayer?rect.width*992/1586:rect.height}px`});
    const aspect = rect.width/rect.height;
    const sourceAspect=artWidth()/artHeight();
    cover = aspect > sourceAspect ? [1,sourceAspect/aspect] : [aspect/sourceAspect,1];
    if (painting.naturalWidth) {
      const scaleX = rect.width / cover[0] / artWidth();
      const scaleY = rect.height / cover[1] / artHeight();
      for (const {video, placement} of animalVideos) {
        if (!video) continue;
        Object.assign(video.style, {
          left: `${canvas.offsetLeft + rect.width * (.5 - .5 / cover[0]) + placement.x * scaleX}px`,
          top: `${canvas.offsetTop + rect.height * (.5 - .5 / cover[1]) + placement.y * scaleY}px`,
          width: `${placement.width * scaleX}px`, height: `${placement.height * scaleY}px`,
          transform: `rotate(${placement.rotation || 0}deg)`
        });
        video.dataset.positioned = 'true';
        syncAnimalPoster(video);
        if (video===dragonflyVideo) {
          restingDragonfly.style.cssText=video.style.cssText;
          restingDragonfly.style.removeProperty('visibility');
          restingDragonfly.dataset.positioned='true';
        }
      }
      syncAnimals();
    }
    const stageRect = pond.getBoundingClientRect();
    animals.forEach(button => {
      const x = (Number(button.dataset.x)-.5)/cover[0]+.5;
      const y = (Number(button.dataset.y)-.5)/cover[1]+.5;
      button.style.left = `${canvas.offsetLeft+x*rect.width}px`;
      button.style.top = `${canvas.offsetTop+y*rect.height}px`;
    });
    water.dispatchEvent(new Event('veluwe:pond-resize'));
    if (!gl) {
      if(!surfaceFallback&&window.VeluwePondSurfaceImpact){
        const surface=document.createElement('canvas');surface.className='pond__surface-fallback';surface.setAttribute('aria-hidden','true');
        canvas.after(surface);
        surfaceFallback=new window.VeluwePondSurfaceImpact(surface,()=>running()&&!water.dataset.focusAnimal&&!gl);
      }
      if(surfaceFallback){
        Object.assign(surfaceFallback.canvas.style,{left:canvas.offsetLeft+'px',top:canvas.offsetTop+'px',width:rect.width+'px',height:rect.height+'px'});
        surfaceFallback.reset(sceneImages[sceneTheme],sceneImages.day,cover,rect);
      }
      return;
    }
    surfaceFallback?.clear();
    const dpr = Math.min(devicePixelRatio || 1,1.5,1920/rect.width);
    canvas.width = Math.round(rect.width*dpr);
    canvas.height = Math.round(rect.height*dpr);
    const sw = aspect >= 1 ? 320 : Math.max(128,Math.round(320*aspect));
    const sh = aspect >= 1 ? Math.max(128,Math.round(320/aspect)) : 320;
    if (!fields.length || sw !== simulationWidth || sh !== simulationHeight) {
      simulationWidth = sw; simulationHeight = sh; resetFields();
    }
    cacheWaterMask();
    use(renderProgram);
    gl.uniform2f(renderProgram.uniforms.uTadpoleSoftness,
      .3/(tadpolePlacement.width*rect.width/cover[0]/artWidth()),
      .3/(tadpolePlacement.height*rect.height/cover[1]/artHeight()));
    draw();
  }
  function step() {
    const target = 1-current;
    use(simulationProgram);
    gl.viewport(0,0,simulationWidth,simulationHeight);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fields[target].framebuffer);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,fields[current].texture);
    const u = simulationProgram.uniforms;
    gl.uniform1i(u.uField,0);
    gl.uniform2f(u.uStep,1/simulationWidth,1/simulationHeight);
    gl.uniform1f(u.uAspect,simulationWidth/simulationHeight);
    const drop = drops.shift() || pointerDrop || [-1,-1,1,0];
    if (drop === pointerDrop) pointerDrop = null;
    gl.uniform4f(u.uDrop,...drop);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    current = target;
  }
  function draw() {
    if (!renderProgram || !fields.length) return;
    use(renderProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,fields[current].texture);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,imageTexture);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,tadpoleTexture);
    if (tadpoleVideo && !tadpoleVideo.dataset.alphaFallback && tadpoleVideo.readyState >= 2) {
      const decodedFrame = tadpoleVideo.requestVideoFrameCallback
        ? presentedTadpoleFrame : Math.floor(tadpoleVideo.currentTime * 24);
      if (decodedFrame !== uploadedTadpoleFrame) {
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,animalAlpha.get(tadpoleVideo).draw());
        uploadedTadpoleFrame = decodedFrame;
        pond.dataset.tadpoleFrame = String(decodedFrame);
      }
    }
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,waterMaskTexture || imageTexture);
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,surfaceTexture);
    const u = renderProgram.uniforms;
    gl.uniform1i(u.uSurface,4);gl.uniform1f(u.uNight,sceneTheme==='night'?1:0);
    gl.uniform1i(u.uField,0);gl.uniform1i(u.uPainting,1);gl.uniform1i(u.uTadpoles,2);gl.uniform1i(u.uWaterMask,3);gl.uniform1f(u.uCachedMask,waterMaskReady?1:0);
    gl.uniform4f(u.uTadpoleRect,tadpolePlacement.x/artWidth(),
      1-(tadpolePlacement.y+tadpolePlacement.height)/artHeight(),
      tadpolePlacement.width/artWidth(),tadpolePlacement.height/artHeight());
    gl.uniform2f(u.uStep,1/simulationWidth,1/simulationHeight);
    gl.uniform2f(u.uCover,...cover);gl.uniform1f(u.uTime,elapsed);
    gl.uniform1f(u.uAspect,simulationWidth/simulationHeight);
    // Beyond this radius the original Gaussian is below float32's minimum:
    // its contribution is already zero, so retire it without shortening a ripple.
    const aspect = simulationWidth/simulationHeight;
    let count = 0;
    for (let i=0; i<opticalRipples.length; i++) {
      const ring = opticalRipples[i];
      const farthest = Math.hypot(Math.max(ring[0],1-ring[0])*aspect,Math.max(ring[1],1-ring[1]));
      if (Math.max(0,elapsed-ring[2])*.19 <= farthest+.26) opticalRipples[count++] = ring;
    }
    opticalRipples.length = count;
    rippleUniforms.fill(0);
    for (let i=0; i<count; i++) rippleUniforms.set(opticalRipples[i],i*4);
    gl.uniform4fv(u['uRipples[0]'],rippleUniforms);
    gl.uniform1f(u.uPhone,phoneScreen.matches?1:0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  const fallingLeaves = new Set();
  let nextLeaf = 0, leafSequence = 0, previousLeafType = -1;
  function reportLeaves() {
    pond.dataset.activeLeaves=String(fallingLeaves.size);
    pond.dataset.leafState=[...fallingLeaves].at(-1)?.state||'none';
    if(shakeButton){
      shakeButton.disabled=paused||Boolean(shakeCooldownTimer);
      shakeButton.setAttribute('aria-busy',String(Boolean(shakeCooldownTimer)));
    }
  }
  function clearLeaf(leaf) {
    if(!leaf){window.dispatchEvent(new CustomEvent('veluwe:water-hover-stop'));clearTimeout(shakeCooldownTimer);shakeCooldownTimer=0;for(const timer of burstTimers)clearTimeout(timer);burstTimers.clear();treeShakeAnimation?.cancel();treeShakeAnimation=null;window.dispatchEvent(new CustomEvent('veluwe:tree-cancel'));}
    for(const item of leaf?[leaf]:[...fallingLeaves]){
      window.dispatchEvent(new CustomEvent('veluwe:water-cancel',{detail:{id:item.element.id}}));
      item.animation?.cancel();item.element.remove();fallingLeaves.delete(item);
    }
    reportLeaves();
  }
  function leafArtwork(type) {
    return `<img src="/water/leaves-clean-v1/leaf-${['oak','beech','birch'][type]}.webp" alt="" draggable="false">`;
  }
  async function dropLeaf([x,y],options={}) {
    if(fallingLeaves.size>=(options.burst?44:2)||!running())return;
    nextLeaf=performance.now()+6500+Math.random()*2500;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const element=document.createElement('span');
    const type=(previousLeafType+1+Math.floor(Math.random()*2))%3;
    previousLeafType=type;
    const size=Math.min(42,Math.max(28,innerWidth*.03))*(.78+Math.random()*.46);
    const angle=Math.random()*360;
    element.className='pond-leaf';element.setAttribute('aria-hidden','true');
    element.dataset.leafType=['oak','beech','birch'][type];
    element.style.width=`${size.toFixed(1)}px`;
    element.style.aspectRatio=['192/172','159/192','138/192'][type];
    element.style.left=`${canvas.offsetLeft+x*width}px`;
    element.style.top=`${canvas.offsetTop+y*height}px`;
    element.id=`pond-falling-leaf-${++leafSequence}`;
    element.innerHTML=leafArtwork(type,`pond-leaf-paint-${leafSequence}`);
    // Share the water's artboard so its crop and camera also move the leaf.
    canvas.parentElement.append(element);
    const leaf={element,x,y,burst:Boolean(options.burst),animation:null,state:'falling'};fallingLeaves.add(leaf);reportLeaves();
    pond.dataset.lastLeafType=element.dataset.leafType;
    pond.dataset.lastLeafSize=size.toFixed(1);
    pond.dataset.lastLeafAngle=angle.toFixed(1);
    window.dispatchEvent(new CustomEvent('veluwe:water-prepare'));
    const pose=(dx,dy,turn,scale=1)=>`translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(${turn}deg) scale(${scale})`;
    const sway=10+Math.random()*16;
    const origin=options.start||treeLeafOrigin();
    function state(value){leaf.state=value;element.dataset.state=value;reportLeaves();}
    async function animate(frames,duration,landing=false) {
      leaf.animation=element.animate(frames,{duration,fill:'forwards',easing:'ease-in-out'});
      const animation=leaf.animation;
      if(landing)animation.ready.then(()=>{
        if(!fallingLeaves.has(leaf)||leaf.animation!==animation)return;
        const at=performance.timeOrigin+performance.now()+Math.max(0,duration-Number(animation.currentTime||0));
        leaf.impactAt=at;
        window.dispatchEvent(new CustomEvent('veluwe:water-schedule',{detail:{id:element.id,at,strength:leaf.burst ? .014 : .026,kind:'leaf'}}));
      }).catch(()=>{});
      await animation.finished;
      if(!fallingLeaves.has(leaf))throw new Error('Leaf removed.');
    }
    try{
      state('falling');
      const above=(origin[1]-y)*height;
      const startX=(origin[0]-x)*width;
      await animate([
        {transform:pose(startX,above,angle-40),opacity:1},
        {transform:pose(startX*.72+sway*.5,above*.72,angle+26),opacity:1,offset:.28},
        {transform:pose(startX*.35-sway*.6,above*.35,angle-18),opacity:1,offset:.65},
        {transform:pose(0,0,angle),opacity:1}
      ],(options.burst?2500:3100)+Math.random()*(options.burst?1700:900),true);
      state('floating');
      // The sound is already scheduled for this frame on the speaker clock.
      addDrop(x,y,phoneScreen.matches?(leaf.burst?.012:.016):(leaf.burst?.028:.038),phoneScreen.matches?.014:.022);
      pond.dataset.leafLandings=String(Number(pond.dataset.leafLandings||0)+1);
      pond.dataset.lastLeafImpact=performance.now().toFixed(1);
      const currentRect=canvas.getBoundingClientRect();
      const px=currentRect.left+x*currentRect.width,py=currentRect.top+y*currentRect.height;
      if(document.elementFromPoint(px,py)?.closest('#pond')===pond)
        window.dispatchEvent(new CustomEvent('veluwe:water-ripple',{detail:{id:element.id,strength:leaf.burst ? .014 : .026,kind:'leaf',impact:performance.now()}}));
      await animate([{transform:pose(0,0,angle)},{transform:pose(5,2,angle+4),offset:.5},{transform:pose(10,4,angle+1)}],2400+Math.random()*600);
      state('sinking');
      await animate([
        {transform:pose(10,4,angle+1),opacity:1,filter:'blur(0px)'},
        {transform:pose(13,10,angle+4,.9),opacity:.6,offset:.5,filter:'blur(.3px)'},
        {transform:pose(16,19,angle+6,.68),opacity:0,filter:'blur(.8px)'}
      ],4800);
    }catch(_){}finally{if(fallingLeaves.has(leaf))clearLeaf(leaf);}
  }
  // A scheduled impact must not sound if scrolling covers or hides its leaf.
  window.addEventListener('scroll',()=>{
    if (!fallingLeaves.size) return;
    const rect=canvas.getBoundingClientRect();
    const hidden=[];
    for(const leaf of fallingLeaves){
      const px=rect.left+leaf.x*rect.width,py=rect.top+leaf.y*rect.height;
      if(px<0||px>innerWidth||py<0||py>innerHeight||document.elementFromPoint(px,py)?.closest('#pond')!==pond)hidden.push(leaf);
    }
    hidden.forEach(clearLeaf);
  },{passive:true});
  // Open water only: keep landings away from both canopies, banks and lily pads.
  const waterSpots = [[.39,.20],[.43,.31],[.48,.43],[.56,.35],[.60,.47],[.51,.57],[.61,.58]];
  function treeLeafOrigin() {
    const branches=[[.70,.13],[.73,.20],[.79,.25],[.84,.29],[.67,.08]];
    const [x,y]=branches[Math.floor(Math.random()*branches.length)];
    // The portrait canopy keeps its native shape in the upper-right corner.
    if(portrait){
      const rect=canvas.getBoundingClientRect(),treeRatio=rect.width*992/1586/rect.height;
      return [.93+(x-.93)*1.08+.02,(y*1.08-.03)*treeRatio];
    }
    // Match the canopy's permanent overscan and its cover crop.
    return [.93+(((x-.5)/cover[0]+.5)-.93)*1.08+.02,
      ((y-.5)/cover[1]+.5)*1.08-.03];
  }
  const dripDelay = () => .7 + Math.random()*.4;
  function availableWaterPoints() {
    const rect = canvas.getBoundingClientRect();
    const spots=portrait?[[.52,.19],[.6,.30],[.55,.42],[.67,.46],[.55,.55],[.58,.63],[.5,.73]]:waterSpots;
    const candidates = spots.map(([x,y]) => [
      (x+(Math.random()-.5)*.06-.5)/cover[0]+.5,
      (y+(Math.random()-.5)*.06-.5)/cover[1]+.5
    ]).filter(([x,y]) => {
      if(x<.08||x>.92||y<.08||y>.92||portrait&&!isWaterAt(x,y))return false;
      const px=rect.left+x*rect.width,py=rect.top+y*rect.height;
      if(px<0||px>innerWidth||py<0||py>innerHeight)return false;
      const hit=document.elementFromPoint(px,py);
      return hit?.closest('#pond')===pond&&!hit.closest('button,a');
    });
    return candidates;
  }
  function automaticLeaf() {
    if(fallingLeaves.size>=2||performance.now()<nextLeaf)return;
    const candidates=availableWaterPoints();
    const distant = candidates.filter(([x,y]) => !lastHint || Math.hypot(x-lastHint[0],y-lastHint[1])>.22);
    const choices=distant.length?distant:candidates;
    if(!choices.length)return;
    const point=choices[Math.floor(Math.random()*choices.length)];
    lastHint=point;
    dropLeaf(point);
    pond.dataset.autoLeaves=String(Number(pond.dataset.autoLeaves||0)+1);
    pond.dataset.lastLeafTarget=point.map(v=>v.toFixed(3)).join(',');
  }
  function refreshExposure() {
    const bounds=pond.getBoundingClientRect();
    inView=bounds.width>0&&bounds.height>0&&bounds.bottom>0&&bounds.top<innerHeight;
    updateReveal();
  }
  function shakeTree() {
    // Scroll/iframe arrival can precede the IntersectionObserver callback.
    // A real click checks the current geometry, never a stale covered state.
    refreshExposure();
    pond.dataset.shakeStatus=!running()?'inactive':shakeCooldownTimer?'cooldown':'ready';
    pond.dataset.shakeBlockedBy=[paused&&'motion',!inView&&'viewport',!(revealed||water.dataset.focusAnimal)&&'covered',retired&&'retired',document.hidden&&'hidden',blocked()&&'transition'].filter(Boolean).join(',');
    if(!running()||shakeCooldownTimer)return;
    const points=availableWaterPoints();if(!points.length){pond.dataset.shakeStatus='no-visible-water';return;}
    shakeCooldownTimer=setTimeout(()=>{shakeCooldownTimer=0;reportLeaves();},treeShakeCooldown);
    treeShakeAnimation?.cancel();
    treeShakeAnimation=treeLayer?.animate([
      {transform:'translate(2%, -3%) scale(1.08) rotate(0deg)'},
      {transform:'translate(2%, -3%) scale(1.08) rotate(.9deg)',offset:.12},
      {transform:'translate(2%, -3%) scale(1.08) rotate(-1.25deg)',offset:.28},
      {transform:'translate(2%, -3%) scale(1.08) rotate(.8deg)',offset:.45},
      {transform:'translate(2%, -3%) scale(1.08) rotate(-.55deg)',offset:.62},
      {transform:'translate(2%, -3%) scale(1.08) rotate(.28deg)',offset:.8},
      {transform:'translate(2%, -3%) scale(1.08) rotate(0deg)'}
    ],{duration:1400,easing:'ease-in-out'});
    pond.dataset.treeShakes=String(Number(pond.dataset.treeShakes||0)+1);
    window.dispatchEvent(new CustomEvent('veluwe:tree-shake'));
    for(let i=0;i<(phoneScreen.matches?8:14);i++){
      const timer=setTimeout(()=>{
        burstTimers.delete(timer);
        if(!running())return;
        const choices=availableWaterPoints();if(!choices.length){reportLeaves();return;}
        const point=choices[Math.floor(Math.random()*choices.length)];
        dropLeaf(point,{burst:true,start:treeLeafOrigin()});
        pond.dataset.burstLeaves=String(Number(pond.dataset.burstLeaves||0)+1);
      },i*(phoneScreen.matches?160:95)+Math.random()*55);
      burstTimers.add(timer);
    }
    reportLeaves();start();
  }
  shakeButton?.addEventListener('click',shakeTree);
  function running() {return !paused && inView && (revealed || Boolean(water.dataset.focusAnimal)) && !retired && !document.hidden && !blocked();}
  function updateReveal() {
    revealFrame = 0;
    if (!revealCover) return;
    const bounds = pond.getBoundingClientRect();
    const coverBottom = revealCover.getBoundingClientRect().bottom;
    // A sticky pond intersects the viewport while the opaque cabin section
    // still covers it. Run the simulation only after water is actually exposed.
    const next = Math.min(innerHeight, bounds.bottom) - Math.max(0, bounds.top, coverBottom) > 24;
    if (next === revealed) {syncFrogEntrance();return;}
    revealed = next;
    start();
  }
  function scheduleReveal() {
    // The intersection observer runs updateReveal when the pond enters view.
    if (inView && !revealFrame) revealFrame = requestAnimationFrame(updateReveal);
  }
  function tick(now) {
    frame = 0;
    if (!running() || water.dataset.focusAnimal) {last = 0;return;}
    const delta = last ? Math.min((now-last)/1000,.05) : 1/60;
    const sceneDelta=delta*(isNight()?.6:1);
    last = now; elapsed += sceneDelta; accumulator += sceneDelta;
    samplePointerWater(now);
    if (elapsed > nextDrip) {automaticLeaf();nextDrip=elapsed+dripDelay();}
    let steps = 0;
    while (accumulator >= 1/120 && steps < 6) {step();accumulator -= 1/120;steps++;}
    draw();
    if(!frame)frame = requestAnimationFrame(tick);
  }
  function finishFrogEntrance() {
    if (pond.dataset.frogEntrance === 'complete') return;
    pond.dataset.frogEntrance = 'complete';
    clearTimeout(frogEntranceTimeout);
    frogEntrance.pause();
    // Switch directly to the idle frog and release the entrance decoder.
    frogEntrance.removeAttribute('src');frogEntrance.load();
    start();
  }
  function frogRockVisible() {
    if (frogVideo.dataset.positioned !== 'true') return false;
    const bounds = frogVideo.getBoundingClientRect();
    const x = bounds.left + bounds.width * .5, y = bounds.top + bounds.height * .55;
    if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) return false;
    // The sticky pond can be onscreen but still covered by the cabin artwork.
    return document.elementFromPoint(x, y)?.closest('#pond') === pond;
  }
  function syncFrogEntrance() {
    if(frogVideo.dataset.alphaFallback){finishFrogEntrance();return;}
    const state = pond.dataset.frogEntrance;
    if (state === 'complete') return;
    const night = document.documentElement.dataset.theme === 'night';
    if (paused || reducedMotion.matches || (night && state === 'playing')) {finishFrogEntrance();return;}
    if (night) {finishFrogEntrance();return;}
    if (!scenePrepared || !inView || retired || document.hidden) {frogEntrance.pause();frogEntrance.style.animationPlayState = 'paused';return;}
    if (!frogEntranceLoading) {
      frogEntranceLoading = true;
      // Prepare the first idle frame for an immediate cut at the landing.
      if (frogVideo.readyState < 2) {frogVideo.preload = 'auto';frogVideo.load();}
      frogEntrance.preload = 'auto';
      frogEntrance.src = animalAlpha.get(frogEntrance).sourceURL;
      frogEntrance.load();
      frogEntranceTimeout = setTimeout(finishFrogEntrance, 12000);
    }
    if (!running() || !frogRockVisible()) {frogEntrance.pause();frogEntrance.style.animationPlayState = 'paused';return;}
    if (frogEntrance.readyState < 2 || frogEntrancePlayPending) return;
    if (state === 'pending') {
      const resting = frogVideo.getBoundingClientRect();
      // Start completely beyond the left viewport edge and land on the rock.
      const offsetX = -(resting.right + resting.width * .08);
      frogEntrance.style.setProperty('--frog-entry-x', `${offsetX.toFixed(2)}px`);
      pond.dataset.frogEntrance = 'playing';
    }
    frogEntrance.style.animationPlayState = 'running';
    frogVideo.pause();
    if (frogEntrance.paused) {
      frogEntrancePlayPending = true;
      frogEntrance.play().then(() => {
        frogEntrancePlayPending = false;
        if (!running() || document.documentElement.dataset.theme === 'night') {frogEntrance.pause();frogEntrance.style.animationPlayState = 'paused';}
      }).catch(() => {frogEntrancePlayPending = false;finishFrogEntrance();});
    }
  }
  frogEntrance.addEventListener('canplay', () => {clearTimeout(frogEntranceTimeout);start();});
  frogEntrance.addEventListener('ended', finishFrogEntrance);
  frogEntrance.addEventListener('error', finishFrogEntrance);
  const themeObserver=new MutationObserver(()=>{syncNightProfile();syncSceneArtwork();start();});
  themeObserver.observe(root, {attributes:true, attributeFilter:['data-theme']});

  function syncAnimals() {
    syncNightProfile();
    restingDragonfly.style.animationPlayState=running()&&isNight()?'running':'paused';
    syncFrogEntrance();
    if (gl && running()) watchTadpoleFrame();
    else if (tadpoleFrameRequest) { tadpoleVideo.cancelVideoFrameCallback(tadpoleFrameRequest); tadpoleFrameRequest=0; }
    for (const {video} of animalVideos) {
      if (!video || video === frogEntrance) continue;
      if(video.dataset.alphaFallback){video.pause();continue;}
      if (video===dragonflyVideo && isNight()) {video.pause();continue;}
      if (video === frogVideo && pond.dataset.frogEntrance !== 'complete' && document.documentElement.dataset.theme !== 'night') {video.pause();continue;}
      if (!running() || video.dataset.positioned !== 'true') { video.pause(); continue; }
      if (video.paused) video.play().then(() => {
        if (!running() || video===dragonflyVideo && isNight()) video.pause();
      }).catch(() => {});
    }
  }
  function start() {
    syncAnimals();
    if(!running() || water.dataset.focusAnimal){stopPointerWater();clearLeaf();surfaceFallback?.clear();pendingWaterTap=null;}
    if((!running() || water.dataset.focusAnimal)&&hintTimer){clearTimeout(hintTimer);hintTimer=0;}
    if(!gl&&!hintTimer&&running()&&!water.dataset.focusAnimal)hintTimer=setTimeout(()=>{
      hintTimer=0;
      if(!running())return;
      automaticLeaf();start();
    },dripDelay()*1000);
    if(gl&&hintTimer){clearTimeout(hintTimer);hintTimer=0;}
    if (gl && renderProgram && !frame && running() && !water.dataset.focusAnimal) frame = requestAnimationFrame(tick);
    if ((!running() || water.dataset.focusAnimal) && frame) {cancelAnimationFrame(frame);frame=0;last=0;}
  }
  function addDrop(x,y,strength=.04,radius=.025,interactive=false,fromPointer=false) {
    if (paused) return;
    if(interactive){
      nextDrip=elapsed+dripDelay();
      if(hintTimer){clearTimeout(hintTimer);hintTimer=0;}
      window.dispatchEvent(new CustomEvent('veluwe:water-ripple',{detail:{strength}}));
    }
    rippleCount++;
    pond.dataset.ripples = String(rippleCount);
    const surfaceStrength=phoneScreen.matches?Math.min(strength,.022):strength;
    if (gl && renderProgram) {
      opticalRipples.push([x,1-y,elapsed,surfaceStrength*3.8]);
      if (opticalRipples.length > 12) opticalRipples.shift();
      const impulse = [x,1-y,radius,surfaceStrength];
      if (fromPointer) {
        // Never replay a backlog of cursor positions after a slow frame.
        pointerDrop = impulse;
        return;
      }
      drops.push(impulse);
      if (drops.length > 16) drops.shift();
      start();
    } else {
      surfaceFallback?.add(x,y,surfaceStrength);
      if (interactive) start();
    }
  }

  function updateMotion() {
    reportLeaves();
    pond.dataset.motion=paused?'paused':'playing';
    syncLanguage();
    start();
  }
  reducedMotion.addEventListener('change',event=>{paused=event.matches;updateMotion();});
  let previousPointer = null;
  let latestPointer = null;
  let lastPointerRipple = -Infinity, lastPointerSound = -Infinity;
  let fallbackPointerFrame = 0;
  let pendingWaterTap = null;
  let waterHoverActive = false;
  function stopPointerWater(){
    latestPointer=previousPointer=pointerDrop=null;
    lastPointerRipple=lastPointerSound=-Infinity;
    if(fallbackPointerFrame)cancelAnimationFrame(fallbackPointerFrame);
    fallbackPointerFrame=0;
    if (!waterHoverActive) return;
    waterHoverActive=false;
    window.dispatchEvent(new CustomEvent('veluwe:water-hover-stop'));
  }
  // Sample the existing painting so grass/banks never make a water swish.
  let surfacePixels=null,canopyPixels=null,foregroundPixels=null;
  dragonflyImage.addEventListener('load',()=>{surfacePixels=null;canopyPixels=null;foregroundPixels=null;});
  function prepareWaterSamples(){
    if(!surfacePixels){
      const surface=sceneImages.day;
      if(!surface.complete||!surface.naturalWidth)return false;
      try{
        const sample=document.createElement('canvas');sample.width=192;sample.height=120;
        const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.drawImage(surface,0,0,192,120);
        surfacePixels=ctx.getImageData(0,0,192,120).data;
        if(treeLayer?.complete){ctx.clearRect(0,0,192,120);ctx.drawImage(treeLayer,0,0,192,120);canopyPixels=ctx.getImageData(0,0,192,120).data;}
        if(foregroundLayer?.complete){
          ctx.clearRect(0,0,192,120);if(!portrait)ctx.drawImage(foregroundLayer,0,0,192,120);
          if(dragonflyImage.complete&&dragonflyImage.naturalWidth){
            ctx.setTransform(192/artWidth(),0,0,120/artHeight(),0,0);
            ctx.translate(dragonflyPlacement.x,dragonflyPlacement.y);
            ctx.rotate((dragonflyPlacement.rotation||0)*Math.PI/180);
            ctx.scale(dragonflyPlacement.width/dragonflyImage.naturalWidth,dragonflyPlacement.height/dragonflyImage.naturalHeight);
            ctx.drawImage(dragonflyImage,0,0);ctx.resetTransform();
          }
          foregroundPixels=ctx.getImageData(0,0,192,120).data;
        }
      }catch(_){return false;}
    }
    return true;
  }
  function isWaterAt(x,y,rect){
    if(!prepareWaterSamples())return false;
    const sx=Math.max(0,Math.min(191,Math.round(((x-.5)*cover[0]+.5)*191)));
    const sy=Math.max(0,Math.min(119,Math.round(((y-.5)*cover[1]+.5)*119)));
    const i=(sy*192+sx)*4;
    if(foregroundPixels?.[i+3]>32)return false;
    // Invert the canopy's permanent overscan before checking its alpha.
    if(portrait&&!rect)rect=canvas.getBoundingClientRect();
    const treeRatio=portrait?rect.width*992/1586/rect.height:1;
    const tx=portrait?(x-.02-.93)/1.08+.93:(((x-.02-.93)/1.08+.93-.5)*cover[0]+.5);
    const ty=portrait?(y/treeRatio+.03)/1.08:(((y+.03)/1.08-.5)*cover[1]+.5);
    if(tx>=0&&tx<=1&&ty>=0&&ty<=1&&canopyPixels?.[(Math.round(ty*119)*192+Math.round(tx*191))*4+3]>32)return false;
    return surfacePixels[i+2]>surfacePixels[i]+16&&surfacePixels[i+2]>surfacePixels[i+1]-5;
  }
  function samplePointerWater(now){
    const sample=latestPointer;
    if(!sample)return;
    if(!running()||water.dataset.focusAnimal){stopPointerWater();return;}
    // Leave the latest sample pending between ripple emissions. It may be
    // replaced by a newer event, but the end of a drag is never skipped.
    const sinceRipple=now-lastPointerRipple;
    if(sinceRipple<(gl&&renderProgram?16:28))return;
    latestPointer=null;
    const rect=canvas.getBoundingClientRect();
    const x=(sample.x-rect.left)/rect.width,y=(sample.y-rect.top)/rect.height;
    if(!(x>=0&&x<=1&&y>=0&&y<=1)){stopPointerWater();return;}
    if(!isWaterAt(x,y,rect)){previousPointer=null;return;}
    if(!previousPointer){previousPointer={x,y,time:sample.time};return;}
    const distance=Math.hypot(x-previousPointer.x,y-previousPointer.y);
    if(distance<=.002)return;
    const pixels=Math.hypot((x-previousPointer.x)*rect.width,(y-previousPointer.y)*rect.height);
    const speed=pixels/Math.max(28,sample.time-previousPointer.time)*1000;
    // More frequent samples share the same strength instead of piling up.
    addDrop(x,y,Math.min(.025,.008+distance*.2)*Math.min(1,sinceRipple/28),.015,false,true);
    previousPointer={x,y,time:sample.time};
    lastPointerRipple=now;
    if(now-lastPointerSound>=28){
      lastPointerSound=now;
      waterHoverActive=true;
      window.dispatchEvent(new CustomEvent('veluwe:water-hover',{detail:{speed}}));
    }
  }
  function sampleFallbackPointer(now){
    fallbackPointerFrame=0;
    samplePointerWater(now);
    if(latestPointer)fallbackPointerFrame=requestAnimationFrame(sampleFallbackPointer);
  }
  pond.addEventListener('pointermove',event=>{
    if(pendingWaterTap&&Math.hypot(event.clientX-pendingWaterTap.x,event.clientY-pendingWaterTap.y)>10)pendingWaterTap=null;
    if(!running()||water.dataset.focusAnimal||event.target.closest('button,a')||event.pointerType!=='mouse'){stopPointerWater();return;}
    latestPointer={x:event.clientX,y:event.clientY,time:event.timeStamp};
    if((!gl||!renderProgram)&&!fallbackPointerFrame)fallbackPointerFrame=requestAnimationFrame(sampleFallbackPointer);
  },{passive:true});
  pond.addEventListener('pointerleave',stopPointerWater);
  window.addEventListener('scroll',stopPointerWater,{passive:true});
  function tapWater(event){
    const rect=canvas.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
    if(x>=0&&x<=1&&y>=0&&y<=1&&(!(portrait||phoneScreen.matches)||isWaterAt(x,y,rect)))addDrop(x,y,.065,.024,true);
  }
  pond.addEventListener('pointerdown',event=>{
    pendingWaterTap=null;
    if(!running()||event.target.closest('button,a')||event.isPrimary===false)return;
    stopPointerWater();
    if(event.pointerType==='mouse'){if(event.button===0)tapWater(event);}
    else pendingWaterTap={id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now()};
  },{passive:true});
  pond.addEventListener('pointerup',event=>{
    const tap=pendingWaterTap;pendingWaterTap=null;
    if(tap&&tap.id===event.pointerId&&running()&&performance.now()-tap.time<550&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<=10)tapWater(event);
  },{passive:true});
  pond.addEventListener('pointercancel',()=>{pendingWaterTap=null;stopPointerWater();},{passive:true});
  function closeCard(restoreFocus = true) {
    card.hidden = true;
    water.classList.remove('has-card');
    animals.forEach(button=>button.setAttribute('aria-expanded','false'));
    water.querySelector('#animal-status').textContent = '';
    if (restoreFocus) cardOpener?.focus({preventScroll:true});
  }
  animals.forEach(button=>button.addEventListener('click',()=>{
    if (button.getAttribute('aria-expanded') === 'true') {closeCard();return;}
    cardOpener = button;
    const id = button.dataset.animal;
    const fact = facts[id];
    water.querySelector('#animal-title').textContent=fact[0];
    water.querySelector('#animal-copy').textContent=fact[1];
    const image = card.querySelector('.water-card__image');
    image.src = `/water/card-art-v3/${id}.webp`;
    image.alt = `${fact[0].toLowerCase()}, illustrated from a different viewpoint`;
    const source = card.querySelector('a');
    source.href = fact[2];
    animals.forEach(item=>item.setAttribute('aria-expanded',String(item===button)));
    card.hidden = false;
    water.classList.add('has-card');
    water.querySelector('#animal-status').textContent = fact[0];
    card.focus({preventScroll:true});
    if (matchMedia('(max-width:520px)').matches) card.scrollIntoView({block:'nearest',behavior:reducedMotion.matches?'instant':'smooth'});
    const x=(Number(button.dataset.x)-.5)/cover[0]+.5;
    const y=(Number(button.dataset.y)-.5)/cover[1]+.5;
    if(x>0&&x<1&&y>0&&y<1)addDrop(x,y,.035,.022,true);
  }));
  closeCardButton.addEventListener('click',()=>closeCard());
  water.addEventListener('keydown',event=>{
    if(event.key==='Escape' && !card.hidden){event.preventDefault();closeCard();}
  });
  function fallback(error) {
    if(frame)cancelAnimationFrame(frame);
    frame=0;gl=null;renderProgram=null;
    if(latestPointer&&!fallbackPointerFrame)fallbackPointerFrame=requestAnimationFrame(sampleFallbackPointer);
    animalAlpha.get(tadpoleVideo)?.setAutomatic(true);
    pond.dataset.engine='static';lastLayoutKey='';
    if(error)console.warn('Water effect uses static fallback:',error.message);
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback();resize();start();});
  async function init() {
    try {
      prepareAnimals();
      scenePrepared=true;
      window.dispatchEvent(new Event('veluwe:water-prepare'));
      // A lazy layer hidden by the phone composition never loads on its own; decode() would wait forever.
      for (const layer of [treeLayer,foregroundLayer]) if (layer) layer.loading='eager';
      await Promise.all([loadPainting('day'),treeLayer?.decode(),foregroundLayer?.decode(),dragonflyImage.decode(),tadpolePoster.decode()]);
      await syncSceneArtwork();
      if (retired) return;
      prepareWaterSamples();
      gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
      if(!gl){fallback();resize();return;}
      renderProgram=program(rendering);simulationProgram=program(simulation);
      if (gl.getExtension('OES_texture_float')) {
        gl.getExtension('WEBGL_color_buffer_float');
        waterMaskProgram=program(waterMaskRendering);
      }
      buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      imageTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,imageTexture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sceneImages[sceneTheme]);
      surfaceTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,surfaceTexture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sceneImages.day);
      tadpoleTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tadpoleTexture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tadpolePoster);
      // The underwater shader draws each decoded frame itself. Keep the
      // automatic canvas loop only for the separate static fallback.
      animalAlpha.get(tadpoleVideo).setAutomatic(false);
      pond.dataset.tadpolesLayer='underwater';
      gl.disable(gl.DITHER);resize();pond.dataset.engine='webgl';
      nextDrip=elapsed+1.2;updateMotion();
    } catch(error) {fallback(error);resize();}
  }
  portraitScreen.addEventListener('change',()=>{
    if(retired)return;
    portrait=portraitScreen.matches;reportArtProfile();++sceneRevision;
    Object.assign(sceneSources,portrait?portraitSources:landscapeSources);
    sceneImages.day=new Image();sceneImages.night=new Image();sceneLoads.clear();
    Object.assign(frogPlacement,placements().frog);Object.assign(dragonflyPlacement,placements().dragonfly);Object.assign(tadpolePlacement,placements().tadpoles);
    surfacePixels=canopyPixels=foregroundPixels=null;
    resize();water.dispatchEvent(new Event('veluwe:pond-art-change'));syncSceneArtwork();
  });
  water.addEventListener('veluwe:pond-layout',resize);
  window.addEventListener('veluwe:pond-focus',event=>{if(event.detail?.animal)finishFrogEntrance();start();});
  new ResizeObserver(() => {resize();scheduleReveal();}).observe(pond);
  if (revealCover) {
    new ResizeObserver(scheduleReveal).observe(revealCover);
    addEventListener('scroll', scheduleReveal, {passive:true});
    addEventListener('resize', scheduleReveal);
  }
  new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;updateReveal();start();},{threshold:.01}).observe(pond);
  document.addEventListener('visibilitychange',start);
  addEventListener('veluwe:page-active',()=>{requestAnimationFrame(()=>{refreshExposure();start();});});
  addEventListener('veluwe:page-retired',()=>{retired=true;sceneRevision++;themeObserver.disconnect();surfaceFallback?.destroy();surfaceFallback=null;start();});
  addEventListener('pagehide',()=>{retired=true;start();});
  addEventListener('pageshow',()=>{retired=false;syncSceneArtwork();start();});
  let introVisible = blocked();
  new MutationObserver(() => {
    const visible = blocked();
    if (visible !== introVisible) { introVisible = visible; start(); }
  }).observe(document.documentElement, {attributes:true, attributeFilter:['class']});
  updateMotion();
  if ('IntersectionObserver' in window) {
    const preloadDistance = 600;
    const exposure = pondStory?.querySelector('.pond-story__space');
    const preload = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      // The sticky pond sits behind the cabin gallery well before it is visible.
      if (revealCover && revealCover.getBoundingClientRect().bottom > innerHeight + preloadDistance) return;
      preload.disconnect(); init();
    }, {rootMargin: `${preloadDistance}px 0px`});
    preload.observe(pond);
    if (exposure) preload.observe(exposure);
    addEventListener('veluwe:page-retired', () => preload.disconnect(), {once:true});
  } else init();
})();
