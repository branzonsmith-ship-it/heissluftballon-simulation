// Ein festes Objektiv ab Korbhöhe. Jede Waldkante ruht in Weltkoordinaten.
// Die Bilder sind durchgehende Panoramen aus Midjourney.
(function(HB){
  'use strict';
  const {images:I,sim:S,tune:T,daylight}=HB.abq;
  const smooth=HB.abq.dusk.smooth;
  const sources=new Map();
  function buffer(w,h){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;return c;
  }
  function shader(name,paint) {
    if(sources.has(name))return sources.get(name);
    const img=I[name];if(!img?.ready)return null;
    // Die Projektion im Zwischenspeicher folgt der Ausgabedichte. Auch
    // auf kleinen Geräten bleibt die Quelldatei unverändert verfügbar.
    const w=Math.min(img.width,Math.max(2048,Math.min(4096,Math.ceil(Math.max(innerWidth,innerHeight*1.6)*Math.min(devicePixelRatio,2)*1.48))));
    const plate=buffer(w,Math.round(w*img.height/img.width)),p=plate.getContext('2d',{willReadFrequently:true});
    p.imageSmoothingQuality='high';p.drawImage(img,0,0,w,plate.height);
    paint(p,plate.width,plate.height);
    // Die Lichtwerte steuern den gleichen Farbraum für Wiese und Wald.
    // Eine sonnenbeschienene Lichtung bleibt von den tiefen Schatten getrennt.
    const meadow=name==='glade'||name==='pasture',far=name==='tuebingen';
    const palette=meadow?
      ['02090a','09130d','102314','222f11','4c580b','758109','9b9e0f','b3ae13','c4bf15','d4c919','e3d12a','f1d83b','f9e664','ffe98a','fff4a8','fff9be','fffbe1']:
      far?['081122','091628','112338','132e44','1e3952','274766','32597d','47658a','4a7094','5981a3','6590b5','779cc0','94bad8','9cc8ee','a9d2f3','afd6f7','cfe5fb']:
      ['020408','03080c','050f13','08181a','0c1e1b','162b1c','24351a','3a4118','5d5318','89601a','b77819','d78014','f59a27','ffbb58','ffda74','fff4aa','ffffd8'];
    const lut=palette.map(v=>[0,2,4].map(i=>parseInt(v.slice(i,i+2),16)));
    const map=Array.from({length:256},(_,i)=>lut[i>>4].map((s,j)=>s+(lut[(i>>4)+1][j]-s)*(i%16)/16));
    const film=p.getImageData(0,0,w,plate.height),data=film.data;
    const strength=meadow?.84:name==='fir'?.11:far?.69:.89;
    for(let i=0;i<data.length;i+=4){
      if(!data[i+3])continue;
      const col=map[(data[i]*5+data[i+1]*9+data[i+2]*2)>>4];
      for(let j=0;j<3;j++)data[i+j]+=strength*(col[j]-data[i+j]);
    }
    p.putImageData(film,0,0);
    sources.set(name,plate);return plate;
  }
  // Unter dem hellen Himmel bleiben die Zwischenräume im Blattwerk
  // durchsichtig. Die Krone wirft ihren eigenen Schatten in die Senke.
  function crowns(){
    return shader('beech',(p,w,h)=>{
      const rows=Math.floor(.195*h),im=p.getImageData(0,0,w,rows),d=im.data;
      for(let i=0;i<d.length;i+=4){
        const l=Math.min(d[i],d[i+1],d[i+2]+9);
        d[i+3]=255*smooth((211-l)/115);
      }
      p.putImageData(im,0,0);
    });
  }
  function belt(name,points,soft=.015){
    return shader(name,(p,w,h)=>{
      p.globalCompositeOperation='destination-in';
      p.beginPath();p.moveTo(-w*.1,h*1.1);p.lineTo(-w*.1,points[0]*h);
      for(let i=0;i<points.length;i++)p.lineTo(i*w/(points.length-1),points[i]*h);
      p.lineTo(1.1*w,points.at(-1)*h);p.lineTo(w*1.1,h*1.1);p.closePath();
      p.filter='blur('+Math.round(soft*h)+'px)';p.fill();
    });
  }
  const stands=new WeakMap();
  function grove(L,q,i){
    if(stands.has(q))return stands.get(q);
    const trees=crowns();if(!trees)return null;
    // UV-Projektion auf die Kollisionsfläche. Einmal pro Waldstück,
    // ohne wiederholte Baum-Sprites und ohne Stufen beim Zoom.
    const w=Math.min(trees.width,Math.floor(Math.sqrt(15200000/(trees.height/trees.width+q.h/(q.r*2))))),h=Math.round(w*trees.height/trees.width),scale=w/(2*q.r);
    const lip=Math.round(q.h*scale);
    const depth=lip+h;
    const stand=buffer(w,depth),p=stand.getContext('2d');
    for(let n=0;n<w;n++){
      const u=n/w,wx=q.x+(u*2-1)*q.r;
      const roof=S.terrain(L,wx);
      const fade=smooth(Math.min(u,1-u)*30);
      const col=Math.floor((i?1-u:u)*(trees.width-1));
      const head=lip-roof*scale;
      p.globalAlpha=fade;
      p.drawImage(trees,col,0,1,trees.height,n,head-h*.053,1,Math.max(h*1.05,depth-head+h*.1));
    }
    const shade=p.createLinearGradient(0,0,0,lip+h);
    shade.addColorStop(0,'#1c2a2800');shade.addColorStop(.64,'#070e1a91');shade.addColorStop(1,'#071024');
    p.globalCompositeOperation='source-atop';p.globalAlpha=1;p.fillStyle=shade;p.fillRect(0,0,w,lip+h);
    const r={stand,width:2*q.r,height:stand.height/scale};
    stands.set(q,r);return r;
  }
  function createScene(canvas,def){
    const c=canvas.getContext('2d'),L=def.area,neckar=L.pass==='grove';
    const light=daylight.at(def,0,{...T.light,run:neckar?1.86:3.3,cast:neckar?.45:.61,warmth:neckar?.89:1.04});
    let W,H,k,X,A,ground,horizon;
    const mid=L.field.x0*.6;
    const grain=buffer(227,227),ctx=grain.getContext('2d'),im=ctx.createImageData(227,227);
    const noise=HB.abq.paper.rng(751);
    for(let i=0;i<im.data.length;i+=4) {
      im.data[i]=im.data[i+1]=im.data[i+2]=Math.floor(noise()*255);
      im.data[i+3]=255;
    }
    ctx.putImageData(im,0,0);
    const emulsion=c.createPattern(grain,'repeat');
    const px=(u,d=1)=>W*.5+(u-X)*k*d;
    const py=(base,d)=>H*base+(ground-H*.757)*d;
    function gradient(y0,y1,...colors){
      const gr=c.createLinearGradient(0,y0,0,y1);
      colors.forEach((v,i)=>gr.addColorStop(i/(colors.length-1),v));return gr;
    }
    // Ein weiter Bildwinkel deckt den gesamten Flugraum einschließlich
    // der Umkehrströmung ab. Der Bildausschnitt bleibt frei beweglich.
    function vista(img,d,span,v,anchor,dx=0){
      if(!img?.width)return;
      const w=Math.max(W*span,H*2.15,W+k*d*(L.world.x1-L.world.x0+145)),h=w*img.height/img.width;
      const center=(L.world.x0+L.world.x1)/2;
      const x=px(center,d)-w*.5+w*dx,top=py(v,d)-h*anchor;
      if(d<.05 && top>0)c.drawImage(img,0,0,img.width,3,x,0,w,top+.5);
      c.drawImage(img,x,top,w,h);
      if(top+h<H)c.drawImage(img,0,img.height-3,img.width,3,x,top+h-.6,w,H-(top+h)+1);
    }
    function distant(){
      const far=neckar?shader('tuebingen',()=>{}):I.bhutan;
      c.fillStyle=neckar?'#dfdbbd':'#fdaa54';c.fillRect(0,0,W,H);
      horizon=py(neckar?.487:.465,.027);
      if(far?.width)vista(far,.027,neckar?1.21:1.15,neckar?.473:.466,neckar?.523:.51,0);
      const wash=neckar?['#1649ae','#1267cd','#1f83e0','#428ee0f3','#6dadf181']:
        ['#082b66','#234791c9','#444d8777','#ffab5d00'];
      c.fillStyle=gradient(0,horizon*1.03,...wash);c.fillRect(0,0,W,horizon*1.04);
      if(!neckar){
        const side=belt('fir',[.529,.562,.64,.656,.719,.748,.764,.761,.774,.74,.711,.746,.822,.86,.92,.987,1,1,1],.012);
        vista(side,.128,1.4,.616,.78);
      }
    }
    function tile(img,d,span,y,height,anchor=0){
      if(!img?.width || y>H)return;
      const w=span*k*d,h=Math.max(height*k*d,H*.48);
      const left=px(anchor,d)-w*.5;
      for(let i=Math.floor(-left/w);left+w*i<W;i++){
        c.save();c.translate(left+w*i+(i%2?w:0),y);
        if(i%2)c.scale(-1,1);
        c.drawImage(img,0,0,w+.55,h);
        if(y+h<H)c.drawImage(img,0,img.height-2,img.width,2,0,h-.6,w,H-y-h+1);
        c.restore();
      }
    }
    function meadow(){
      const reach=neckar?410:610;
      const forest=crowns();
      // Der Waldrand hebt sich in zwei Entfernungen von der Wiese ab.
      c.save();c.globalAlpha=.81;tile(forest,.29,reach*3.42,py(.585,.29),reach*.6,mid);
      c.restore();
      tile(forest,.56,reach*2.7,py(.631,.56),reach*.42,mid-170);
      const floor=neckar?'glade':'pasture';
      const grass=shader(floor,(p,w,h)=>{
        p.globalCompositeOperation='destination-in';
        const g=p.createLinearGradient(0,0,0,h);
        g.addColorStop(0,'#0000');g.addColorStop(.128,'#0000');g.addColorStop(.186,'#000');g.addColorStop(1,'#000');
        p.fillStyle=g;p.fillRect(0,0,w,h);
      });
      const top=ground-.141*H;
      tile(grass,1,reach,top,reach*.25,16);
      c.save();
      for(const [i,q] of L.hills.entries()){
        const a=px(q.x-q.r),b=px(q.x+q.r);
        if(a>W+q.h*k||b<0||ground-q.h*k>H+30)continue;
        const r=grove(L,q,i);if(!r)continue;
        const shadow=c.createLinearGradient(a-k*q.h,0,b,0);
        shadow.addColorStop(0,'#14223e00');shadow.addColorStop(.27,'#0e1229a3');shadow.addColorStop(.86,'#0a1a327d');shadow.addColorStop(1,'#07112200');
        c.fillStyle=shadow;c.beginPath();c.ellipse((a+b-q.h*k)*.5,ground,((b-a)+q.h*k)*.5,k*5,-.025,0,Math.PI*2);c.fill();
        c.drawImage(r.stand,a,ground-q.h*k,r.width*k,r.height*k);
      }
      c.restore();
    }
    function draw(w,h){
      W=w;H=h;ground=H*.5+A*k;
      c.save();distant();meadow();
      c.globalCompositeOperation='soft-light';
      c.fillStyle=gradient(H*.2,H*1.04,...(neckar?['#2d6bcc29','#d38f4f28','#05201d68']:['#d678523e','#e7782761','#40153768']));
      c.fillRect(0,0,W,H);c.restore();
    }
    function drawFront(){
      const near=py(.837,1.26),width=neckar?285:410;
      c.save();
      if(near<H)tile(crowns(),1.26,width,near,width*.31,mid-94);
      c.fillStyle=gradient(near,H,'#15193100','#0a10258f','#050c1ce0');if(near<H)c.fillRect(0,near,W,H-near);
      c.globalAlpha=.055;c.fillStyle=emulsion;c.fillRect(0,0,W,H);c.restore();
    }
    return {light,get horizon(){return horizon;},setTime(s){light.t=s;},
      setCamera(x,a,z){X=x;A=a;k=z;},setRiver(){},update(){},draw,drawFront};
  }
  HB.abq.woodland={createScene};
})(globalThis.HB);
