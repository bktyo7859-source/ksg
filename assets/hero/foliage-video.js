(() => {
  'use strict';
  const root = document.documentElement;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const phoneScreen=matchMedia('(max-width:760px), (max-width:1000px) and (pointer:coarse)');
  const controllers = [];
  let retired = false;
  let alphaSupport;

  function supportsWebMAlpha() {
    if (alphaSupport) return alphaSupport;
    const sample = document.createElement('video');
    if (!sample.canPlayType('video/webm; codecs="vp9"')) return alphaSupport = Promise.resolve(false);
    // A browser can decode VP9 and still drop its alpha channel. Test with a
    // 654-byte clip before asking it for either full-size foliage video.
    alphaSupport = new Promise(resolve => {
      let done = false;
      const finish = supported => {
        if (done) return;
        done = true;
        clearTimeout(deadline);
        sample.pause();
        sample.removeAttribute('src');
        sample.load();
        resolve(supported);
      };
      const deadline = setTimeout(() => finish(false), 1200);
      sample.addEventListener('loadeddata', () => {
        try {
          const probe = document.createElement('canvas');
          probe.width = 16; probe.height = 1;
          const ctx = probe.getContext('2d', {willReadFrequently:true});
          ctx.drawImage(sample, 0, 0, 16, 1);
          const rgba = ctx.getImageData(0, 0, 16, 1).data;
          finish(rgba[3] < 16 && rgba[63] > 240);
        } catch (_) { finish(false); }
      }, {once:true});
      sample.addEventListener('error', () => finish(false), {once:true});
      sample.muted = sample.defaultMuted = sample.playsInline = true;
      sample.preload = 'auto';
      sample.src = '/assets/hero/vp9-alpha-probe.webm';
      sample.play().catch(() => {});
    });
    return alphaSupport;
  }

  document.querySelectorAll('[data-foliage-video]').forEach(video => {
    const hero = video.hasAttribute('data-hero-foliage-video');
    const target = hero ? video.closest('.hero') : video.parentElement;
    const canvas = hero ? target.querySelector('[data-hero-foliage-canvas]') : target.querySelector('canvas');
    const supportsFrames = 'requestVideoFrameCallback' in video;
    let visible = false, pending = false, selecting, failed = false, alphaChecked = false;
    let heroDelay, heroWarmed = false;
    const fox = hero ? target.querySelector('.hero__foreground') : null;
    const deferHero = () => hero && !heroWarmed && root.dataset.theme !== 'night' && !fox?.hasAttribute('data-fox-motion-ready');
    let frame = 0, frames = 0;
    let packed = false, render = null;
    video.muted = true;
    video.loop = true;
    const eligible = () => visible && !retired && !failed && !document.hidden &&
      !reduced.matches && !root.classList.contains('is-intro-loading') && (!root.classList.contains('is-leaf-transitioning') || root.dataset.introPhase === 'opening') && !(phoneScreen.matches&&root.classList.contains('woodland-menu-open'));
    const notify = () => {
      if (hero) dispatchEvent(new Event('veluwe:foliage-frame'));
    };
    function stop() {
      if (frame) {
        if (supportsFrames) video.cancelVideoFrameCallback(frame);
        else cancelAnimationFrame(frame);
        frame = 0;
      }
      video.pause();
    }
    function fallback() {
      failed = true;
      video.dataset.foliageActive = 'false';
      canvas.dataset.foliageActive = 'false';
      video.dataset.playback = 'still-fallback';
      target.classList.remove('is-foliage-ready');
      stop();
      notify();
    }
    function selectSource(preload = 'none') {
      if (preload === 'auto') video.preload = 'auto';
      if (video.hasAttribute('src') || failed) return Promise.resolve();
      if (selecting) return selecting;
      const choice = video.dataset.packedSrc ? supportsWebMAlpha() : Promise.resolve(true);
      selecting = choice.then(native => {
        if (video.hasAttribute('src') || failed || video.preload !== 'auto' && !eligible()) return;
        packed = alphaChecked = !native;
        video.src = native ? video.dataset.src : video.dataset.packedSrc;
        video.load();
      }).finally(() => { selecting = undefined; });
      return selecting;
    }
    function usePacked() {
      if (packed || render || !video.dataset.packedSrc) { fallback(); return; }
      stop();
      packed = alphaChecked = true;
      pending = false;
      video.src = video.dataset.packedSrc;
      video.load();
      sync();
    }
    function makeRenderer() {
      if (!packed) {
        const context = canvas.getContext('2d');
        return () => {
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
        };
      }
      // H.264 keeps color above its moving alpha mask. Recombine
      // in one GPU pass where native WebM alpha is unavailable.
      const gl = canvas.getContext('webgl', {alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,
        antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
      if (!gl) throw new Error('Transparent foliage compositor unavailable');
      function shader(type, source) {
        const item = gl.createShader(type);
        gl.shaderSource(item, source); gl.compileShader(item);
        if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) throw new Error('Foliage shader unavailable');
        return item;
      }
      const program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER,
        'attribute vec2 position;varying vec2 uv;void main(){uv=(position+1.0)*0.5;gl_Position=vec4(position,0.0,1.0);}'));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER,
        'precision highp float;varying vec2 uv;uniform sampler2D clip;uniform vec2 texel;void main(){float x=clamp(uv.x,texel.x*0.5,1.0-texel.x*0.5);float y=clamp(uv.y*0.5,texel.y*0.5,0.5-texel.y*0.5);vec3 c=texture2D(clip,vec2(x,0.5+y)).rgb;float a=texture2D(clip,vec2(x,y)).r;a=a<0.008?0.0:a;gl_FragColor=vec4(c*a,a);}'));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Foliage compositor unavailable');
      gl.useProgram(program);
      const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program,'position');
      gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.uniform1i(gl.getUniformLocation(program,'clip'),0);
      // Stay half a texel inside each half so color never bleeds into alpha.
      gl.uniform2f(gl.getUniformLocation(program,'texel'),1/video.videoWidth,1/video.videoHeight);
      gl.viewport(0,0,canvas.width,canvas.height);
      canvas.addEventListener('webglcontextlost', event => {event.preventDefault();fallback();});
      return () => {
        gl.disable(gl.BLEND); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      };
    }
    function nextFrame() {
      if (frame || !eligible() || video.paused) return;
      frame = supportsFrames ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
    }
    function draw() {
      frame = 0;
      if (!eligible() || video.readyState < 2) return;
      if (renderFrame()) notify();
      nextFrame();
    }
    function renderFrame() {
      if (!alphaChecked) {
        // A decoder without WebM alpha must never cover the scene with its matte.
        const probe = document.createElement('canvas');
        probe.width = probe.height = 1;
        const context = probe.getContext('2d', {willReadFrequently:true});
        context.drawImage(video, 0, 0, 1, 1, 0, 0, 1, 1);
        if (context.getImageData(0, 0, 1, 1).data[3] > 240) { usePacked(); return false; }
        alphaChecked = true;
      }
      try {
        if (!render) render = makeRenderer();
        render();
      } catch (_) { fallback(); return false; }
      if (video.dataset.foliageActive !== 'true') {
        video.dataset.foliageActive = 'true';
        canvas.dataset.foliageActive = 'true';
        video.dataset.playback = packed ? 'packed-alpha-loop' : 'transparent-native-loop';
      }
      video.dataset.frames = String(++frames);
      if (!hero && !target.classList.contains('is-foliage-ready')) target.classList.add('is-foliage-ready');
      return true;
    }
    function sync() {
      if (reduced.matches) {
        video.dataset.foliageActive = 'false';
        canvas.dataset.foliageActive = 'false';
        target.classList.remove('is-foliage-ready');
        notify();
      }
      if (!eligible()) { clearTimeout(heroDelay); heroDelay = undefined; stop(); return; }
      if (deferHero()) {
        // Let the hero fox present first. A bounded wait keeps foliage
        // independent if the fox video is slow or unavailable.
        heroDelay ??= setTimeout(() => { heroDelay = undefined; heroWarmed = true; sync(); }, 1100);
        return;
      }
      if (!video.hasAttribute('src')) {
        if (!selecting) selectSource().then(sync);
        return;
      }
      if (pending) return;
      if (video.paused) {
        pending = true;
        video.play().then(() => {
          if (!eligible()) stop(); else nextFrame();
        }).catch(() => {}).finally(() => { pending = false; });
      } else nextFrame();
    }
    addEventListener('veluwe:hero-prepare', ({detail}) => {
      if (reduced.matches) return;
      const rect = target.getBoundingClientRect();
      if (!hero && !visible && (Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)) < rect.height * .15) return;
      detail.waitUntil((async () => {
        await selectSource('auto');
        if (detail.signal.aborted) return;
        await detail.waitForVideo(video);
        if (detail.signal.aborted || reduced.matches) return;
        if (renderFrame()) return;
        if (failed) throw new Error('Could not prepare the foliage frame');
        await detail.waitForVideo(video);
        if (!detail.signal.aborted && !reduced.matches && !renderFrame()) throw new Error('Could not prepare the foliage fallback');
      })());
    });
    video.addEventListener('playing', nextFrame);
    video.addEventListener('error', usePacked);
    new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting && entry.intersectionRatio >= .15;
      sync();
    }, {threshold:[0,.15]}).observe(target);
    if (fox) new MutationObserver(sync).observe(fox, {attributes:true,attributeFilter:['data-fox-motion-ready']});
    controllers.push(sync);
  });

  const syncAll = () => controllers.forEach(sync => sync());
  new MutationObserver(syncAll).observe(root, {attributes:true,attributeFilter:['class','data-theme']});
  reduced.addEventListener('change', syncAll);
  document.addEventListener('visibilitychange', syncAll);
  addEventListener('veluwe:intro-complete', syncAll);
  addEventListener('veluwe:page-retired', () => { retired = true; syncAll(); });
  addEventListener('pagehide', () => { retired = true; syncAll(); });
  addEventListener('pageshow', () => { retired = false; syncAll(); });
})();
