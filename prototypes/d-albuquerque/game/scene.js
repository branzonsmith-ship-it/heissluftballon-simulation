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

  function shed(c, x, y, w) {
    c.save(); c.translate(x,y); c.scale(w/42,w/42);
    shape(c, '#332a32', -60,-3, -9,-1, 0,-12, 12,-4, 0,0,-42,0);
    c.fillStyle = '#ffdc89'; c.fillRect(0,-7,34,7);
    shape(c,'#ffeeb1',34,0,34,-7,38,-13,42,-7,42,0);
    shape(c,'#d33a1e',0,-7,4,-13,38,-13,34,-7);
    c.fillStyle='#411e23'; c.fillRect(36.8,-4.5,2.4,4.5);
    c.fillStyle='#af2a19';
    for(let i=2;i<34;i+=2) c.fillRect(i,-10,0.36,3);
    c.restore();
  }

  function createScene(canvas, def) {
    const c = canvas.getContext('2d');
    const sky = ['#092470','#436eb6','#e1b5a4'];
    const core = HB.abq.parallax?.createScene(canvas, {
      view:{anchorY:0.5}, style:{grain:0}, atmosphere:{sky,farScale:def.farScale}, layers:[],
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
    let X=0, alt=0, Z=1, W=0, H=0, ground=0, horizon=0, project;
    function localProject(x, h, depth) {
      const k = Z * (depth < 0 ? 1 - depth * 0.5 : 1 + (def.farScale - 1) * depth);
      return { x:W/2+(x-X*(1-depth))*k, y:H/2-(h-alt*(1-depth))*k, k };
    }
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
        const height=Math.max(0,42*Math.sin(u/179-1.6)+16*Math.cos(u/71)+7*Math.sin(u/22));
        c.lineTo(x,horizon-d.k*height);
      }
      c.lineTo(W,horizon); c.closePath(); c.fillStyle=gradient(c,horizon-85,85,'#4e6693','#9499b4'); c.fill();
      const depth=Math.max(1,ground-horizon);
      c.fillStyle=gradient(c,horizon,depth,...def.water); c.fillRect(0,horizon,W,H);
      const p=project(0,0,def.surf);
      const edge=x=>horizon+depth*(.59+.22*Math.sin((x-p.x)/p.k/def.shorePeriod)+.05*Math.cos((x-p.x)/p.k/74));
      function spit(dye,offset) {
        c.beginPath(); c.moveTo(-2,H);
        for(let x=-2;x<=W+10;x+=8)c.lineTo(x,edge(x)+offset);
        c.lineTo(W,H); c.closePath(); c.fillStyle=dye; c.fill();
      }
      spit('#e7ffef81',-4); spit(gradient(c,horizon,depth,...def.sand),0);
      const ship=project(75,0,def.boat), x=ship.x, y=horizon+depth*.086;
      const s=def.sail*ship.k;
      shape(c,'#fff9e0',x,y-s,x-s*.38,y,x,y);
      shape(c,'#eee8c2',x+2,y-s*.77,x+s*.4,y,x+2,y);
      shape(c,'#2c415f',x-s*.5,y,x+s*.52,y,x+s*.3,y+1.6,x-s*.33,y+1.6);
    }
    function spires([depth,spacing,maxH,sun,shade]) {
      const p=project(0,0,depth), step=p.k*spacing;
      const y=horizon+1;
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
      const h = Math.max(W/2.65, H*def.plateHeight) * clamp(1 + 0.095*Math.log(Z*490/W),.94,1.14);
      const w = h * 3, y = horizon - h*def.foot;
      const x = clamp(W*def.summit - 0.255*w + (project(0,0,def.far).x-W/2), W-w-1, 0);
      if (ridge.width) {
        c.drawImage(ridge, x, y, w, h);
        if (y > 0) {
          c.drawImage(ridge,0,0,ridge.width,1,x,0,w,y+1);
          c.fillStyle=gradient(c,0,y,'#071940','#0a245300'); c.fillRect(0,0,W,y);
        }
      } else {
        c.fillStyle=gradient(c,0,horizon,...sky); c.fillRect(0,0,W,horizon);
        shape(c,'#d17438',0,horizon-H*0.16,W*0.25,horizon-H*0.33,W*0.67,horizon,0,horizon);
      }
    }
    // Alle Anker und Breiten folgen derselben Projektion wie das Flugfeld.
    // Eine Kachel hat eine feste Breite in Metern und kann den ganzen Horizont ausfüllen.
    function strip(layer) {
      const img=HB.abq.images[layer.art];
      if(!img?.width)return;
      const p=project(layer.x,0,layer.depth);
      const width=p.k*layer.width;
      const height=layer.height?p.k*layer.height:width*img.height/img.width;
      const y=horizon+(ground-horizon)*layer.base;
      const step=width*(layer.gap||1);
      const start=p.x-width/2;
      c.save();
      c.globalAlpha=layer.opacity;
      for(let x=start+Math.floor(-start/step)*step;x<W;x+=step) {
        if(x+width<=0)continue;
        c.drawImage(img,x,y-height,width+(layer.gap?0:1),height+.7);
        if(layer.foot) {
          c.fillStyle=layer.foot;
          c.fillRect(x,y,width+1,H);
        }
      }
      c.restore();
    }
    function architecture() {
      for(const [x,ht,span] of def.blocks) {
        const distant = ht < 150;
        const {x:bx,k}=project(x,0,distant?def.grove:def.middle);
        if (bx + span*k*1.5 < 0 || bx > W) continue;
        monolith(c,bx,horizon+1,span*k,ht*k,distant);
      }
      const {x,k}=project(0,0,def.grove);
      const w=def.woodWidth*k, h=w*0.044;
      for(let i=Math.floor(-x/w);x+i*w<W;i++) {
        c.drawImage(woods,x+w*i,horizon-h*0.78,w+1,h);
      }
    }
    function lake() {
      if(def.kind==='coast')return coast();
      if(def.kind) {
        c.fillStyle=gradient(c,horizon,Math.max(1,ground-horizon),...(def.sand||['#c8af96','#ebd9b8']));
        c.fillRect(0,horizon,W,H); return;
      }
      c.fillStyle = gradient(c,horizon,Math.max(1,ground-horizon), '#f2ce9f','#e8d7b4','#fff0c8');
      c.fillRect(0,horizon,W,H);
      // Ufer in der Ferne. Der eigentliche Fluss liegt in der Spielebene.
      const offset=project(0,0,def.far).x;
      c.beginPath(); c.moveTo(0,horizon);
      for(let x=0;x<=W+16;x+=16) {
        c.lineTo(x,horizon+H*(.011+.008*Math.cos((x-offset)/(def.lakePeriod*project(0,0,def.far).k)*7.7)+.002*Math.cos((x-offset)/(def.lakePeriod*project(0,0,def.far).k)*18)));
      }
      c.lineTo(W,horizon); c.closePath();
      c.fillStyle=gradient(c,horizon,H*.021,'#6b86ac','#7fc4b9','#dad6a3'); c.fill();
      const p=project(0,0,def.salt), y=horizon+(ground-horizon)*0.46;
      // Eine einzelne Messstation mit einem Schatten, der viel größer ist als das Haus.
      shed(c, p.x+76*p.k, y, clamp(23*p.k,16,96));
      for(let i=-16;i<=17;i++) {
        const x=p.x+(i*82+Math.sin(i*81)*29-34)*p.k;
        if(x < -120 || x>W+120 || i===1 || i===2 || i%6===0) continue;
        const s=(12+Math.sin(i*24)*6)*p.k;
        const ty=y+(Math.sin(i*3.4)*0.24+0.12)*(ground-horizon);
        tree(i, x,ty,s);
      }
    }
    function tree(i,x,y,s) {
      const img=trees[Math.abs(i)%trees.length];
      c.imageSmoothingQuality="high";
      c.save(); c.transform(1,0,2.7,0.105,x,y); c.globalAlpha=0.78;
      c.drawImage(img,-s*0.43,-s,s*0.86,s); c.restore();
      c.drawImage(img,x-s*0.43,y-s,s*0.86,s);
      c.imageSmoothingQuality='low';
    }
    function plain() {
      const p=project(0,0,0);
      const y=ground, k=p.k;
      if(!def.kind)for(const [i,t] of [-950,-792,-617,-545,-464,-232,-154,116,261,405,435,642,706].entries()) {
        const tx=p.x+t*k;
        if (tx < -100 || tx > W+220) continue;
        const h = (24+10*Math.sin(24*i))*k;
        tree(i+3, tx, y-H*0.019, h);
      }
      const a=project(0,0,def.bank);
      const top=y+H*0.044;
      const bottom=y+H*0.155;
      function bank(y, amp, period, color, pan) {
        const f=x=>y+amp*(Math.sin((x-pan)/period)+0.4*Math.cos((x-pan)/period*2.7));
        c.beginPath(); c.moveTo(-2,H+1);
        for(let x=-2;x<W+10;x+=8) c.lineTo(x,f(x));
        c.lineTo(W+1,H+1);c.closePath();c.fillStyle=color;c.fill();
      }
      bank(top,H*.012,def.ridgePeriod*a.k,gradient(c,top,H*.082,...(def.dunes||['#f8d471','#c09048','#67532d'])),a.x);
      bank(top+H*.049,H*.026,def.ridgePeriod*a.k*.8,gradient(c,top,H*.12,'#7c7339','#3a431f','#1a2923'),a.x);
      const front=project(0,0,def.near);
      const w=def.grassPeriod*front.k, h=H*def.reedHeight;
      for(let i=Math.floor(-front.x/w);front.x+i*w<W;i++) c.drawImage(brush,front.x+i*w,bottom-h*.86,w+1,h);
      bank(bottom,H*.008,def.ridgePeriod*front.k*.46,gradient(c,bottom,H*.142,'#172024','#07101c'),front.x);
    }
    const layers=[[.98,backdrop],[def.salt,lake],[0,plain]];
    if(!def.kind)layers.push([def.grove,architecture]);
    for(const row of def.cones||[])layers.push([row[0],()=>spires(row)]);
    for (const layer of def.layers) layers.push([layer.depth,()=>strip(layer)]);
    layers.sort((a,b)=>b[0]-a[0]);
    if (core) for (const [depth,paint] of layers) core.addPainter(depth,api=>{project=api.toScreen;paint();});
    return {
      get horizon() { return horizon; },
      setCamera(x,h,k) { X=x; alt=h; Z=k; core?.setCamera(x,h,k); },
      update(dt) { core?.update(dt); },
      draw(w, h) {
        W=w; H=h; ground=H/2+alt*Z;
        horizon=H*def.horizon+(ground-H*0.717)*def.rise;
        horizon=Math.min(ground-H*0.06,horizon);
        c.save();
        if(core){core.setPixelRatio(canvas.width/W);core.draw();}
        else {project=localProject; for(const [,paint] of layers)paint();}
        c.restore();
      },
      drawFront() {
        c.save(); c.globalAlpha=def.grain; c.fillStyle=grain; c.fillRect(0,0,W,H); c.restore();
      },
    };
  }
  HB.abq.createScene=createScene;
})(globalThis.HB);
