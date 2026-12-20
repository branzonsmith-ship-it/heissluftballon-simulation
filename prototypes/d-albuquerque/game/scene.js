// Sechs getrennte Entfernungsebenen. Der Fluchtpunkt wandert beim Aufstieg langsamer als die Ebene am Korb.
(function (HB) {
  'use strict';
  const P = HB.abq.paper;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function gradient(c, y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function shape(c, color, ...xy) {
    c.beginPath(); c.moveTo(xy[0], xy[1]);
    for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
    c.closePath(); c.fillStyle = color; c.fill();
  }
  function plate(w, h, fn) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    fn(canvas.getContext('2d'), w, h);
    return canvas;
  }

  function createScene(canvas, def) {
    if(def.area)return (def.area.crest?HB.abq.mountains:HB.abq.woodland).createScene(canvas,def);
    const c = canvas.getContext('2d');
    const light=HB.abq.daylight,base={...HB.abq.tune.light,...def.lighting};
    const sun=light.at(def,0,base);
    const sky = ['#092470','#436eb6','#e1b5a4'];
    const core = HB.abq.parallax?.createScene(canvas, {
      view:{anchorY:0.5}, style:{grain:0}, atmosphere:{sky}, layers:[],
    });
    const noise = P.rng(def.groveSeed);
    const grain = c.createPattern(plate(257,257,(ctx,w,h) => {
      const im = ctx.createImageData(w,h);
      for (let i=0;i<im.data.length;i+=4) {
        const v = noise() * 255;
        im.data[i] = im.data[i+1] = im.data[i+2] = v; im.data[i+3] = 255;
      }
      ctx.putImageData(im,0,0);
    }), 'repeat');
    let X=0,alt=0,Z=1,W=0,H=0,ground=0,horizon=0,project;
    const localProject=(x,h)=>({x:W*.5+(x-X)*Z,y:H*.5+(alt-h)*Z,k:Z});
    // Für neue Orte genügt ein flaches Panorama. Vordergrund und Flugfeld bleiben getrennt.
    function backdrop() {
      if(!def.kind)return far();
      if(def.photo) {
        const img=def.photo, aspect=img.width/img.height;
        const r=HB.abq.tune.regions,p=project(0,0,r.photoDepth);
        const w=Math.max(W,horizon*aspect,r.photoWidth*p.k), h=w/aspect;
        const x=clamp(p.x-w*.5,W-w,0);
        c.drawImage(img,x,horizon-h,w,h);
      } else {
        c.fillStyle=gradient(c,0,horizon,...def.sky); c.fillRect(0,0,W,H);
        cirrus();
      }
    }
    function coast() {
      const d=project(0,0,def.headland);
      const depth=Math.max(1,ground-horizon);
      c.fillStyle=gradient(c,horizon,depth,...def.water); c.fillRect(0,horizon,W,H);
      // Beim Start nur Wasser, Sand und ein einzelnes Segel. Erst auf
      // halbem Weg schieben sich die Kaps hinter der nächsten Bucht vor.
      // Das Ufer und seine drei Kaps liegen unverrückbar in der Welt.
      for(const row of def.capes)profile(row);
      const p=project(0,0,def.surf);
      const bank=HB.abq.projection.bank(project,def.surf,W,def.shorePeriod,
        x=>-def.shoreBend*(Math.sin(x)+.15*Math.cos(x*3)),def.bankSample);
      for(const b of bank){
        const change=((b.x-p.x)/p.k+287)/519;
        b.y-=Math.max(0,b.y-horizon)*Math.exp(-Math.pow(Math.max(0,change),1.55));
      }
      function edge(x) {
        let i=1;
        while(i<bank.length-1 && bank[i].x<x)i++;
        const a=bank[i-1],b=bank[i];
        return a.y+(b.y-a.y)*clamp((x-a.x)/Math.max(.1,b.x-a.x),0,1);
      }
      function spit(dye,offset) {
        c.beginPath(); c.moveTo(-W*2,H);
        for(const point of bank)c.lineTo(point.x,point.y+offset);
        c.lineTo(bank.at(-1).x,H); c.closePath(); c.fillStyle=dye; c.fill();
      }
      // Der dünne Dunststreifen verliert sich am Rand der marinen Luftmasse.
      const fog=def.mist;
      if(fog?.density>0) {
        const amount=clamp(.5+(fog.x1-X)/fog.fade,0,1)*fog.density;
        const height=fog.height*d.k;
        c.fillStyle=gradient(c,horizon-height,height*1.3,'#ecf0ff00','#dce9ff88','#fffbec','#def1ff00');
        c.save();c.globalAlpha=amount;
        c.fillRect(0,horizon-height,W,height*1.3);
        c.restore();
      }
      // Der schmale Saum aus Gischt folgt der Sandbank.
      const k=def.tide;
      const surge=k.swell*p.k*Math.sin(sun.t*k.tempo);
      spit('#d5fff532',-k.width*p.k*2+surge);
      spit('#e7ffef81',-k.width*p.k+surge*.5);
      spit(gradient(c,horizon,depth,...def.sand),0);
      // Reflexe bleiben im Wasser. Der Ausläufer der Küste gibt die Brechung vor.
      const rng=P.rng(k.seed);
      c.save();
      for(let i=0;i<k.glints;i++) {
        const x=W*rng(),v=rng(),level=horizon+(edge(x)-horizon)*v;
        const bright=Math.abs(Math.cos(i+sun.t*k.sparkle));
        c.globalAlpha=k.glimmer*bright**4*Math.max(0,1-Math.abs(x/W-k.x)/k.span);
        c.fillStyle='#fffae2';
        c.fillRect(x,level,(.32+v)*rng()*k.ray*p.k,.38+.7*rng());
      }
      c.restore();
      const ship=project(156,0,def.boat), x=ship.x, y=ship.y;
      if(y>=edge(x))return;
      const s=def.sail*ship.k;
      shape(c,'#fff9e0',x,y-s,x-s*.38,y,x,y);
      shape(c,'#eee8c2',x+2,y-s*.77,x+s*.4,y,x+2,y);
      shape(c,'#2c415f',x-s*.5,y,x+s*.52,y,x+s*.3,y+1.6,x-s*.33,y+1.6);
    }
    // Seitlich des einzelnen Fotos die letzten Farbtöne bis aus dem
    // Blickfeld führen. Ein eigener Grat je Seite, ohne gespiegelte Gipfel.
    const margins=new Map();
    function margin(img,side,layer,source,iw) {
      const key=layer.art+':'+side;
      if(margins.has(key))return margins.get(key);
      const M=def.margin, n=M.samples, span=layer.edge ? M.coastSpan : M.span;
      // Die Felsschichten am linken Rand laufen unter die Uferkante.
      // Wir nehmen dafür einen ganzen Ausschnitt, keinen gedehnten Randpixel.
      if(layer.apron) {
        const {span,drop,curve}=layer.apron,w=Math.round(iw*span);
        const edge=plate(w,source,ctx=>{
          if(side>0)return;
          for(let i=0;i<w;i++){
            const t=i/w;
            const fall=source*t*(drop+curve*t);
            ctx.drawImage(img,i,0,1,source,i,fall,1,source);
          }
        });
        const info={edge,span};
        margins.set(key,info);return info;
      }
      const slope=layer.slope??-.24, rise=Math.max(0,slope*iw*span);
      const h=Math.ceil(source+rise), rand=P.rng(img.width*side);
      const edge=plate(n,h,(ctx,w,h)=>{
        // Zur Flanke hin bleibt nur die Farbe der Kante. Die Felsstruktur
        // endet im Foto, damit aus einem hellen Riss kein Querstreifen wird.
        const palette=plate(1,M.tones,g=>{
          g.imageSmoothingQuality='high';
          g.drawImage(img,side<0?0:iw-10,0,10,source,0,0,1,M.tones);
        });
        let tooth=0;
        for(let i=0;i<w;i++){
          const u=i/w, v=Math.min(1,u*7);
          tooth=tooth*.88+(rand()-.5)*v;
          const change=slope>0?rise*u:source*slope*u;
          const cut=Math.floor(rand()*(1+12*v));
          const dy=change+(Math.sin(u*11*side)+Math.sin(u*23)*.3)*v*source*M.grain+tooth;
          const column=side<0?cut:iw-1-cut;
          ctx.drawImage(img,column,0,1,source,i,h-source-dy,1,source+dy);
        }
        ctx.globalCompositeOperation='source-atop';
        ctx.globalAlpha=0;
        for(let i=0;i<w;i++){
          const u=i/w, mix=clamp(u/M.feather,0,1);
          ctx.globalAlpha=mix*mix*(3-2*mix);
          const height=source+(slope>0?rise:source*slope)*u;
          ctx.drawImage(palette,i,h-height,1,height);
        }
      });
      const info={edge,span};
      margins.set(key,info);return info;
    }
    // Nur die fernen Hügel fortsetzen. Der Gipfel mit seinem Schatten
    // bleibt ein einziger Ort, auch bei der Rückschau auf den ganzen Flug.
    const ranges=new Map();
    function openRange(img,layer,iw,source,left,y,width,height) {
      const K=HB.abq.tune.regions.open;
      if(layer.fade) {
        for(let x=left-Math.ceil(left/width)*width;x<W;x+=width)
          c.drawImage(img,x,y-height,width+.35,height);
        return;
      }
      if(!ranges.has(layer.art)) {
        const tile=plate(iw,Math.ceil(source),(ctx,w,h)=>{
          ctx.drawImage(img,0,0,w,source,0,0,w,h);
          ctx.globalCompositeOperation='destination-in';
          const fade=ctx.createLinearGradient(0,0,w,0);
          fade.addColorStop(0,'transparent');
          fade.addColorStop(K.feather,'#000');
          if(!layer.foot) {
            fade.addColorStop(1-K.feather,'#000');
            fade.addColorStop(1,'transparent');
          }
          ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
        });
        ranges.set(layer.art,tile);
      }
      const step=width*(layer.foot?1-K.feather:K.spacing);
      const first=left-Math.floor((left+width)/step)*step;
      for(let x=first;x<W;x+=step)c.drawImage(ranges.get(layer.art),x,y-height,width,height);
    }
    let distant;
    function profile(layer) {
      let img=HB.abq.images[layer.art];
      if(!img?.ready)return;
      if(layer.fade) {
        const join=def.roam?Math.round(img.width*HB.abq.tune.regions.open.feather):0;
        distant??=plate(img.width-join,img.height,(ctx,w,h)=>{
          ctx.drawImage(img,-join,0);
          // Erst die Farbränder überblenden, dann den Himmel genau einmal
          // ausblenden. So verdoppelt sich die Deckkraft an der Naht nicht.
          if(join) {
            const end=plate(join,h,(dest,n)=>{
              dest.drawImage(img,0,0);
              dest.globalCompositeOperation='destination-in';
              const fade=dest.createLinearGradient(0,0,n,0);
              fade.addColorStop(0,'transparent');fade.addColorStop(1,'#000');
              dest.fillStyle=fade;dest.fillRect(0,0,n,h);
            });
            ctx.drawImage(end,w-join,0);
          }
          ctx.globalCompositeOperation='destination-in';
          const [a,b]=layer.fade;
          ctx.fillStyle=gradient(ctx,a*h,(b-a)*h,'transparent','#000');
          ctx.fillRect(0,0,w,h);
        });
        if(join)layer={...layer,width:layer.width*distant.width/img.width};
        img=distant;
      }
      if(layer.portraitX!=null && W<H)layer={...layer,x:layer.portraitX};
      const iw=Math.round(img.width*(layer.part??1));
      const {left,y,width,height,source}=HB.abq.projection.place(project,layer,{width:iw,height:img.height});
      if(width<=0 || (y-height>H && !layer.edge))return;
      c.save();c.globalAlpha=layer.opacity??1;
      if(layer.foot) {c.fillStyle=layer.foot;c.fillRect(0,y-.45,W,H);}
      if(def.roam && !layer.landmark) {
        openRange(img,layer,iw,source,left,y,width,height);
        c.restore();return;
      }
      for(const side of layer.edge?[1]:[-1,1]) {
        const x=side<0?left:left+width, reach=side<0?x:W-x;
        if(reach<=0)continue;
        const {edge,span}=margin(img,side,layer,source,iw);
        const w=width*span,h=edge.height*width/iw;
        c.save();c.translate(x,y);c.scale(side,1);
        const overlap=c.globalAlpha===1 ? 1.65 : .35;
        c.drawImage(edge,-overlap,-h,w+overlap+.4,h);
        if(reach>w)c.drawImage(edge,edge.width-1,0,1,edge.height,w,-h,reach-w,h);
        c.restore();
      }
      if(left<W && left+width>0)c.drawImage(img,0,0,iw,source,left,y-height,width,height);
      c.restore();
    }
    let river;
    function far() {
      const p=project(0,0,def.far);
      c.fillStyle=gradient(c,0,p.y,...def.dawn);c.fillRect(0,0,W,H);
      cirrus();
      light.sunrise(c,sun,project);
      HB.abq.flock.draw(c,project,sun.t,W);
      profile(def.mesas);
      profile(def.crest);
    }
    // Cirrus in weiter Entfernung. Zwei verschieden dichte Bänder haben
    // dieselbe Beleuchtungsrichtung. Keine hintereinander gestempelten Fotos.
    const haze=new Map();
    function cloud(seed,K) {
      if(haze.has(seed))return haze.get(seed);
      const veil=plate(K.pixels,K.rows,(ctx,w,h)=>{
        const rng=P.rng(seed);
        const tones=Float32Array.from({length:1024},()=>rng()-.5);
        function noise(x) {
          const i=Math.floor(x), t=x-i, k=t*t*(3-2*t);
          return tones[i&1023]*(1-k)+tones[(i+1)&1023]*k;
        }
        const data=ctx.createImageData(w,h),pixels=data.data;
        for(let x=0;x<w;x++){
          const u=x/w, fade=Math.sin(Math.PI*u);
          const base=.49+.26*(u-.5)+.22*noise(4*u)+.05*noise(19*u)+.025*noise(92*u);
          const depth=.16+.18*noise(u*8+32)+.064*noise(u*24);
          for(let y=0;y<h;y++){
            const air=(y/h-base)/depth;
            const falloff=1-2.5*Math.abs(y/h-.5);
            const lit=Math.max(0,Math.min(1,.68+air*.48));
            const mist=.57+.56*noise(5*u+58)+.49*noise(u*9-y*.08+84)+.33*noise(32*u+y*.34)+.18*noise(136*u+y);
            const a=(1-Math.abs(air)+mist*.57)*Math.max(0,falloff)*fade*fade*mist;
            if(a<=0)continue;
            const i=(y*w+x)*4;
            pixels[i]=180+75*lit;pixels[i+1]=153+67*lit;pixels[i+2]=185+6*lit;
            pixels[i+3]=255*a;
          }
        }
        ctx.putImageData(data,0,0);
      });
      haze.set(seed,veil);return veil;
    }
    function cirrus() {
      const K=def.clouds;
      if(def.photo||!K)return;
      const p=project(0,0,K.depth), k=p.k/(1-K.depth);
      c.save();
      for(const [seed,x,y,width,opacity] of K.banks) {
        const img=cloud(seed,K), w=k*width,h=w*img.height/img.width;
        const left=p.x+(x+sun.t*K.drift)*k-w*.5;
        if(left>W || left+w<0)continue;
        c.globalAlpha=opacity;
        c.drawImage(img,left,p.y-y*k-h*.5,w,h);
      }
      c.restore();
    }
    // Die beiden Ufer schneiden die Flugebene an den Kollisionsgrenzen.
    // Weiter entfernt läuft der Mäander in den Spiegel des Rio Grande.
    function bend() {
      if(!river)return;
      const K=def.bend, start=def.backshore-K.join;
      const bank=(x,d)=>project(x-K.drift*d+K.sweep*Math.sin(d*K.turn),0,d);
      const near=bank(river.x0,def.fore.depth),far=bank(river.x1,start);
      if(far.y>H || Math.max(far.x,near.x)<-W)return;
      const dye=gradient(c,far.y,Math.max(1,near.y-far.y),...K.dye);
      c.beginPath();
      for(const [x,a,b] of [[river.x0,start,0],[river.x0,0,def.fore.depth],[river.x1,def.fore.depth,0],[river.x1,0,start]]) {
        for(let i=0;i<=K.samples;i++){
          const p=bank(x,a+(b-a)*i/K.samples);
          c.lineTo(p.x,p.y);
        }
      }
      c.closePath();c.fillStyle=dye;c.fill();
    }
    // Salzkrusten aus der Landschaftsstudie. Die Flecken sitzen im Gelände,
    // jeder mit eigenem Abstand zur Kamera. Bei einer Fahrt oder einem Wechsel
    // der Brennweite folgen sie derselben Projektion wie das Flussbett.
    const crust=[];
    if(!def.kind && def.salt) {
      const K=def.salt,rng=P.rng(K.seed);
      for(let i=0;i<K.count;i++)crust.push({
        x:rng()*K.span,depth:K.near+(K.far-K.near)*rng(),
        length:K.grain+K.mark*rng()**4,bright:rng()<K.highlight,
      });
    }
    function salt() {
      if(!crust.length)return;
      const K=def.salt;
      c.save();c.globalAlpha=K.opacity;
      for(const fleck of crust) {
        const {x,y,k}=project(fleck.x,0,fleck.depth);
        if(y>H || y<0)continue;
        const stride=K.span*k,w=fleck.length*k;
        c.fillStyle=fleck.bright?K.light:K.dark;
        for(let l=x-Math.floor((x+w)/stride)*stride;l<W;l+=stride)
          c.fillRect(l,y,w,K.grain*k);
      }
      c.restore();
    }
    // Eine reale, rot beleuchtete Ebene läuft vor den Tuffkegeln entlang.
    // Ihre Ränder liegen außerhalb des Wegs zwischen Start und Umkehrwind.
    const prairie=new Map();
    function fieldPlane(id,depth,u,v,span,reference,ratio) {
      const img=HB.abq.images[id];if(!img?.ready)return;
      const anchor=project(355,0,depth),w=Math.max(W*1.42,span*anchor.k);
      const h=w*img.height/img.width*ratio;
      const left=clamp(anchor.x-w*.5,W-w,0);
      const top=project(0,0,reference).y-v*h;
      if(top+h*u>=H)return;
      if(!prairie.has(id)){
        prairie.set(id,plate(img.width,img.height,(p,s,t)=>{
          p.drawImage(img,0,0);
          p.globalCompositeOperation='destination-in';
          p.fillStyle=gradient(p,t*u,t*(v-u),'#0000','#000');
          p.fillRect(0,0,s,t);
        }));
      }
      c.drawImage(prairie.get(id),left,top,w,h);
      if(top+h<H){
        c.fillStyle='#061322';c.fillRect(0,top+h-.5,W,H-top-h+.5);
      }
    }
    function valley(){
      fieldPlane('ochre',.46,.354,.438,2610,.724,.79);
      fieldPlane('campo',.087,.58,.735,2060,-.52,.68);
    }
    function lake() {
      if(def.kind==='coast')return coast();
      const p=project(0,0,def.backshore);
      const start=def.kind==='photo'?horizon:p.y;
      c.fillStyle=gradient(c,start,Math.max(1,ground-start),...(def.sand||['#d19c73','#f3d9ac','#ffedc5']));
      c.fillRect(0,start-.8,W,H);
      if(def.kind)return;
      salt();
      const line=project(0,0,def.shore);
      const depth=Math.max(1,line.y-p.y);
      c.fillStyle=gradient(c,p.y,depth,'#516490','#78b6b0','#ead4a6');
      c.beginPath(); c.moveTo(-W*2,p.y-1);
      const bank=HB.abq.projection.bank(project,def.shore,W,def.lakePeriod,
        x=>def.shoreBend*(.67*Math.sin(x*3.1)+.10*Math.cos(x*7.5))/(1+x*x*.51),def.bankSample);
      for(const point of bank)c.lineTo(point.x,point.y);
      c.lineTo(bank.at(-1).x,p.y-1);c.closePath();c.fill();
      light.reflection(c,sun,project,p.y,depth);
      bend();
    }
    // Ein abgestorbener Baum. Die Verzweigungen und deren Schatten entstehen
    // aus denselben Linien. Die Wurzel liegt genau auf der projizierten Ebene.
    const limbs=[
      [[0,0],[-.016,.22],[.025,.48],[.01,.70],[-.11,.89],[-.12,1]],
      [[.019,.41],[-.10,.58],[-.25,.68],[-.315,.67]],
      [[-.11,.582],[-.18,.79],[-.255,.83]],
      [[-.175,.78],[-.19,.86]],
      [[-.23,.67],[-.245,.72]],
      [[.023,.49],[.15,.62],[.19,.76],[.29,.88]],
      [[.14,.61],[.255,.679],[.31,.751]],
      [[.21,.785],[.19,.872]],
      [[.017,.652],[.04,.855],[.09,.94]],
      [[-.085,.851],[-.167,.902],[-.21,.974]],
    ];
    function snag(x,d,size,lean) {
      const p=project(x,0,d), h=size*p.k;
      if(p.x<-h*(.5+Math.max(0,sun.castX)) || p.x>W+h*(.5+Math.max(0,-sun.castX)) || p.y-h>H)return;
      c.save();c.translate(p.x,p.y);
      for(const shadow of [true,false]){
        c.fillStyle=shadow?base.shadow:def.bark;
        c.globalAlpha=shadow?sun.cast:1;
        const joint=([a,b])=>[(a*lean+(shadow?b*sun.castX:0))*h,b*h*(shadow?sun.skew:-1)];
        for(const [j,row] of limbs.entries()){
          const w=h*(j===0?.049:row.length>=4?.024:.011);
          if(w<.22 && j>0)continue;
          for(let i=1;i<row.length;i++){
            const [u,v]=joint(row[i-1]),[a,b]=joint(row[i]);
            const nx=-(b-v)/Math.hypot(a-u,b-v), ny=(a-u)/Math.hypot(a-u,b-v);
            const r=w*(row.length-i)/row.length+.2,t=r-w/row.length;
            shape(c,c.fillStyle,u-nx*r,v-ny*r,u+nx*r,v+ny*r,a+nx*t,b+ny*t,a-nx*t,b-ny*t);
          }
        }
        if(!shadow)shape(c,def.bark,-.079*h,0,0,-.116*h,.07*h,0);
      }
      c.restore();
    }
    // Ein geschwungenes Ufer aus einer einzigen Ebene. Keine Baumreihe,
    // keine Spiegelkacheln. Der zweite Hang liegt näher als die Flugbahn.
    function ridge(row) {
      const p=project(0,0,row.depth);
      if(p.y-row.height*p.k>H+1)return;
      const f=x=>row.height*(.59+.34*Math.cos(x/row.period+row.phase)+.07*Math.sin(x/row.period*2.7));
      const left=Math.floor(-p.x/(p.k*row.sample));
      c.beginPath();c.moveTo(-2,H+1);
      for(let i=left;i*row.sample*p.k+p.x<W+row.sample*p.k;i++){
        const x=i*row.sample;
        const fleck=row.tooth*(Math.sin(i*182.4)*.5+Math.sin(i*78.8)*.5);
        c.lineTo(p.x+x*p.k,p.y-(f(x)+fleck)*p.k);
      }
      c.lineTo(W+2,H+1);c.closePath();
      c.fillStyle=gradient(c,p.y-row.height*p.k,row.height*p.k*1.7,...row.dye);c.fill();
      if(sun.night){c.save();c.fillStyle='#0a0e20';c.globalAlpha=sun.night*.94;c.fill();c.restore();}
    }
    const vista=def.evening && HB.abq.vista.create(def.evening);
    const layers=[
      [1,vista?()=>vista.draw(c,W,H,project,sun,ground,backdrop):backdrop],
      [def.backshore,vista?()=>vista.ground(c,W,H,project,sun,ground):lake],
    ];
    if(!vista && def.kind==='valley')layers.push([.46,valley]);
    if(vista || !['coast','valley'].includes(def.kind))layers.push([def.fore.depth,()=>ridge(def.fore)]);
    if(!vista && !def.kind) {
      layers.push([def.bank.depth,()=>ridge(def.bank)]);
      for(const tree of def.trees)layers.push([tree[1],()=>snag(...tree)]);
    }
    for(const layer of def.layers)layers.push([layer.depth,()=>profile(layer)]);
    layers.sort((a,b)=>b[0]-a[0]);
    // Negative Tiefen gehören vor Korb, Sonde und Landefeld.
    const back=layers.filter(([d])=>d>=0),front=layers.filter(([d])=>d<0);
    if(core)for(const [depth,paint] of back)core.addPainter(depth,paint);
    return {
      light:sun,
      setRiver(definition){river=definition;},
      setTime(t){ Object.assign(sun,light.at(def,t,base)); },
      get horizon() {
        if(vista)return horizon;
        if(def.kind==='valley')return project(0,0,def.backshore).y;
        return def.kind?horizon:project(0,0,def.shore).y;
      },
      setCamera(x,h,k) {X=x;alt=h;Z=k;core?.setCamera(x,h,k);},
      update(dt) {core?.update(dt);},
      draw(w,h) {
        W=w;H=h;horizon=H*def.horizon;
        core?.setPixelRatio(canvas.width/W);
        const camera=HB.abq.projection.create(W,H,Z,horizon,core?.toScreen||localProject);
        project=camera.project;ground=project(0,0,0).y;
        c.save();
        if(core)core.draw();
        else for(const [,paint] of back){c.save();paint();c.restore();}
        c.restore();
        light.valley(c,sun,W,H,project(0,0,def.far).y,ground);
      },
      drawFront() {
        c.save();c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
        for(const [,paint] of front){c.save();paint();c.restore();}
        c.save(); c.globalAlpha=def.grain; c.fillStyle=grain; c.fillRect(0,0,W,H); c.restore();
        c.restore();
      },
    };
  }
  HB.abq.createScene=createScene;
})(globalThis.HB);
