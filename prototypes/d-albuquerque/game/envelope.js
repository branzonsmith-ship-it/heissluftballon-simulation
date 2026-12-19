// Hülle aus räumlichen Stoffbahnen. Ein kleiner CPU-Rasterizer mit Tiefenpuffer
// hält die Einzeldatei auch ohne WebGL spielbar. Einheiten des Modells in Metern.
(function(HB) {
  'use strict';
  const T=HB.abq.tune,K=T.envelope3d,H=T.world.envelope;
  const N=K.gores*K.segments, rows=K.rows, px=K.pixels, scale=px/K.extent;
  const TAU=Math.PI*2;
  const cubic=(a,b,c,d,t)=>a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3;
  function geometry(volume) {
    // Die Zeltbahnen treffen sich an tieferen Nähten. Das Volumen ergibt sich
    // aus polygonalen Kegelstümpfen. Der Radialmaßstab passt zur Simulation.
    const rings=[];
    for(let i=0;i<=rows;i++) {
      const t=i/rows*2, u=Math.max(0,t-1);
      const h=t<1?cubic(K.mouth,7,10,K.middle,t):cubic(K.middle,20,H,H,u);
      const r=t<1?cubic(K.neck,3.8,K.shoulder,K.shoulder,t):cubic(K.shoulder,K.shoulder,K.control,0,u);
      rings.push({h,r});
    }
    const lobe=j=>1-K.seam*(1-Math.sin(Math.PI*(j%K.segments)/K.segments));
    let area=0,raw=0;
    for(let j=0;j<N;j++)area+=.5*lobe(j)*lobe(j+1)*Math.sin(TAU/N);
    for(let i=1;i<=rows;i++) {
      const a=rings[i-1],b=rings[i];
      raw+=(b.h-a.h)*(a.r**2+a.r*b.r+b.r**2)*area/3;
    }
    const factor=Math.sqrt(volume/raw),points=[];
    for(let i=0;i<=rows;i++)for(let j=0;j<N;j++) {
      const {r,h}=rings[i], a=j*TAU/N, rad=r*factor*lobe(j);
      points.push({x:rad*Math.sin(a),y:h,z:rad*Math.cos(a),
        seam:(j%K.segments?1:1-K.stitch)*(i%K.course?1:.91),
        glow:Math.exp(-(((h-K.mouth)/K.cap)**2)), sx:0,sy:0,sz:0,light:0});
    }
    function at(i,j) {return points[i*N+(j+N)%N];}
    for(let i=0;i<=rows;i++)for(let j=0;j<N;j++) {
      const v=at(i,j), l=at(i,j-1), r=at(i,j+1), b=at(Math.max(i-1,0),j), t=at(Math.min(i+1,rows),j);
      if(i===rows){v.nx=0;v.ny=1;v.nz=0;continue;}
      const dx=r.x-l.x,dz=r.z-l.z,dy=t.y-b.y;
      const x=-dz*dy, y=dz*(t.x-b.x)-dx*(t.z-b.z), z=dx*dy, len=Math.hypot(x,y,z);
      v.nx=x/len; v.ny=y/len; v.nz=z/len;
    }
    return {points,rings,area,factor,volume,at};
  }
  let mesh,canvas,ctx,buffer,depth,prior='';
  function init(volume) {
    mesh=geometry(volume);
    canvas=document.createElement('canvas');
    canvas.width=canvas.height=px;
    ctx=canvas.getContext('2d');
    buffer=ctx.createImageData(px,px); depth=new Float32Array(px*px);
    prior='';
  }
  function triangle(a,b,c,rgb) {
    const ux=b.sx-a.sx,uy=b.sy-a.sy,vx=c.sx-a.sx,vy=c.sy-a.sy;
    const determinant=ux*vy-uy*vx;
    if(determinant>=-1e-6)return;
    const x0=Math.max(0,Math.floor(Math.min(a.sx,b.sx,c.sx)));
    const x1=Math.min(px-1,Math.ceil(Math.max(a.sx,b.sx,c.sx)));
    const y0=Math.max(0,Math.floor(Math.min(a.sy,b.sy,c.sy)));
    const y1=Math.min(px-1,Math.ceil(Math.max(a.sy,b.sy,c.sy)));
    const data=buffer.data;
    const inv=1/determinant;
    for(let y=y0;y<=y1;y++) {
      const yp=y+.5-a.sy;
      for(let x=x0;x<=x1;x++) {
        const xp=x+.5-a.sx;
        const u=(xp*vy-yp*vx)*inv, v=(yp*ux-xp*uy)*inv, w=1-u-v;
        if(u<-.00001 || v<-.00001 || w<-.00001)continue;
        const index=y*px+x, z=a.sz*w+b.sz*u+c.sz*v;
        if(z<depth[index])continue;
        depth[index]=z;
        const light=w*a.light+u*b.light+v*c.light;
        const heat=(w*a.heat+u*b.heat+v*c.heat)*(.27+.73*rgb[0]/255);
        const bounce=(w*a.rim+u*b.rim+v*c.rim);
        const p=index*4;
        data[p]=rgb[0]*light+heat*307+bounce*14;
        data[p+1]=rgb[1]*light+heat*149+bounce*18;
        data[p+2]=rgb[2]*light+heat*40+bounce*27;
        data[p+3]=255;
      }
    }
  }
  function render(volume,yaw,pitch,glow,sun,altitude=0) {
    if(!mesh || volume!==mesh.volume)init(volume);
    yaw=Math.round(yaw/K.angleStep)*K.angleStep;
    pitch=Math.round(pitch/K.angleStep)*K.angleStep;
    glow=Math.round(glow*K.lightStep)/K.lightStep;
    const run=Math.round(sun.run*K.lightPrecision)/K.lightPrecision;
    const edgeHeight=Math.round(Math.max(-T.daylight.penumbra,Math.min(H+T.daylight.penumbra,(sun.edge??-T.daylight.penumbra)-altitude)));
    const id=[yaw,pitch,glow,run,sun.warmth,sun.side,edgeHeight].join(',');
    if(id===prior)return canvas;
    prior=id;
    buffer.data.fill(0);depth.fill(-Infinity);
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const inv=1/Math.hypot(1,run,K.inner);
    const radial=1+glow*K.pressure;
    for(const v of mesh.points) {
      const x=(v.x*ca+v.z*sa)*radial, z=(v.z*ca-v.x*sa)*radial, h=v.y-K.middle;
      v.sx=px*.5+x*scale;
      v.sy=(K.margin+H-K.middle-h*cp+z*sp)*scale;
      v.sz=z*cp+h*sp;
      const nx=v.nx*ca+v.nz*sa, nz=v.nz*ca-v.nx*sa;
      // Der Scheitel tritt vor der Mündung aus dem Schatten des Bergrückens.
      const direct=Math.min(1,Math.max(0,.5+(v.y-edgeHeight)/T.daylight.penumbra));
      const light=(nx*sun.side*run+v.ny-nz*K.inner)*inv;
      const edge=1-Math.abs(nz*cp+v.ny*sp);
      const transmitted=K.transmission*direct*Math.max(0,.57+nx*sun.side*.55)*sun.warmth;
      // Vor Sonnenaufgang streut die helle Himmelsseite Licht auf die äußeren Bahnen.
      const openSky=(1-direct)*(K.dawnRim*edge**K.rimPower+K.reflected)*Math.max(0,nx*sun.side);
      v.light=(K.sky+K.fill*(1-direct)*(.46+.42*v.ny)+openSky+transmitted+direct*Math.max(0,light)*K.sunGain)*v.seam;
      v.rim=(1-direct)*K.fill+.24+.72*edge*edge+Math.max(0,-v.ny)*K.haze;
      v.heat=v.glow*glow*K.flare*(.15+.85*sun.warmth)*v.seam;
    }
    for(let j=0;j<N;j++) {
      const rgb=K.colors[K.panels[Math.floor(j/K.segments)%K.panels.length]];
      let a=mesh.at(0,j),b=mesh.at(0,j+1);
      for(let i=1;i<=rows;i++) {
        const c=mesh.at(i,j),d=mesh.at(i,j+1);
        triangle(a,b,c,rgb);triangle(b,d,c,rgb);
        a=c;b=d;
      }
    }
    ctx.putImageData(buffer,0,0);
    return canvas;
  }
  function shape(volume) {
    if(!mesh || volume!==mesh.volume)init(volume);
    return mesh;
  }
  HB.abq.envelope={geometry,render,shape};
})(globalThis.HB);
