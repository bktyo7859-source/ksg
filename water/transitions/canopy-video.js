(() => {
  'use strict';
  const target = document.querySelector('[data-canopy-loop]');
  if (!target) return;
  const video = target.querySelector('video');
  const canvas = target.querySelector('canvas');
  const root = document.documentElement;
  const reduced = (window.veluweMotion?.query || matchMedia('(prefers-reduced-motion: reduce)'));
  const videoFrames = 'requestVideoFrameCallback' in video;
  let visible = false, near = false, retired = false, failed = false;
  let packed = false, checked = false, pending = false, frame = 0, render;
  let lastTime = -1, intro = root.classList.contains('is-intro-loading');
  video.muted = true;
  video.loop = true;
  const eligible = () => visible && !retired && !failed && !document.hidden && !reduced.matches && !intro;

  function stop() {
    if (frame) {
      if (videoFrames) video.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
      frame = 0;
    }
    video.pause();
  }
  function fallback() {
    failed = true;
    stop();
    target.dataset.loopReady = 'false';
    target.dataset.loopPlayback = 'still';
  }
  function usePacked() {
    if (packed || render) {fallback();return;}
    stop();
    packed = checked = true;
    pending = false;
    video.src = video.dataset.packedSrc;
    video.load();
    sync();
  }
  function renderer() {
    if (!packed) {
      const context = canvas.getContext('2d');
      return () => {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
      };
    }
    // A hardware-decoded MP4 carries premultiplied color above its alpha mask.
    const gl = canvas.getContext('webgl', {alpha:true, premultipliedAlpha:true,
      preserveDrawingBuffer:true, antialias:false, depth:false, stencil:false, powerPreference:'low-power'});
    if (!gl) throw new Error('Canopy renderer unavailable');
    function shader(type, source) {
      const item = gl.createShader(type);
      gl.shaderSource(item, source);gl.compileShader(item);
      if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) throw new Error('Canopy shader unavailable');
      return item;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER,
      'attribute vec2 position;varying vec2 uv;void main(){uv=(position+1.0)*0.5;gl_Position=vec4(position,0.0,1.0);}'));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER,
      'precision highp float;varying vec2 uv;uniform sampler2D clip;uniform vec2 texel;void main(){float x=clamp(uv.x,texel.x*.5,1.0-texel.x*.5);float y=clamp(uv.y*.5,texel.y*.5,.5-texel.y*.5);float a=texture2D(clip,vec2(x,y)).r;vec3 c=texture2D(clip,vec2(x,.5+y)).rgb;gl_FragColor=a<.012?vec4(0.0):vec4(min(c,vec3(a)),a);}'));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Canopy program unavailable');
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.uniform1i(gl.getUniformLocation(program, 'clip'), 0);
    gl.uniform2f(gl.getUniformLocation(program, 'texel'), 1/video.videoWidth, 1/video.videoHeight);
    gl.viewport(0, 0, canvas.width, canvas.height);
    canvas.addEventListener('webglcontextlost', event => {event.preventDefault();fallback();});
    return () => {
      gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }
  function next() {
    if (!frame && eligible() && !video.paused)
      frame = videoFrames ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
  }
  function draw() {
    frame = 0;
    if (!eligible()) return;
    // Retain the painted frame during the decoder's loop seek.
    if (video.readyState < 2 || video.currentTime === lastTime) {next();return;}
    if (!checked) {
      const probe = document.createElement('canvas');probe.width = probe.height = 1;
      const context = probe.getContext('2d', {willReadFrequently:true});
      context.drawImage(video, 0, 0, 1, 1, 0, 0, 1, 1);
      if (context.getImageData(0,0,1,1).data[3] > 240) {usePacked();return;}
      checked = true;
    }
    try {
      if (!render) render = renderer();
      render();lastTime = video.currentTime;
      if (target.dataset.loopReady !== 'true') {
        target.dataset.loopReady = 'true';
        target.dataset.loopPlayback = packed ? 'packed-alpha' : 'native-alpha';
      }
    } catch (_) {fallback();return;}
    next();
  }
  function sync() {
    if (reduced.matches) target.dataset.loopReady = 'false';
    if ((near || visible) && !failed && !retired && !reduced.matches && !video.hasAttribute('src')) {
      video.preload = 'auto';video.src = video.dataset.alphaSrc;video.load();
    }
    if (!eligible()) {stop();return;}
    if (pending) return;
    if (!video.paused) {next();return;}
    pending = true;
    video.play().then(() => {if (eligible()) next();else stop();})
      .catch(error => {if (eligible() && error.name !== 'AbortError') fallback();}).finally(() => {pending = false;});
  }
  video.addEventListener('playing', next);
  video.addEventListener('error', usePacked);
  new IntersectionObserver(entries => {near = entries[0].isIntersecting;sync();}, {rootMargin:'350px'}).observe(target);
  new IntersectionObserver(entries => {visible = entries[0].isIntersecting;sync();}, {threshold:.01}).observe(target);
  new MutationObserver(() => {
    const nextIntro = root.classList.contains('is-intro-loading');
    if (nextIntro !== intro) {intro = nextIntro;sync();}
  }).observe(root, {attributes:true, attributeFilter:['class']});
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  addEventListener('veluwe:page-retired', () => {retired = true;sync();});
  addEventListener('pagehide', () => {retired = true;sync();});
  addEventListener('pageshow', () => {retired = false;sync();});
})();
