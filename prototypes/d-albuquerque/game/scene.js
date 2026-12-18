// Sechs getrennte Entfernungsebenen. Der Fluchtpunkt wandert beim Aufstieg langsamer als die Ebene am Korb.
(function (HB) {
  'use strict';
  const P = HB.abq.paper;
  const ridge = new Image();
  ridge.src = globalThis.HB_PACKAGE?.ridge || new URL('game/ridge.webp', location.href).href;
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
  function woodland(seed) {
    const r = P.rng(seed);
    return plate(1800, 144, (c, w, h) => {
      for (let i = 0; i < 4200; i++) {
        const x = r() * w;
        const y = 52 + i * 0.023 + 21 * Math.sin(x / 177) + 10 * Math.cos(x / 46) + 29 * r();
        const radius = 4 + r() * 13;
        c.fillStyle = P.mix('#272930', '#695350', r() * 0.7 + 0.3 - i / 14500);
        c.beginPath(); c.arc(x, y, radius, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,191,99,0.42)';
        for (let k = 0; k < 10; k++) {
          const a = r() * 1.65;
          c.fillRect(x + Math.cos(a) * radius - r() * 3, y - Math.sin(a) * radius, 1 + r() * 2, 1.3);
        }
      }
    });
  }
  function monolith(c, x, y, w, h, distant) {
    // Unterschiedlich breite Fassaden und Windschatten. Der Maßstab bleibt beim Aufstieg fest.
    const d=w*.39, bevel=d*.18;
    c.save(); c.translate(x,y-h);
    const tint=distant?'#9b7270':'#67454d';
    shape(c,gradient(c,0,h,tint,'#935f5c','#b48370'),0,0,w,-bevel,w,h,0,h);
    shape(c,gradient(c,0,h,'#ffa866','#ed9160','#ecc29f'),w,-bevel,w+d,0,w+d,h,w,h);
    const n=Math.max(8,Math.round(h/(w*.067)));
    const rnd=P.rng(n+15);
    for(let i=0;i<n;i++) {
      const row=i*h/n,weight=h/n*.5*rnd();
      c.fillStyle=rnd()>.41?'#2a19263a':'#ffc99f40';
      c.beginPath(); c.moveTo(0,row); c.lineTo(w,row-bevel);
      c.lineTo(w,row-bevel+weight); c.lineTo(0,row+weight); c.fill();
      if(i%11===0) {
        c.fillStyle='#ffdcac5c'; c.fillRect(w,row-bevel,d,.7);
      }
      if(rnd()>.84) {
        c.fillStyle='#fff0bb8f'; c.fillRect(rnd()*.74*w,row,1+w*.11,.75);
      }
    }
    c.fillStyle='#28172722';
    for(let i=1;i<13;i++)c.fillRect(i*w/13,0,.7,h);
    if(!distant) shape(c,'#190e2960',0,h*.74,w,h*.56,w,h,0,h);
    c.fillStyle=distant?'#ffd9b149':'#ffd9b113';c.fillRect(0,0,w+d,h);
    c.restore();
  }

  function createScene(canvas, def) {
    const c = canvas.getContext('2d');
    const sun={...HB.abq.tune.light,...def.lighting};
    const sky = ['#092470','#436eb6','#e1b5a4'];
    const core = HB.abq.parallax?.createScene(canvas, {
      view:{anchorY:0.5}, style:{grain:0}, atmosphere:{sky}, layers:[],
    });
    const trees = Array.from({length:6}, (_, i) => trunk(def.trunkSeed + i*113));
    const woods = woodland(def.groveSeed);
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
        c.fillStyle=gradient(c,0,horizon,...def.sky); c.fillRect(0,0,W,horizon+1);
      }
    }
    function coast() {
      const d=project(0,0,def.headland);
      // Ein ferner Felssporn und ein einzelnes Segel vor der Lichtkante.
      c.beginPath(); c.moveTo(W,horizon); c.lineTo(0,horizon);
      for(let x=0;x<W+12;x+=8) {
        const u=(x-d.x)/d.k;
        const height=Math.max(0,144*Math.sin(u/606-1.6)+56*Math.cos(u/238)+24*Math.sin(u/74));
        c.lineTo(x,horizon-d.k*height);
      }
      c.lineTo(W,horizon); c.closePath(); c.fillStyle=gradient(c,horizon-85,85,'#4e6693','#9499b4'); c.fill();
      const depth=Math.max(1,ground-horizon);
      c.fillStyle=gradient(c,horizon,depth,...def.water); c.fillRect(0,horizon,W,H);
      const p=project(0,0,def.surf);
      const edge=x=>p.y+depth*(.22*Math.sin((x-p.x)/p.k/def.shorePeriod)+.05*Math.cos((x-p.x)/p.k/110));
      function spit(dye,offset) {
        c.beginPath(); c.moveTo(-2,H);
        for(let x=-2;x<=W+10;x+=8)c.lineTo(x,edge(x)+offset);
        c.lineTo(W,H); c.closePath(); c.fillStyle=dye; c.fill();
      }
      spit('#e7ffef81',-4); spit(gradient(c,horizon,depth,...def.sand),0);
      const ship=project(156,0,def.boat), x=ship.x, y=ship.y;
      const s=def.sail*ship.k;
      shape(c,'#fff9e0',x,y-s,x-s*.38,y,x,y);
      shape(c,'#eee8c2',x+2,y-s*.77,x+s*.4,y,x+2,y);
      shape(c,'#2c415f',x-s*.5,y,x+s*.52,y,x+s*.3,y+1.6,x-s*.33,y+1.6);
    }
    function spires([depth,spacing,maxH,sun,shade]) {
      const p=project(0,0,depth), step=p.k*spacing;
      const y=p.y;
      for(let i=Math.floor(-p.x/step)-2;p.x+i*step<W+2*step;i++){
        const rand=P.rng(def.trunkSeed+Math.imul(i,0x9e3779b9)+Math.round(depth*65535));
        if(rand()<def.breaks)continue;
        const x=p.x+(i+rand()*.87)*step;
        const h=p.k*maxH*(.15+.85*rand()**1.8);
        const w=step*(.51+.82*rand()), skew=(rand()-.5)*w*.32;
        c.save(); c.translate(x,y);
        shape(c,sun,-w,0,-w*.31,-h*.5,skew-w*.13,-h,skew+w*.1,-h,w*.39,-h*.38,w,0);
        shape(c,shade,-w,0,-w*.31,-h*.5,skew-w*.13,-h,skew,-h,skew-w*.08,-h*.55,w*.32,0);
        if(h>w*1.6)shape(c,shade,skew-w*.19,-h*.9,skew-w*.09,-h*1.12,skew+w*.18,-h*1.02,skew+w*.2,-h*.89);
        if(h>w*1.9) {
          c.fillStyle='#421925';
          for(let j=0;j<3;j++)c.fillRect(skew+(j-1)*w*.12,-h*.38,1.5,2.4);
        }
        c.restore();
      }
    }
    function far() {
      const p=project(0,0,def.far);
      const h=Math.max(W/2.5,H*def.plateHeight)*p.k/(normal*(1-def.far));
      const w=h*3,y=p.y-h*def.foot;
      const x=clamp(p.x-w*(.255+(.5-def.summit)*W/(Math.max(W/2.5,H*def.plateHeight)*3)),W-w-1,0);
      if(ridge.width) {
        c.drawImage(ridge,x,y,w,h);
        if(y>0) {
          c.drawImage(ridge,0,0,ridge.width,1,x,0,w,y+1);
          c.fillStyle=gradient(c,0,y,'#071940','#0a245300');c.fillRect(0,0,W,y);
        }
      } else {
        c.fillStyle=gradient(c,0,p.y,...sky); c.fillRect(0,0,W,p.y);
        shape(c,'#d17438',0,p.y-H*.16,W*.25,p.y-H*.33,W*.67,p.y,0,p.y);
      }
      c.fillStyle='#956049';c.fillRect(0,p.y-1,W,H);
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
      for(let x=left+Math.floor(-left/width)*width;x<W;x+=width) {
        c.drawImage(img,x,y-height,width+1,height+.7);
      }
      c.restore();
    }
    // Die Aufnahmen liegen als Farbplatten vor. Kontur und Licht gehören zur Szene.
    // Einmalig das Teleskop entlang der Schüssel und des Fundaments ausschneiden.
    let cutout, veil;
    function telescope() {
      const cfg=def.antenna, img=HB.abq.images.dish;
      const p=project(cfg.x,0,cfg.depth);
      const w=cfg.width*p.k,h=w*464/616;
      if(!img?.ready || p.x+w+h*sun.run<0 || p.x-w>W || p.y-h>H)return;
      if(!cutout)cutout=plate(616,464,ctx=>{
        ctx.beginPath();ctx.moveTo(2,464);ctx.lineTo(27,443);ctx.lineTo(112,436);
        ctx.lineTo(116,423);ctx.lineTo(151,368);ctx.lineTo(117,345);
        ctx.lineTo(98,311);
        ctx.bezierCurveTo(-52,131,57,3,259,35);
        ctx.bezierCurveTo(466,68,677,300,532,426);
        ctx.lineTo(614,435);ctx.lineTo(616,464);ctx.closePath();
        ctx.clip();ctx.drawImage(img,0,0);
      });
      const base=p.y, x=p.x-w*.5;
      c.save();
      const long=h*sun.run,dy=h*sun.skew;
      c.fillStyle=sun.shadow;
      c.globalAlpha=sun.cast;
      c.beginPath();c.moveTo(x,base);c.lineTo(x+w*.78+long,base+dy);
      c.quadraticCurveTo(x+w+long,base+dy,x+w*.58+long,base+dy*.57);
      c.lineTo(x+w,base-1);c.closePath();c.fill();
      c.globalAlpha=1;
      c.drawImage(cutout,x,base-h,w,h+.6);
      c.restore();
    }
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
    function architecture(row) {
      const {x:origin,y,k}=project(0,0,row.depth);
      if(y>H+500*k)return;
      // Turm, Fundament und Bewuchs verändern ihre Lage zueinander nie.
      for(const [x,ht,span] of row.items) {
        const bx=project(x,0,row.depth).x;
        if(bx+(span*1.5+ht*sun.run)*k<0 || bx>W)continue;
        // Das Fundament bleibt samt seinem Schlagschatten in der Tiefe der Fassade.
        const ex=bx+ht*k*sun.run,ey=y+ht*k*sun.skew;
        shape(c,sun.shadow,bx,y,bx+span*k,y,ex+span*k,ey,ex,ey);
        c.save(); c.translate(bx+span*k*1.39,0);c.scale(-1,1);
        monolith(c,0,y,span*k,ht*k,row.depth>def.grove);
        c.restore();
      }
      const w=def.woodWidth*k, h=def.woodHeight*k;
      c.fillStyle='#352634';c.fillRect(0,y-h*.13,W,h*.14);
      c.fillStyle='#3d30414a';c.fillRect(0,y,W,1.5*k);
      for(let i=Math.floor(-origin/w);origin+i*w<W;i++)
        c.drawImage(woods,origin+w*i,y-h,w+1,h+.7);
    }
    function lake() {
      if(def.kind==='coast')return coast();
      const p=project(0,0,def.backshore);
      const start=def.kind?horizon:p.y;
      c.fillStyle=gradient(c,start,Math.max(1,ground-start),...(def.sand||['#d59d63','#ecd2a2','#fff0c8']));
      c.fillRect(0,start-.8,W,H);
      if(def.kind)return;
      const line=project(0,0,def.shore);
      const depth=Math.max(1,line.y-p.y);
      c.fillStyle=gradient(c,p.y,depth,'#516490','#78b6b0','#ead4a6');
      c.beginPath(); c.moveTo(0,p.y-1);
      for(let x=0;x<=W+16;x+=16) {
        const v=(x-line.x)/(def.lakePeriod*line.k);
        c.lineTo(x,line.y-depth*(.32+.22*Math.cos(v*7.7)+.08*Math.sin(v*18)));
      }
      c.lineTo(W,p.y-1);c.closePath();c.fill();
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
      c.save(); c.transform(1,0,-sun.run,-sun.skew,x,y); c.globalAlpha=sun.cast;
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
      layers.push([def.antenna.depth,telescope]);
      for(const row of def.blocks)layers.push([row.depth,()=>architecture(row)]);
      for(const row of def.trees)layers.push([row[0],()=>saltTrees(row)]);
    }
    for(const row of def.cones||[])layers.push([row[0],()=>spires(row)]);
    for(const layer of def.layers)layers.push([layer.depth,()=>strip(layer)]);
    layers.sort((a,b)=>b[0]-a[0]);
    if(core)for(const [depth,paint] of layers)core.addPainter(depth,paint);
    return {
      light:sun,
      get horizon() {return def.kind?horizon:project(0,0,def.blocks.at(-1).depth).y;},
      setCamera(x,h,k) {X=x;alt=h;Z=k;core?.setCamera(x,h,k);},
      update(dt) {core?.update(dt);},
      draw(w,h) {
        W=w;H=h;horizon=H*def.horizon;
        core?.setPixelRatio(canvas.width/W);
        const camera=HB.abq.projection.create(W,H,Z,horizon,core?.toScreen||localProject);
        project=camera.project;normal=camera.normal;ground=project(0,0,0).y;
        c.save();
        if(core)core.draw();
        else for(const [,paint] of layers){c.save();paint();c.restore();}
        c.restore();
      },
      drawFront() {
        c.save(); c.globalAlpha=def.grain; c.fillStyle=grain; c.fillRect(0,0,W,H); c.restore();
      },
    };
  }
  HB.abq.createScene=createScene;
})(globalThis.HB);
