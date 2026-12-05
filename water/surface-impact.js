/* Quiet painted-water refraction for devices without a working WebGL surface.
   Reuse the current day/night painting; never draw a decorative outline ring. */
(() => {
  'use strict';
  class PondSurfaceImpact {
    constructor(canvas, motionAllowed) {
      this.canvas=canvas;this.context=canvas.getContext('2d');
      this.motionAllowed=motionAllowed;this.impacts=[];this.frame=0;this.last=0;
      this.render=this.render.bind(this);
    }
    reset(image, day, cover, rect) {
      this.clear();
      this.paint=null;
      if(!this.context||!image?.naturalWidth||!day?.naturalWidth)return;
      const scale=Math.min(1,640/rect.width,900/rect.height);
      const width=Math.max(2,Math.round(rect.width*scale)),height=Math.max(2,Math.round(rect.height*scale));
      this.canvas.width=width;this.canvas.height=height;
      const sample=document.createElement('canvas');sample.width=width;sample.height=height;
      const context=sample.getContext('2d',{willReadFrequently:true});
      const sampleImage=source=>{
        const sw=source.naturalWidth*cover[0],sh=source.naturalHeight*cover[1];
        context.drawImage(source,(source.naturalWidth-sw)/2,(source.naturalHeight-sh)/2,sw,sh,0,0,width,height);
        return context.getImageData(0,0,width,height).data;
      };
      try{
        this.paint=sampleImage(image);const mask=sampleImage(day);
        this.water=new Float32Array(width*height);
        for(let i=0;i<this.water.length;i++){
          const p=i*4;
          this.water[i]=Math.max(0,Math.min(1,(mask[p+2]-mask[p]-12)/22))*Math.max(0,Math.min(1,(mask[p+2]-mask[p+1]+6)/14));
        }
        this.output=this.context.createImageData(width,height);
        this.scale=scale;this.width=width;this.height=height;
      }catch(_){this.paint=null;}
    }
    add(x,y,strength) {
      if(!this.paint||!this.motionAllowed())return;
      const now=performance.now();
      this.impacts.push({x:x*this.width,y:y*this.height,time:now,strength:Math.min(1,strength/.025),phase:x*13+y*7});
      // Bound CPU work even when the tree releases several leaves together.
      if(this.impacts.length>4)this.impacts.shift();
      if(!this.frame)this.frame=requestAnimationFrame(this.render);
    }
    clear() {
      if(this.frame)cancelAnimationFrame(this.frame);
      this.frame=0;this.last=0;this.impacts.length=0;
      this.context?.clearRect(0,0,this.canvas.width,this.canvas.height);
    }
    destroy() {
      this.clear();this.paint=this.water=this.output=null;this.canvas.remove();
    }
    render(now) {
      this.frame=0;
      if(!this.motionAllowed()){this.clear();return;}
      this.impacts=this.impacts.filter(impact=>now-impact.time<2200);
      if(!this.impacts.length){this.clear();return;}
      // A short, local 30fps disturbance leaves the static art at native clarity.
      if(now-this.last<1000/30){this.frame=requestAnimationFrame(this.render);return;}
      this.last=now;
      const {width,height,scale,paint,water}=this,out=this.output.data;
      out.fill(0);
      for(const impact of this.impacts){
        const age=(now-impact.time)/1000,radius=(5+age*30)*scale;
        const fade=Math.sin(Math.min(1,age/.12)*Math.PI/2)*Math.pow(Math.max(0,1-age/2.2),1.7)*impact.strength;
        const reach=radius+16*scale;
        const left=Math.max(0,Math.floor(impact.x-reach)),right=Math.min(width-1,Math.ceil(impact.x+reach));
        const top=Math.max(0,Math.floor(impact.y-reach/1.5)),bottom=Math.min(height-1,Math.ceil(impact.y+reach/1.5));
        for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
          const index=y*width+x;if(water[index]<.02)continue;
          const dx=x-impact.x,dy=(y-impact.y)*1.5,distance=Math.hypot(dx,dy);
          const angle=Math.atan2(dy,dx),front=distance-radius-(1.4*Math.sin(angle*3+impact.phase)+.8*Math.sin(angle*5-age))*scale;
          const envelope=Math.exp(-front*front/(28*scale*scale))*fade*water[index];
          if(envelope<.01)continue;
          const wave=Math.sin(front/(3.2*scale));
          const displacement=wave*envelope*1.9*scale;
          const sx=Math.max(0,Math.min(width-1.001,x+dx/Math.max(1,distance)*displacement));
          const sy=Math.max(0,Math.min(height-1.001,y+dy/Math.max(1,distance)*displacement/1.5));
          const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,p=index*4;
          const a=(iy*width+ix)*4,b=a+4,c=a+width*4,d=c+4;
          for(let channel=0;channel<3;channel++){
            const upper=paint[a+channel]*(1-fx)+paint[b+channel]*fx;
            const lower=paint[c+channel]*(1-fx)+paint[d+channel]*fx;
            out[p+channel]=upper*(1-fy)+lower*fy+wave*envelope*2;
          }
          out[p+3]=Math.max(out[p+3],Math.min(180,envelope*210));
        }
      }
      this.context.putImageData(this.output,0,0);
      this.frame=requestAnimationFrame(this.render);
    }
  }
  window.VeluwePondSurfaceImpact=PondSurfaceImpact;
})();
