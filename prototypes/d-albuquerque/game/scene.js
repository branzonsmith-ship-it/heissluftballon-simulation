// Scherenschnitt. Jede Kulissenebene bewegt sich mit ihrer eigenen Tiefe.
(function (HB) {
  'use strict';
  const P = HB.abq.paper;
  function createScene(canvas, sceneJSON) {
    const c = canvas.getContext('2d'), D = sceneJSON;
    let x = 0, h = 0, z = 1, t = 0, W, H, ground;
    const poly = (pts, col, edge = 0) => {
      c.beginPath();
      for (const [px, py] of pts) c.lineTo(px,py);
      c.closePath();
      if (edge) { c.lineJoin = 'round'; c.strokeStyle = D.paper; c.lineWidth = edge; c.stroke(); }
      c.fillStyle = col; c.fill();
    };
    const layers = D.layers.map((l,i) => {
      const r = P.rng(l.seed), points = [];
      let at = -5;
      while (at < 6) {
        const w = 0.14 + r()*0.32;
        const top = 0.36 + r()*0.62;
        const left = top * (0.66+r()*0.26);
        points.push([at,0.12+r()*0.16],[at+w*0.24,left],[at+w*0.31,top],
          [at+w*0.43,top+0.02],[at+w*0.46,top-0.045],[at+w*(i?0.76:0.52),top-0.03],
          [at+w*0.84,left*0.68],[at+w*0.88,left*0.63]);
        at+=w;
      }
      return {...l, points};
    });
    function mountains(l, base, scale) {
      const y = base-l.base*scale, shift = W*0.5-x*z*l.depth, size = Math.max(W,H*1.35);
      const points = l.points.map(([u,v])=>[shift+u*size,y-v*scale*l.height]).filter(p=>p[0]>-size && p[0]<W+size);
      if (points.length < 2) return;
      c.save();
      poly([[points[0][0],H],...points,[points[points.length-1][0],H]],l.color,3);
      c.clip();
      // Aus jeder Bruchkante fällt ein scharf geschnittener Schatten ins Tal.
      for (let i=1;i<points.length;i++) {
        const [a,b]=points[i-1],[u,v]=points[i], dh=scale*l.height;
        if (u<0 || a>W || b>=v) continue;
        poly([[a,b],[u,v],[u+dh*0.34,v+dh*0.7],[a+dh*0.12,b+dh*0.36],[a+dh*0.15,b+dh*0.53]],l.shade);
      }
      c.globalAlpha=0.25; c.fillStyle=P.tone(); c.fillRect(0,0,W,H);
      c.restore();
    }
    function draw() {
      W=canvas.clientWidth; H=canvas.clientHeight;
      ground = H/2 + h*z;
      const base = Math.min(H*1.17,H*0.74+(ground-H*0.74)*0.22), size = Math.min(H,W*1.14);
      const sky = c.createLinearGradient(0,0,0,base);
      D.sky.forEach((v,i)=>sky.addColorStop([0,0.37,0.87][i],v));
      c.fillStyle=sky; c.fillRect(-18,-18,W+36,H+36);
      const sunX=W*0.36-x*z*0.024, sunY=base-size*0.47, R=size*0.131;
      c.save(); c.translate(sunX,sunY);
      c.globalAlpha=HB.abq.tuning.print.foil;
      for (let i=0;i<24;i++) { c.rotate(Math.PI/12); poly([[0,0],[W*2,0],[W*2,W*0.14]],D.paper); }
      c.globalAlpha=1;
      P.cut(c,k=>k.arc(0,0,R,0,Math.PI*2),D.sun,{border:2,tone:false,shadow:false,edge:D.paper});
      c.clip(); c.fillStyle='#ff9646';
      for(let j=0;j<7;j++) c.fillRect(-R,j*R*0.15,2*R,(j+1)*R*0.018);
      c.restore();
      const r=P.rng(691);
      for (let i=0;i<11;i++) {
        const u=((r()*W*1.5-x*z*0.046-t*3)%(W*1.5)+W*1.5)%(W*1.5)-W*0.24;
        const v=base-size*(0.39+r()*0.33), w=size*(0.09+r()*0.25);
        if (v<0 || (v<88 && u<265)) continue;
        c.save(); c.translate(u,v); c.scale(w,w); c.globalAlpha=0.78;
        poly([[0,0],[0.2,-0.01],[0.32,-0.065],[0.52,-0.069],[0.59,-0.12],[0.68,-0.118],[0.83,-0.026],[1,0],[0.68,0.016]],D.paper);
        c.restore();
      }
      for(const l of layers) mountains(l,base,size);
      // Adobe-Häuser und Pappeln am Fluss. Gleiches Stadtbild bei jedem Start.
      if (ground < H+size*0.28) {
        const b=Math.min(ground,base+size*0.065), unit=Math.max(0.65,size/610);
        c.save(); c.translate(0,b);
        for(let i=-85;i<90;i++) {
          const u=(i*34*unit-x*z*0.57)+W/2, a=(9+r()*38)*unit, v=(26+r()*22)*unit;
          const wall=r()>0.6?'#de7038':'#faac58';
          if (u<-90 || u>W+10) continue;
          poly([[u,8],[u,-a],[u+v*0.63,-a],[u+v*0.63,-a*0.78],[u+v,-a*0.78],[u+v,8]],wall,1.8);
          c.fillStyle='#813338'; c.fillRect(u,-a,v*0.23,a+6);
          for(let j=0;j<3;j++) c.fillRect(u+v*(0.28+j*0.12),-a*0.8,v*0.06,4*unit);
          if (i%5===0) {
            poly([[u-7*unit,4],[u-12*unit,-a],[u,-a-27*unit],[u+9*unit,-a],[u+5*unit,4]],'#203e40',1.8);
            poly([[u,-a-23*unit],[u+8*unit,-a],[u,0]],'#638155');
          }
        }
        c.restore();
      }
    }
    function drawFront() {
      if(ground>H) return;
      const r=P.rng(512), unit=Math.min(H/580,1.75);
      c.save(); c.translate(0,H);
      const step=155*unit;
      for(let i=-70;i<=70;i++) {
        const u=i*step-x*z*1.19, w=unit*(0.6+r()*0.68);
        if(u<-120 || u>W+120) continue;
        c.save();c.translate(u,0);c.scale(w,w);
        for(let j=-4;j<=4;j++) {
          const a=j*15, v=-70+Math.abs(j)*9;
          poly([[0,3],[a*0.52-7,v*0.5],[a,v],[a*0.54+6,v*0.5],[9,4]],j%2?'#203941':'#18263a',1);
        }
        c.restore();
      }
      c.restore();
    }
    return {setCamera(cx,ch,zoom){x=cx;h=ch;z=zoom;},update(dt){t+=dt;},draw,drawFront};
  }
  HB.abq.createScene=createScene;
})(globalThis.HB = globalThis.HB || {});
