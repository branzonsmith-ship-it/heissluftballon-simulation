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

  // Krumme, dürre Pappeln am alten Flussbett. Dieselbe Silhouette wirft den langen Schatten.
  function trunk(seed) {
    const rand = P.rng(seed);
    return plate(130, 150, c => {
      c.scale(0.25, 0.25);
      function grow(x, y, len, a, r, n) {
        const d = a + (rand() - 0.5) * 0.53, xx = x + len * Math.sin(d), yy = y - len * Math.cos(d);
        c.strokeStyle = '#191822'; c.lineWidth = r; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y);
        c.quadraticCurveTo(x + len * Math.sin(a) * 0.55, y - len * Math.cos(a) * 0.55, xx, yy);
        c.stroke();
        if (n <= 0) return;
        grow(xx, yy, len * (0.63 + rand() * 0.19), d, r * 0.7, n - 1);
        if (n < 7 || rand() < 0.7) {
          const side = rand() > 0.5 ? 1 : -1;
          grow(xx, yy, len * (0.48 + rand() * 0.29), d + side * (0.28 + rand() * 0.87), r * 0.5, n - 1);
        }
      }
      grow(260, 595, 140, rand() * 0.22 - 0.11, 25, 8);
      grow(260, 582, 54, 0.11, 14, 5);
      shape(c, '#181722', 212,600, 246,580, 248,547, 267,543, 282,589, 306,600);
    });
  }
  function createScene(canvas, def) {
    const c = canvas.getContext('2d');
    const light=HB.abq.daylight,base={...HB.abq.tune.light,...def.lighting};
    const sun=light.at(def,0,base);
    const sky = ['#092470','#436eb6','#e1b5a4'];
    const core = HB.abq.parallax?.createScene(canvas, {
      view:{anchorY:0.5}, style:{grain:0}, atmosphere:{sky}, layers:[],
    });
    const trees = Array.from({length:6}, (_, i) => trunk(def.trunkSeed + i*113));
    const noise = P.rng(def.groveSeed);
    const grain = c.createPattern(plate(257,257,(ctx,w,h) => {
      const im = ctx.createImageData(w,h);
      for (let i=0;i<im.data.length;i+=4) {
        const v = noise() * 255;
        im.data[i] = im.data[i+1] = im.data[i+2] = v; im.data[i+3] = 255;
      }
      ctx.putImageData(im,0,0);
    }), 'repeat');
    const brush = plate(1600,130,(ctx,w,h) => {
      const r = P.rng(def.trunkSeed);
      for(let i=0;i<9000;i++) {
        const x=r()*w, y=h - (0.24 + 0.1*Math.cos(x/57) + 0.12*Math.sin(x/79) + 0.25*r()) * r()*h;
        ctx.strokeStyle = r()>0.92 ? '#524631' : '#171f22'; ctx.lineWidth=1+r()*1.7;
        ctx.beginPath(); ctx.moveTo(x,h); ctx.lineTo(x - r()*15,y); ctx.stroke();
      }
    });
    let X=0,alt=0,Z=1,W=0,H=0,ground=0,horizon=0,normal=1,project;
    const localProject=(x,h)=>({x:W*.5+(x-X)*Z,y:H*.5+(alt-h)*Z,k:Z});
    // Für neue Orte genügt ein flaches Panorama. Vordergrund und Flugfeld bleiben getrennt.
    function backdrop() {
      if(!def.kind)return far();
      if(def.photo) {
        const img=def.photo, aspect=img.width/img.height;
        const w=Math.max(W*1.35,horizon*aspect), h=w/aspect;
        const x=clamp((W-w)*.5-X*Z*HB.abq.tune.regions.photoPan,W-w,0);
        c.drawImage(img,x,horizon-h,w,h+1);
      } else {
        c.fillStyle=gradient(c,0,horizon,...def.sky); c.fillRect(0,0,W,H);
      }
    }
    function coast() {
      const d=project(0,0,def.headland);
      const depth=Math.max(1,ground-horizon);
      c.fillStyle=gradient(c,horizon,depth,...def.water); c.fillRect(0,horizon,W,H);
      for(const row of def.capes)profile(row);
      const p=project(0,0,def.surf);
      const bank=HB.abq.projection.bank(project,def.surf,W,def.shorePeriod,
        x=>-def.shoreBend*(Math.sin(x)+.15*Math.cos(x*3)),def.bankSample);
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
    // Jeder Horizont hat einen Ortsanker. Eine Kameraänderung skaliert Motiv und
    // Abstand zum Anker gemeinsam. Die gespiegelte Fortsetzung bleibt am selben Kamm.
    function profile(row) {
      const [art,d,left,span,aspect,alpha]=row;
      const img=HB.abq.images[art];
      if(!img?.width)return;
      const p=project(0,0,d);
      const full=Math.max(W,H*def.panoramaMin)*p.k/((1-d)*normal);
      const width=span*full, h=width*aspect;
      const x=p.x+(left-.5)*full;
      c.save();c.globalAlpha=alpha;
      for(let n=art==='sandia'?Math.floor(-x/width):0;x+n*width<W && (art==='sandia'||n<2);n++) {
        c.save();c.translate(x+n*width,p.y);
        if(n%2){c.translate(width,0);c.scale(-1,1);}
        c.drawImage(img,-.38,-h,width+.76,h+.4);
        c.restore();
      }
      c.restore();
    }
    function far() {
      const p=project(0,0,def.far);
      c.fillStyle=gradient(c,0,p.y,...def.dawn);c.fillRect(0,0,W,H);
      // Das Sonnenlicht liegt hinter der ausgeschnittenen Gratlinie.
      light.sunrise(c,sun,W,H,p.y);
      profile(def.crest);
      c.fillStyle=def.basin;c.fillRect(0,p.y-1,W,H);
    }
    function strip(layer) {
      const img=HB.abq.images[layer.art];
      if(!img?.width)return;
      const {x:anchor,y,k}=project(layer.x,0,layer.depth);
      const width=k*layer.width,height=k*layer.height, left=anchor-width/2;
      if(y-height>H)return;
      c.save(); c.globalAlpha=layer.opacity;
      // Eine durchgehende Schürze schließt auch bei nichtganzzahligem Zoom ab.
      if(layer.foot) {c.fillStyle=layer.foot;c.fillRect(0,y-1,W,H);}
      for(let i=Math.floor(-left/width);left+i*width<W;i++) {
        const x=left+i*width;
        c.save(); c.translate(x,y);
        if(layer.mirror && i%2){c.translate(width,0);c.scale(-1,1);}
        c.drawImage(img,-.6,-height,width+1.2,height+.7);
        c.restore();
      }
      c.restore();
    }
    let veil;
    function cirrus() {
      if(def.photo)return;
      const img=HB.abq.images.cirrus;
      if(!img?.ready)return;
      if(!veil)veil=plate(img.width,img.height,(ctx,w,h)=>{
        ctx.drawImage(img,0,0);
        // Schwarz bleibt beim Negativmultiplizieren transparent. Der Rand verläuft weich.
        ctx.globalCompositeOperation='destination-in';
        ctx.fillStyle=gradient(ctx,0,h,'#0000','#000','#000','#000','#0000');ctx.fillRect(0,0,w,h);
      });
      c.save();c.globalCompositeOperation='screen';
      for(const row of def.clouds) {
        const [depth,x,y,width,height,opacity]=row;
        const p=project(0,0,depth), ratio=p.k/((1-depth)*normal);
        const w=W*width*ratio,h=H*height*ratio;
        c.globalAlpha=opacity;
        c.drawImage(veil,p.x+(x-.5)*W*ratio-w*.5,p.y-y*H*ratio-h*.5,w,h);
      }
      c.restore();
    }
    function riverbank() {
      const {x:origin,y,k}=project(0,0,def.grove);
      const w=def.woodWidth*k, h=def.woodHeight*k;
      const img=HB.abq.images.bosque;
      if(!img?.width)return;
      c.save();
      c.globalAlpha=def.foliage;
      for(let i=Math.floor(-origin/w);origin+w*i<W;i++) {
        c.save();c.translate(origin+w*i,y);
        if(i%2){c.translate(w,0);c.scale(-1,1);}
        c.drawImage(img,-.5,-h,w+1,h+.65);c.restore();
      }
      c.restore();
    }
    function lake() {
      if(def.kind==='coast')return coast();
      const p=project(0,0,def.backshore);
      const start=def.kind==='photo'?horizon:p.y;
      c.fillStyle=gradient(c,start,Math.max(1,ground-start),...(def.sand||['#d59d63','#ecd2a2','#fff0c8']));
      c.fillRect(0,start-.8,W,H);
      if(def.kind)return;
      const line=project(0,0,def.shore);
      const depth=Math.max(1,line.y-p.y);
      c.fillStyle=gradient(c,p.y,depth,'#516490','#78b6b0','#ead4a6');
      c.beginPath(); c.moveTo(-W*2,p.y-1);
      const bank=HB.abq.projection.bank(project,def.shore,W,def.lakePeriod,
        x=>def.shoreBend*(.35*Math.cos(x*7.7)+.12*Math.sin(x*18)),def.bankSample);
      for(const point of bank)c.lineTo(point.x,point.y);
      c.lineTo(bank.at(-1).x,p.y-1);c.closePath();c.fill();
      light.reflection(c,sun,W,H,p.y,depth);
    }
    // Drei Gruppen markieren Entfernungen. Kronen, Stamm und Schlagschatten
    // bekommen denselben projizierten Fußpunkt wie das Ufer.
    function cottonwoods(depth,stands) {
      const img=HB.abq.images.cottonwood;
      if(!img?.width)return;
      for(const [x,size,mirror] of stands){
        const p=project(x,0,depth),h=size*p.k,w=h*img.width/img.height;
        if(p.x<-w || p.x>W+w+sun.run*h || p.y>H+h)continue;
        c.save();c.translate(p.x,p.y);
        // Im Streiflicht ist die Stammprojektion dünner als ein Bildpunkt.
        // Stamm und Krone getrennt zeichnen, damit der Schatten nicht flimmert.
        const dx=h*sun.castX,dy=h*sun.skew,theta=Math.atan2(dy,dx);
        c.save();c.globalAlpha=sun.cast;
        c.fillStyle=c.strokeStyle=base.shadow;c.lineWidth=Math.max(.68,h*def.trunkWeight);
        c.beginPath();c.moveTo(0,0);c.lineTo(dx,dy);c.stroke();
        c.beginPath();c.ellipse(dx,dy,Math.abs(dx)*def.canopyWidth,h*def.canopyDepth,theta,0,Math.PI*2);
        c.globalAlpha*=def.canopyShade;c.fill();c.restore();
        c.scale(mirror,1);c.drawImage(img,-w*def.root,-h,w,h);
        c.restore();
      }
    }
    function saltTrees([depth,spacing,size]) {
      const p=project(0,0,depth), step=spacing*p.k;
      for(let i=Math.floor(-p.x/step)-1;p.x+i*step<W+step;i++) {
        const r=P.rng(Math.imul(i+1,0x9e3779b9)+Math.round(depth*65535));
        if(r()<.34)continue;
        const x=p.x+(i+r()*.74)*step;
        tree(i,x,p.y,size*(.7+r()*.65)*p.k);
      }
    }
    function tree(i,x,y,s) {
      const img=trees[Math.abs(i)%trees.length];
      c.imageSmoothingQuality='high';
      c.save(); c.transform(1,0,-sun.castX,-sun.skew,x,y); c.globalAlpha=sun.cast;
      c.drawImage(img,-s*.43,-s,s*.86,s); c.restore();
      c.drawImage(img,x-s*.43,y-s,s*.86,s);
      c.imageSmoothingQuality='low';
    }
    function bank(depth,amp,period,palette) {
      const p=project(0,0,depth);
      const f=x=>p.y+amp*p.k*(Math.sin((x-p.x)/(period*p.k))+.4*Math.cos((x-p.x)/(period*p.k)*2.7));
      c.beginPath();c.moveTo(-2,H+1);
      for(let x=-2;x<W+10;x+=8)c.lineTo(x,f(x));
      c.lineTo(W+1,H+1);c.closePath();
      c.fillStyle=gradient(c,p.y-amp*p.k,amp*p.k*6,...palette);c.fill();
    }
    function foreground() {
      const front=project(0,0,def.near), w=def.grassPeriod*front.k, h=def.reedHeight*front.k;
      if(front.y-h>H)return;
      for(let i=Math.floor(-front.x/w);front.x+i*w<W;i++)c.drawImage(brush,front.x+i*w,front.y-h*.86,w+1,h);
      bank(def.near,1.7,def.ridgePeriod*.46,['#172024','#07101c']);
    }
    const layers=[
      [1,backdrop],[.95,cirrus],[def.backshore,lake],
      [def.bank,()=>bank(def.bank,3,def.ridgePeriod,def.dunes||['#f8d471','#c09048','#67532d'])],
      [def.bank*2,()=>bank(def.bank*2,6,def.ridgePeriod*.8,['#7c7339','#3a431f','#1a2923'])],
      [def.near,foreground],
    ];
    if(!def.kind) {
      layers.push([def.grove,riverbank]);
      layers.push([HB.abq.tune.cranes.depth,()=>HB.abq.flock.draw(c,project,sun.t,W)]);
      for(const [depth,stands] of def.stands||[])layers.push([depth,()=>cottonwoods(depth,stands)]);
      for(const row of def.trees)layers.push([row[0],()=>saltTrees(row)]);
    }
    for(const layer of def.layers)layers.push([layer.depth,()=>strip(layer)]);
    layers.sort((a,b)=>b[0]-a[0]);
    // Negative Tiefen gehören vor Korb, Sonde und Landefeld.
    const back=layers.filter(([d])=>d>=0),front=layers.filter(([d])=>d<0);
    if(core)for(const [depth,paint] of back)core.addPainter(depth,paint);
    return {
      light:sun,
      setTime(t){ Object.assign(sun,light.at(def,t,base)); },
      get horizon() {
        if(def.kind==='valley')return project(0,0,def.backshore).y;
        return def.kind?horizon:project(0,0,def.shore).y;
      },
      setCamera(x,h,k) {X=x;alt=h;Z=k;core?.setCamera(x,h,k);},
      update(dt) {core?.update(dt);},
      draw(w,h) {
        W=w;H=h;horizon=H*def.horizon;
        core?.setPixelRatio(canvas.width/W);
        const camera=HB.abq.projection.create(W,H,Z,horizon,core?.toScreen||localProject);
        project=camera.project;normal=camera.normal;ground=project(0,0,0).y;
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
