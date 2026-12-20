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
    const w=Math.min(img.width,Math.floor(Math.sqrt(16000000*img.width/img.height)));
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
    const strength=meadow?(name==='pasture'?.83:.28):name==='fir'?.11:far?.69:name==='beech'?.84:.08;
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
  function leaves(id){
    return shader(id,(p,w,h)=>{
      const rows=Math.floor(.52*h),im=p.getImageData(0,0,w,rows),d=im.data;
      for(let i=0;i<d.length;i+=4){
        const l=Math.min(d[i],d[i+1],d[i+2]+4);
        const a=smooth((192-l)/110);
        d[i+3]=255*a;
        if(a>0 && a<1)for(let k=0;k<3;k++)d[i+k]*=.52+.48*a;
      }
      p.putImageData(im,0,0);
    });
  }
  // Ein Tannenhang ist im Gegenlicht der linken Bildhälfte zu sehen.
  // Nur der beleuchtete Himmel zwischen den Nadeln lässt Licht durch.
  function fir(){
    if(sources.has('spruce'))return sources.get('spruce');
    if(!I.bhutan?.ready)return null;
    const w=1980,h=1670,t=buffer(w,h),p=t.getContext('2d',{willReadFrequently:true});
    p.drawImage(I.bhutan,0,0,I.bhutan.width*.258,I.bhutan.width*.258*h/w,0,0,w,h);
    const im=p.getImageData(0,0,w,h),d=im.data;
    for(let i=0;i<d.length;i+=4){
      const a=smooth((183-d[i])/138);
      d[i+3]=a*255;
      d[i]=3+d[i]*.062;d[i+1]=7+d[i+1]*.168;d[i+2]=10+d[i+2]*.225;
    }
    p.putImageData(im,0,0);
    sources.set('spruce',t);return t;
  }
  // Kleine Gruppen stehen aufrecht. Ein durchgehender, ungestreckter
  // Waldhang verbindet die Baumkronen mit dem Schatten auf der Wiese.
  const stands=new WeakMap();
  function grove(L,q,i){
    if(stands.has(q))return stands.get(q);
    const pine=q.kind==='fir',trees=pine?fir():leaves(i?'autumn':'alder');
    if(!trees)return null;
    const seed=HB.abq.paper.rng(pine?771+i:1524+i);
    const width=q.r*2,scale=Math.min(9,3900/width),skirt=pine?54:37;
    const w=Math.ceil(width*scale),height=q.h+skirt+5,h=Math.ceil(height*scale);
    const stand=buffer(w,h),p=stand.getContext('2d');
    const lip=q.h+5,roof=u=>lip-S.terrain(L,q.x-q.r+Math.max(0,Math.min(width,u)));
    p.scale(scale,scale);
    p.save();p.beginPath();p.moveTo(0,height);
    for(let u=0;u<=width;u+=1)p.lineTo(u,roof(u)+(pine?5:3.6));
    p.lineTo(width,height);p.closePath();p.clip();
    p.fillStyle=pine?'#08141b':'#111528';p.fillRect(0,0,width,height);
    const base=I.beech;
    if(base?.ready) {
      const dst=Math.max(width,height*3.6);
      p.globalAlpha=pine?.16:.36;
      p.drawImage(base,0,base.height*.17,base.width,base.height*.83,(width-dst)*.56,0,dst,dst*.28);
    }
    p.restore();
    // In der Quelle hat jeder Baumschlag einen eigenen Verlauf. Die
    // Krone einer Gruppe berührt das Höhenprofil, der Stamm bleibt lotrecht.
    const raw=trees.getContext('2d').getImageData(0,0,trees.width,trees.height).data;
    const outline=new Uint16Array(trees.width);
    for(let a=0;a<trees.width;a++){
      let row=0;
      while(row<trees.height-1 && raw[4*(row*trees.width+a)+3]<139)row++;
      outline[a]=row;
    }
    const patch=buffer(256,416),ctx=patch.getContext('2d');
    const m=ctx.createLinearGradient(0,0,256,0);
    for(const [u,col] of [[0,'#0000'],[.19,'#000'],[.81,'#000'],[1,'#0000']])m.addColorStop(u,col);
    const v=ctx.createLinearGradient(0,0,0,416);v.addColorStop(0,'#000');v.addColorStop(.4,'#000');v.addColorStop(1,'#0000');
    for(let u=0;u<width;){
      const size=(pine?9:13)*(1+seed()*.72),sw=Math.floor((pine?94:145)*(1+seed()*.45));
      const l=Math.floor(seed()*(trees.width-sw-2));
      let top=trees.height,offset=0;
      for(let a=0;a<sw;a++)if(outline[l+a]<top){top=outline[l+a];offset=a;}
      top=Math.max(0,top-5);
      const sh=Math.round(sw*416/256);
      ctx.clearRect(0,0,256,416);ctx.drawImage(trees,l,top,sw,sh,0,0,256,416);
      ctx.globalCompositeOperation='destination-in';
      ctx.fillStyle=m;ctx.fillRect(0,0,256,416);ctx.fillStyle=v;ctx.fillRect(0,0,256,416);
      ctx.globalCompositeOperation='source-over';
      p.save();
      const direction=pine?(roof(u+3)<roof(u-3)?-1:1):(seed()>.5?-1:1);
      p.translate(u,roof(u)-.4);p.scale(direction,1);
      p.drawImage(patch,-size*offset/sw,0,size,size*416/256);
      p.restore();
      u+=size*(.14+seed()*.16);
    }
    const shade=p.createLinearGradient(0,0,0,height);
    shade.addColorStop(0,'#09162a00');shade.addColorStop(.62,'#03091653');shade.addColorStop(1,'#071024');
    p.globalCompositeOperation='source-atop';p.fillStyle=shade;p.fillRect(0,0,width,height);
    const fade=p.createLinearGradient(0,0,width,0);
    fade.addColorStop(0,'#0000');fade.addColorStop(.041,'#000');fade.addColorStop(.943,'#000');fade.addColorStop(1,'#0000');
    p.globalCompositeOperation='destination-in';p.fillStyle=fade;p.fillRect(0,0,width,height);
    // Am Fuß sieht man durch die Baumstämme das Gras. Die Unterkante
    // der Aufnahme liegt immer unterhalb dieses Schattens.
    const field=p.getImageData(0,0,w,h);
    for(let n=0;n<w;n++){
      const u=n/w;
      const toe=lip+Math.min(1,Math.min(u,1-u)*7)*(.29+.30*Math.sin(5.3*u+i*5)+.055*Math.cos(23*u))*skirt;
      const seal=Math.min(1,Math.min(u,1-u)*11);
      for(let y=Math.max(0,Math.floor((lip-3)*scale));y<h;y++){
        const d=y/scale;
        const bright=smooth((d-lip+3)/5);
        const edge=smooth((toe-d+skirt*.18+seed()*1.8)/Math.max(1,skirt*.36));
        field.data[(y*w+n)*4+3]*=1-bright+bright*edge*seal;
      }
    }
    p.putImageData(field,0,0);
    const r={stand,width,height,lip};stands.set(q,r);return r;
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
      if(top>0)c.drawImage(img,0,0,img.width,3,x,0,w,top+1);
      c.drawImage(img,x,top,w,h);
      if(top+h<H)c.drawImage(img,0,img.height-3,img.width,3,x,top+h-.6,w,H-(top+h)+1);
    }
    function distant(){
      horizon=py(neckar?.487:.465,.027);
      c.fillStyle=neckar?'#3354a2':'#123466';c.fillRect(0,0,W,H);
      if(neckar){
        vista(I.schonbuch,.047,1.14,.468,.465);
        c.fillStyle=gradient(0,.468*H,'#004bbf','#0568dcf5','#398de6a8','#7889dd00');
        c.fillRect(0,0,W,H*.47);
      }else{
        vista(I.bhutan,.065,1.17,.399,.487);
        c.fillStyle=gradient(0,.52*H,'#0e3881e0','#3563a3a1','#6687bb29','#fcae4700');
        c.fillRect(0,0,W,.52*H);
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
      const reach=neckar?500:809;
      if(neckar){
        tile(leaves('autumn'),.36,1930,py(.505,.36),525,182);
        tile(crowns(),.54,1400,py(.64,.54),382,28);
      }else{
        const t=fir();
        if(t){
          const fw=Math.max(W*1.12,1580*k*.29),fh=fw*t.height/t.width;
          const a=W+Math.max(0,1460-X)*k*.158-fw,b=py(.693,.29)-fh*.513;
          c.save();
          // Leichte, nebelblaue Staffelung in der Tiefe der Lichtung.
          c.translate(a+fw,b);c.scale(-1,1);
          c.drawImage(t,0,0,fw,fh);
          c.drawImage(t,0,t.height-36,t.width,36,0,fh-.75,fw,fh);
          c.restore();
        }
      }
      const floor=neckar?'glade':'pasture';
      const grass=shader(floor,(p,w,h)=>{
        p.globalCompositeOperation='destination-in';
        const g=p.createLinearGradient(0,0,0,h);
        g.addColorStop(0,'#0000');g.addColorStop(.128,'#0000');g.addColorStop(.186,'#000');g.addColorStop(1,'#000');
        p.fillStyle=g;p.fillRect(0,0,w,h);
      });
      const top=ground-(neckar?.144:.169)*H;
      tile(grass,1,reach,top,reach*.25,16);
      c.save();
      for(const [i,q] of L.hills.entries()){
        const a=px(q.x-q.r),b=px(q.x+q.r);
        if(a>W+q.h*k||b<0||ground-q.h*k>H+30)continue;
        const r=grove(L,q,i);if(!r)continue;
        const shadow=c.createLinearGradient(a-k*q.h,0,b,0);
        shadow.addColorStop(0,'#14223e00');shadow.addColorStop(.27,'#0e1229a3');shadow.addColorStop(.86,'#0a1a327d');shadow.addColorStop(1,'#07112200');
        c.fillStyle=shadow;c.beginPath();c.ellipse((a+b-q.h*k)*.5,ground,((b-a)+q.h*k)*.5,k*5,-.025,0,Math.PI*2);c.fill();
        c.drawImage(r.stand,a,ground-r.lip*k,r.width*k,r.height*k);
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
      const near=py(neckar?.848:.884,1.26),width=neckar?512:723;
      c.save();
      if(near<H && neckar)tile(crowns(),1.26,width,near,width*.31,mid-94);
      c.fillStyle=gradient(near,H,'#15193100','#0a10258f','#050c1ce0');if(near<H)c.fillRect(0,near,W,H-near);
      c.globalAlpha=.055;c.fillStyle=emulsion;c.fillRect(0,0,W,H);c.restore();
    }
    return {light,get horizon(){return horizon;},setTime(s){light.t=s;},
      setCamera(x,a,z){X=x;A=a;k=z;},setRiver(){},update(){},draw,drawFront};
  }
  HB.abq.woodland={createScene};
})(globalThis.HB);
