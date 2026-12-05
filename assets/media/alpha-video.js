/* Decode colour + alpha from ordinary H.264 on every browser, including iOS.
 * A single GPU context serves all layers; each keeps its own transparent frame. */
(() => {
  'use strict';
  if (window.VeluweAlphaVideo) return;
  let compositor;
  function renderer() {
    if (compositor) return compositor;
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false,depth:false,stencil:false});
    if(!gl)throw new Error('Transparent video compositor unavailable.');
    const shader=(type,code)=>{const value=gl.createShader(type);gl.shaderSource(value,code);gl.compileShader(value);if(!gl.getShaderParameter(value,gl.COMPILE_STATUS))throw new Error('Video shader unavailable.');return value;};
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 position;varying vec2 uv;void main(){uv=(position+1.0)*.5;gl_Position=vec4(position,0.,1.);}'));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision highp float;varying vec2 uv;uniform sampler2D clip;uniform vec2 texel;void main(){float x=clamp(uv.x,texel.x*.5,1.-texel.x*.5);float y=clamp(uv.y*.5,texel.y*.5,.5-texel.y*.5);float a=texture2D(clip,vec2(x,y)).r;vec3 c=texture2D(clip,vec2(x,.5+y)).rgb;gl_FragColor=a<.008?vec4(0.):vec4(c*a,a);}'));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Video compositor unavailable.');
    gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const parameter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,parameter,gl.LINEAR);
    for(const parameter of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,parameter,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.uniform1i(gl.getUniformLocation(program,'clip'),0);
    const texel=gl.getUniformLocation(program,'texel');
    let videoWidth=0,videoHeight=0;
    gl.clearColor(0,0,0,0);
    compositor=(video,output,context)=>{
      if(gl.isContextLost())throw new Error('Video compositor interrupted.');
      if(canvas.width!==output.width||canvas.height!==output.height){
        canvas.width=output.width;
        canvas.height=output.height;
        gl.viewport(0,0,canvas.width,canvas.height);
      }
      if(video.videoWidth!==videoWidth||video.videoHeight!==videoHeight){
        videoWidth=video.videoWidth;
        videoHeight=video.videoHeight;
        gl.uniform2f(texel,1/videoWidth,1/videoHeight);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      context.clearRect(0,0,output.width,output.height);context.drawImage(canvas,0,0);
    };
    canvas.addEventListener('webglcontextrestored',()=>{compositor=null;});
    canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
    return compositor;
  }
  class AlphaVideo {
    constructor(video,{source,width,height,overlay=false,poster=video.poster}={}) {
      this.video=video;this.sourceURL=source;this.frames=0;this.frame=0;this.automatic=true;
      this.canvas=document.createElement('canvas');this.canvas.width=width;this.canvas.height=height;
      this.context=this.canvas.getContext('2d');this.overlay=overlay;
      this.canvas.setAttribute('aria-hidden','true');this.canvas.dataset.alphaVideo='packed';
      video.dataset.alphaVideo='packed';video.muted=true;video.defaultMuted=true;video.playsInline=true;
      video.setAttribute('playsinline','');video.setAttribute('webkit-playsinline','');
      if(overlay){
        this.canvas.className=video.className+' alpha-video-canvas';video.after(this.canvas);
        this.styles=new MutationObserver(()=>this.syncStyle());
        this.styles.observe(video,{attributes:true,attributeFilter:['class','style','data-positioned']});
        this.syncStyle();
        if(poster){const image=new Image();image.onload=()=>{if(!this.frames)this.context.drawImage(image,0,0,width,height);};image.src=poster;}
        video.addEventListener('playing',()=>this.watch());video.addEventListener('pause',()=>this.cancel());
        video.addEventListener('seeked',()=>{if(this.automatic)this.draw();});
        video.addEventListener('ended',()=>{if(this.automatic)this.draw();this.cancel();});
      }
      if(video.hasAttribute('src'))video.src=source;else video.dataset.src=source;
      window.addEventListener('veluwe:page-retired',()=>{this.cancel();this.styles?.disconnect();},{once:true});
    }
    syncStyle(){
      this.canvas.className=this.video.className+' alpha-video-canvas';
      this.canvas.style.cssText=this.video.style.cssText;
      this.canvas.style.removeProperty('visibility');
      this.canvas.dataset.positioned=this.video.dataset.positioned||'false';
      if(this.video.style.getPropertyValue('visibility')!=='hidden')this.video.style.setProperty('visibility','hidden','important');
    }
    draw(){
      if(this.video.readyState<2)return this.canvas;
      try {
        renderer()(this.video,this.canvas,this.context);
        this.canvas.dataset.frames=String(++this.frames);
        if(this.video.dataset.playback!=='packed-alpha-loop')this.video.dataset.playback='packed-alpha-loop';
      } catch(error) {
        this.video.dataset.playback='transparent-frame-fallback';
      }
      return this.canvas;
    }
    cancel(){if(!this.frame)return;if(this.video.cancelVideoFrameCallback)this.video.cancelVideoFrameCallback(this.frame);else cancelAnimationFrame(this.frame);this.frame=0;}
    setAutomatic(enabled){
      this.automatic=enabled;
      if(enabled)this.watch();else this.cancel();
    }
    watch(){
      if(!this.automatic||this.frame||this.video.paused||document.hidden)return;
      this.draw();
      const next=()=>{this.frame=0;this.watch();};
      this.frame=this.video.requestVideoFrameCallback?this.video.requestVideoFrameCallback(next):requestAnimationFrame(next);
    }
  }
  window.VeluweAlphaVideo=AlphaVideo;
})();
