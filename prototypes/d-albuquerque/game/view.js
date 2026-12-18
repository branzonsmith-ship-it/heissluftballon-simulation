// Darstellung: Seitenansicht als 2.5D-Papiercollage mit Parallaxe-Ebenen. Liest den Spielzustand nur.
(function (HB) {
  'use strict';
  const T = HB.abq.tune, K = T.camera, A = T.art;
  const V = {};
  const VIS = A.size;           // Ballon etwas größer zeichnen als echt (Lesbarkeit); Kollision bleibt echt

  let fx = [], cam = null, shake = 0;

  const F = T.feel, E = T.feedback, Q = E.particles;
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let bumpAge = Infinity, rings = [], tremor = 0, intensity = 0;
  let fire = 0, exhaust = 0, trajectory = [], refresh = 0, lastBags, lastBurn, lastVent;
  V.respond = (g, dt) => {
    const active = g.phase === 'fly' && !g.trimming, burn = active && g.ctl.burner, vent = active && g.ctl.vent;
    const easeTo = (v, on) => v + (Number(on) - v) * (1 - Math.exp(-dt * (on ? F.attack : F.decay)));
    bumpAge += dt; tremor += dt; stepFx(dt);
    fire = easeTo(fire, burn || (g.trimming && g.ctl.burner ? F.trimBrightness : 0));
    exhaust = easeTo(exhaust, vent || (g.trimming && g.ctl.vent ? F.trimBrightness : 0));
    refresh -= dt;
    if (g.replay || g.phase !== 'fly') { trajectory = []; refresh = 0; return; }
    if (refresh <= 0 || lastBags !== g.sandbags || lastBurn !== burn || lastVent !== vent) {
      trajectory = HB.abq.sim.forecast(g); refresh = T.forecast.refresh;
      lastBags = g.sandbags; lastBurn = burn; lastVent = vent;
    }
  };

  function ghost(c, g, W, H) {
    if (!trajectory.length) return;
    const b = g.st.balloon, end = trajectory.at(-1), prev = trajectory.at(-2) || { x: b.x, alt: b.altitude };
    const [x, y] = V.toScreen(end.x, end.alt, W, H);
    const length = Math.hypot(end.x - b.x, end.alt - b.altitude) * cam.ppm;
    const cfg = T.forecast;
    if (length < cfg.minLength) return;
    const age = g.simT - (g.drops.at(-1)?.time ?? -Infinity);
    const color = age < F.bagPulse * g.L.timeScale ? A.gold : A.rim;
    const line = [{x: b.x, alt: b.altitude}, ...trajectory];
    drawLine(c, line, W, H, { color: A.ink, width: cfg.width + 0.9, alpha: cfg.opacity * 0.6, dash: [1, 5] });
    drawLine(c, line, W, H, { color, width: cfg.width, alpha: cfg.opacity, dash: [1, 5] });
    c.save(); c.translate(x, y); c.globalAlpha = cfg.opacity;
    c.rotate(Math.atan2(prev.alt - end.alt, end.x - prev.x));
    c.strokeStyle = color; c.lineWidth = cfg.width;
    c.beginPath(); c.moveTo(-6,-3.5); c.lineTo(0,0); c.lineTo(-6,3.5); c.stroke();
    c.restore();
  }

  // ---------- Kamera ----------
  function floor(W, H) {
    return Math.max(H * K.ground, H <= K.shortHeight ? K.shortFloor : K.floor);
  }
  function overviewCam(W, H, L) {
    const ppm = W * (K.mapLaunch - K.mapLeft) / -L.target.x;
    return { x: (0.5 - K.mapLaunch) * W / ppm, alt: (H * 0.5 - floor(W, H)) / ppm, ppm };
  }
  function flyCam(W, H, g) {
    const b = g.st.balloon;
    // Beim Aufstieg Boden und Ziel im Bild halten. Im Hochflug bleibt der Randzeiger.
    const normal = Math.max(W, H * K.aspect) / K.width;
    const ppm = Math.min(normal, Math.max(normal * K.zoomLimit, H * K.altitudeFit / Math.max(1, b.altitude)));
    const lead = Math.min(K.lookMax, W * K.lookFraction / ppm);
    const look = Math.max(-lead, Math.min(lead, b.vx * K.look));
    const focus = Math.max(H * (0.5 - K.focus), V.playerScale(g, W, H, normal) * 24 + K.headroom);
    const alt = Math.max(b.altitude + (focus - H / 2) / ppm + K.high, (H * 0.5 - floor(W, H)) / ppm);
    return { x: b.x + look, alt, ppm };
  }
  function lerpCam(a, b, t) {
    // Zoom logarithmisch überblenden, damit es sich wie eine Kamerafahrt anfühlt
    const ppm = Math.exp(Math.log(a.ppm) * (1 - t) + Math.log(b.ppm) * t);
    return { x: (a.x * a.ppm * (1 - t) + b.x * b.ppm * t) / ppm,
      alt: (a.alt * a.ppm * (1 - t) + b.alt * b.ppm * t) / ppm, ppm };
  }
  const ease = (t) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

  V.updateCamera = function (g, W, H, dt) {
    const ov = overviewCam(W, H, g.L);
    if (g.phase === 'done') {
      const left = Math.min(g.L.target.x, ...g.track.map(p => p.x));
      const right = Math.max(g.L.pole.x, ...g.track.map(p => p.x));
      const max = Math.max(1, g.st.balloon.maxAltitude);
      const ppm = Math.min(W * (1 - 2 * K.mapPad) / (right - left), H * K.reportHeight / max);
      ov.x = (left + right) / 2;
      ov.alt = H * K.reportLift / ppm; ov.ppm = ppm;
    }
    let target;
    if (g.phase === 'scout') target = ov;
    else if (g.phase === 'fly') target = lerpCam(ov, flyCam(W, H, g), ease(g.phaseT / K.takeoff));
    else target = lerpCam(flyCam(W, H, g), ov, ease((g.phaseT - K.reveal) / K.pullback));
    if (!cam || g.phase === 'scout') cam = target;
    else {
      const k = 1 - Math.exp(-dt * K.follow);
      cam = lerpCam(cam, target, k);
    }
    shake = Math.max(0, shake - dt * K.decay);
    return cam;
  };
  V.shake = (a) => { if (!reduced) shake = Math.max(shake, a); };
  V.bump = force => { bumpAge = 0; intensity = force; V.shake(force); };
  V.cam = () => cam;

  function sx(x, p, W) { return W / 2 + (x - cam.x) * cam.ppm * p; }
  function sy(alt, p, H) { return H / 2 + (cam.alt - alt) * cam.ppm * p; }
  V.toWorld = function (px, py, W, H) {
    return { x: cam.x + (px - W / 2) / cam.ppm, alt: cam.alt - (py - H / 2) / cam.ppm };
  };
  V.toScreen = (x, alt, W, H) => [sx(x, 1, W), sy(alt, 1, H)];

  // Kulisse (Himmel, Berge, Stadt, Bäume, Vordergrund) kommt aus der Szene: game/scene.js
  let scene = null;
  V.setScene = (sc) => { scene = sc; };
  V.horizon = () => scene.horizon;
  const S = HB.abq.sim, ink = '#201719';
  function stroke(c, color, width, ...pts) {
    c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.stroke();
  }
  function ellipse(c,x,y,rx,ry,color) {
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,2*Math.PI); c.fill();
  }
  function key(c,x,y,s) {
    c.save(); c.translate(x,y); c.scale(s,s); c.rotate(-0.74);
    for(const [color,w] of [[ink,3.6],['#ffcc42',1.8]]) {
      stroke(c,color,w, -2,0,7,0,7,3); stroke(c,color,w, 4,0,4,2);
      c.beginPath(); c.arc(-5,0,3.5,0,Math.PI*2); c.stroke();
    }
    c.restore();
  }

  // Seidenbahnen über einem gemeinsamen Profil. Die Falten werden zum Äquator hin breiter.
  function balloon(c,x,y,s,g) {
    const age=g.phaseT, r=g.result;
    const bad=r && (['strom','river','flugzeug'].includes(r.reason) || (r.reason==='landed' && !r.soft && !r.home));
    const fall=bad ? E.flop*ease(age/Q.ring) : 0;
    const bounce=reduced ? 0 : intensity*Math.exp(-bumpAge*E.settle)*Math.sin(Math.min(bumpAge,1)*E.spring);
    const breath=fire*F.expand*(1+F.breath*Math.sin(age*F.pulse))-exhaust*F.contract;
    c.save(); c.translate(x,y); c.scale(s,s);
    c.rotate(fall + bounce*E.squash*0.2);
    c.scale(1+breath+fall*0.22,1+breath*0.62-E.squash*bounce-fall);
    const shape=new Path2D();
    shape.moveTo(-1.72,-4.35); shape.bezierCurveTo(-3.3,-7.2,-8.4,-9.6,-8.4,-15.65);
    shape.bezierCurveTo(-8.4,-20.4,-5.7,-24,0,-24);
    shape.bezierCurveTo(5.7,-24,8.4,-20.4,8.4,-15.65);
    shape.bezierCurveTo(8.4,-9.6,3.3,-7.2,1.72,-4.35); shape.closePath();
    c.save(); c.clip(shape);
    const silk=c.createLinearGradient(-8.6,-14,8.5,-18);
    for(const [p,col] of [[0,'#2d1220'],[.16,'#67121d'],[.42,'#c71a0b'],[.66,'#ff4013'],[.84,'#ff7634'],[1,'#ffe19a']]) silk.addColorStop(p,col);
    c.fillStyle=silk; c.fillRect(-10,-25,20,22);
    for(let i=-6;i<=6;i++){
      const u=Math.sin(i*Math.PI/12);
      c.beginPath(); c.moveTo(u*0.3,-24); c.bezierCurveTo(u*6,-23.9,u*8.4,-20,u*8.4,-15.65);
      c.bezierCurveTo(u*8.4,-10,u*3.3,-7,u*1.72,-4.35);
      c.lineWidth=.21; c.strokeStyle='rgba(62,5,12,.23)'; c.stroke();
      c.save(); c.translate(0.13,0); c.lineWidth=.105; c.strokeStyle='rgba(255,215,121,.32)'; c.stroke(); c.restore();
    }
    for (let j=0;j<9;j++) stroke(c,'rgba(49,16,10,.21)',.052,-10,-6-j*2,0,-5-j*2,10,-6-j*2);
    const belly=c.createLinearGradient(0,-16,0,-4);
    belly.addColorStop(0,'#4e010000'); belly.addColorStop(1,'#210716ca'); c.fillStyle=belly; c.fillRect(-10,-17,20,14);
    const heat=Math.max(0,Math.min(1,(g.st.balloon.innerTemp-g.st.derived.outsideTemp-F.hot)/F.range));
    const glow=c.createRadialGradient(0,-5,0,0,-6,15);
    glow.addColorStop(0,'#ffffb3'); glow.addColorStop(.42,'#ff892c'); glow.addColorStop(1,'#ff310000');
    c.globalCompositeOperation='screen'; c.globalAlpha=Math.min(1,heat*F.heatGlow+fire*F.bloom);
    c.fillStyle=glow; c.fillRect(-10,-24,20,20);
    c.restore();
    if(exhaust>.025){
      for(let i=-1;i<=1;i++) {
        const f=(age*F.ventFlow+(i+1)/3)%1;
        c.globalAlpha=exhaust*(1-f);
        stroke(c,A.rim,.28, i,-24.3,1.8*i,-25-f*F.plume/s);
      }
      c.globalAlpha=1;
    }
    for(const i of [-1,1]) stroke(c,ink,.12, i*1.75,-4.5,i*0.95,-1);
    stroke(c,'#30121b',.58,-1.7,-4.5,1.7,-4.5);
    if(fire>.02){
      const flame=fire*F.flame*(1+F.flutter*Math.cos(age*F.flicker));
      ellipse(c,0,-2.1-flame/2,.67,flame/2,'#ffaf29');
      ellipse(c,0,-2.1-flame/3,.35,flame/3,'#ffffda');
    }
    c.fillStyle=ink; c.fillRect(-1.15,-1.46,2.3,1.46);
    c.fillStyle='#aa6134'; c.fillRect(.38,-1.36,.74,1.17);
    ellipse(c,-.38,-1.88,.37,.52,ink);
    for(let i=0;i<g.sandbags;i++)ellipse(c,-1.1+i*.83,-.63,.24,.43,'#e1a15e');
    if(g.key)key(c,0,1.25,.25);
    c.restore();
  }

  function field(c,g,W,H){
    const L=g.L, k=cam.ppm, y=sy(0,1,H), X=x=>sx(x,1,W);
    const river=X(L.river.x0);
    const bank=X(L.river.x1), width=bank-river;
    if (river<W+width && bank>-width) {
      const current=c.createLinearGradient(0,y-18,0,y+H*.056);
      current.addColorStop(0,'#8dc3c5'); current.addColorStop(.63,'#36558a'); current.addColorStop(1,'#21395c00');
      c.beginPath(); c.moveTo(river+width*.93,y-23);
      c.bezierCurveTo(river+width*.85,y-13,river,y-14,river,y);
      c.quadraticCurveTo(river+5,y+15,river-width*.42,y+H*.06);
      c.lineTo(bank-width*.21,y+H*.06);
      c.bezierCurveTo(bank+width*.39,y-4,bank-width*.41,y-5,river+width*.93,y-23);
      c.fillStyle=current; c.fill();
    }
    for(const wire of L.lines){
      for(const wx of [wire.x0,wire.x1]){
        const x=X(wx);stroke(c,ink,1.8,x,y,x,y-wire.h*k-3);
        stroke(c,ink,1.4,x-5,y-wire.h*k,x+5,y-wire.h*k);
      }
      stroke(c,ink,1,X(wire.x0),y-wire.h*k,X(wire.x1),y-wire.h*k);
    }
    const tx=X(L.target.x), r=Math.max(15,k*L.target.r);
    const h=Math.min(r*.28,9);
    for(const d of [-1,1])stroke(c,'#dd3015',Math.max(3,h*.61),tx+d*r,y-h,tx-d*r,y+h);
    const left=X(L.field.x0), right=X(L.field.x1);
    if(g.key || g.result){
      c.fillStyle='#bcad58';c.fillRect(left,y-2,right-left,5);
      stroke(c,'#faf8dd',2,left,y,right,y);
    }
    const dir=Math.sign(S.windAt(g,0,3)) || -1;
    for(const x of [left,right]){
      const height=Math.max(10,8*k);
      stroke(c,ink,1,x,y,x,y-height);
      const flap=Math.sin(g.phaseT*A.flagRate)*1.3;
      for(let i=0;i<4;i++)stroke(c,i%2 ? A.rim : A.red,3.6-i*.35,x+dir*i*3,y-height+flap*i/4,x+dir*(i+1)*3,y-height+flap*(i+1)/4);
    }
    const px=X(L.pole.x), py=y-L.pole.h*k;
    stroke(c,'#302324',1.6,px,y,px,py,px+5,py);
    stroke(c,'#33222290',1,px,y,px-L.pole.h*k*1.8,y+1);
    if(!g.key)key(c,px,py,Math.min(1.3,Math.max(.7,k*.55)));
    const b=g.st.balloon;
    const shadow=Math.min(1,Math.max(0,1-b.altitude/115));
    c.save();c.globalAlpha=.52*shadow;
    ellipse(c,X(b.x-b.altitude*.94)-V.playerScale(g,W,H)*5,y+1,V.playerScale(g,W,H)*10,2+shadow,'#221d28');c.restore();
  }

  // Der Wagen fährt los, sobald der Schlüssel am Korb hängt.
  // Sein Weg folgt nur der aufgezeichneten Flugzeit und funktioniert auch rückwärts beim Sichten.
  function wagon(c,g,W,H) {
    const D=T.car;
    const age=g.key?(g.simT-g.keyAt)/g.L.timeScale+(g.phase==='done'?g.phaseT:0):-1;
    const t=Math.max(0,Math.min(1,(age-D.wait)/D.drive));
    const at=g.L.pole.x+D.park;
    const travel=ease(t)*(D.home-at);
    const x=sx(at+travel,1,W),y=sy(0,1,H)+D.drop;
    const s=Math.max(D.min,Math.min(D.max,cam.ppm*D.size));
    if(x < -100*s || x>W+120*s)return;
    const blink=age>=0 && age<D.wait && age%D.beat<D.flash;
    const speed=t*(1-t)*4;
    c.save(); c.translate(x,y); c.scale(s,s);
    function poly(color,...p) {
      c.beginPath(); c.moveTo(p[0],p[1]);
      for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
      c.closePath(); c.fillStyle=color; c.fill();
    }
    poly('#292330ce',-72,-3,-50,-5,-11,-4,18,0,-18,0);
    if(speed>0 && !reduced) {
      for(let i=0;i<D.dust;i++) {
        const f=(t*D.billows+i/D.dust)%1;
        c.globalAlpha=.6*speed*(1-f);
        ellipse(c,14+f*62,-2-f*(4+Math.sin(i*17)*3),4+f*9,2+f*3,'#c7a773');
      }
      c.globalAlpha=1;
    }
    c.save();
    c.translate(0,-Math.abs(Math.sin(t*D.bounce))*speed*D.spring);
    // Elfenbeinfarbener Kombi mit Gepäckträger und einer Leiter auf dem Dach.
    poly('#302526',-23,-6,-22,-9,-11,-10,-4,-16,17,-16,21,-10,21,-3,-22,-3);
    poly('#ffedae',-22,-7,-22,-9,-11,-10,-4,-16,17,-16,20,-10,20,-5,-22,-5);
    poly('#193143',-10,-10,-3,-15,16,-15,18,-10);
    stroke(c,'#d7c38c',1,3,-15,3,-10); stroke(c,'#d7c38c',1,10,-15,10,-10);
    stroke(c,'#87361f',2,-22,-7,19,-7); stroke(c,'#f3d9a1',1,-23,-4,21,-4);
    stroke(c,ink,1,-1,-16,-1,-18,14,-18,14,-16); stroke(c,'#683b28',1.4,-5,-19,18,-19);
    stroke(c,blink?'#ff8b16':'#ca2215',2,20,-9,20,-5);
    stroke(c,'#fff9e6',2,-22,-9,-22,-6);
    c.restore();
    for(const ax of [-14,13]) {
      ellipse(c,ax,-3.6,3.8,3.8,'#141623');
      ellipse(c,ax,-3.6,1.85,1.85,'#d2c19a');
      const a=travel/3.8;
      stroke(c,ink,.65,ax,-3.6,ax+1.8*Math.sin(a),-3.6+1.8*Math.cos(a));
    }
    if(blink) {
      poly('#fffccbca',-22,-9,-64,-11,-64,-3,-22,-6);
      ellipse(c,-22,-7,3.5,3.5,'white');
    }
    c.restore();
    // Nach der Landung lässt der Wagen selbst eine Sonde steigen.
    if(g.phase==='done' && t===1 && g.phaseT>D.probeWait) {
      const elapsed=g.phaseT-D.probeWait;
      const h=T.start.probeSpeed*elapsed*D.probeRate;
      if(h>T.world.pilotTop)return;
      let p=D.home;
      const n=Math.ceil(h/D.step), dt=elapsed*D.probeRate/n;
      for(let i=0;i<n;i++)p+=g.wind.wind(p,h*(i+.5)/n,g.simT+i*dt).u*dt;
      const px=sx(p,1,W);
      const py=y-s*19-h*cam.ppm;
      stroke(c,ink,.8,px,py,px+1,py+10);
      ellipse(c,px,py,4.2,5.1,'#fffef1');
    }
  }

  function objects(c,g,W,H){
    const bd=g.birds;
    for(let i=0;i<bd.n;i++){
      const x=sx(bd.x+(i-bd.n/2)*5+Math.sin(i*7.3)*bd.scatter*40,1,W);
      const y=sy(bd.alt-Math.abs(i-bd.n/2)*2.2+Math.cos(i*3.1)*bd.scatter*30,1,H);
      const f=Math.sin(g.phaseT*A.wingRate+i)*1.7;
      stroke(c,ink,.9,x-3,y-f,x,y,x+3,y-f);
    }
    if(g.plane.wait<=0) {
      const p=g.plane;
      c.save();c.translate(sx(p.x,1,W),sy(p.alt,1,H));c.scale(p.dir*cam.ppm,cam.ppm);
      stroke(c,A.rim,2,-7,-3,-5,0,7,0);
      stroke(c,ink,.7,-6,.8,6,.8);stroke(c,ink,1.6,-3,-2,2,0,-3,3);c.restore();
    }
    if(!g.replay && g.phase!=='done') for(const p of g.pibals){
      // Beim Start läuft die Messung weiter. Die Spur verschwindet nach der höchsten Messschicht.
      const above = p.alt - S.BANDS*S.BAND;
      const fade = 1 - ease(above/(T.start.probeSpeed*g.L.timeScale*T.start.trailFade));
      if(fade<=0)continue;
      drawLine(c,p.trail,W,H,{color:A.rim,width:1.2,dash:[1,5],alpha:T.start.trailOpacity*fade});
      const x=sx(p.x,1,W), y=sy(p.alt,1,H);
      c.save(); c.globalAlpha=fade;
      stroke(c,ink,.7,x,y,x+1,y+11); ellipse(c,x,y,4.2,5.1,'#ffffef'); c.restore();
    }
    for(const bag of g.drops) {
      c.save(); c.translate(sx(bag.x,1,W),sy(bag.alt,1,H)); c.rotate(bag.landed?1.4:bag.spin);
      const w=F.bagSize;
      c.fillStyle='#714220'; c.fillRect(-w*.4,-w,w*.8,w);
      c.fillStyle='#e49b41'; c.fillRect(0,-w,w*.4,w);
      c.restore();
    }
    if(g.marker){
      const m=g.marker,x=sx(m.x,1,W),y=sy(m.alt,1,H);
      if(!m.landed) stroke(c,A.red,2,x,y,x+2,y-9,x-1,y-15);
      ellipse(c,x,y,3,3,ink);
    }
  }

  function drawLine(ctx, pts, W, H, style) {
    if (pts.length < 2) return;
    ctx.save(); ctx.strokeStyle = style.color; ctx.lineWidth = style.width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (style.dash) ctx.setLineDash(style.dash);
    ctx.globalAlpha = style.alpha == null ? 1 : style.alpha;
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, sx(q.x, 1, W), sy(q.alt, 1, H)));
    ctx.stroke(); ctx.restore();
  }
  V.burst = function (x, alt, kind, n) {
    const COL = { spark: ['#fff27a', '#ffb000', '#ffffff'], splash: ['#8fc4e8', '#ffffff', '#4f8fb8'], sand: ['#c9b48a', '#a68b5b'], feather: ['#2b2b2b', '#777'] }[kind];
    if (kind === 'splash' || kind === 'spark') rings.push({x, alt, age: 0});
    if (reduced) n = Math.ceil(n / Q.reducedDivisor);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Q.kick + Math.random() * Q.speed;
      fx.push({ x, alt, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v + (kind === 'splash' ? Q.splash : 0), spin: Math.sin(i) * Q.spin, life: 1, color: COL[i % COL.length], kind });
    }
  };
  function stepFx(dt) {
    for (const ring of rings) ring.age += dt;
    rings = rings.filter(r => r.age < Q.ring);
    for (const f of fx) {
      f.life -= dt / Q.lifetime;
      f.vy -= (f.kind === 'feather' ? Q.air : Q.gravity) * dt;
      f.vx *= 1 - dt * Q.drag; f.x += f.vx * dt; f.alt += f.vy * dt;
    }
    fx = fx.filter((f) => f.life > 0);
  }
  function drawFx(ctx, W, H) {
    ctx.save(); ctx.strokeStyle = A.rim; ctx.lineWidth = 3;
    for (const r of rings) {
      const t = r.age / Q.ring;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.arc(sx(r.x, 1, W), sy(r.alt, 1, H), Q.reach * Math.sqrt(t), 0, Math.PI * 2); ctx.stroke();
    }
    for (const f of fx) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5)); ctx.fillStyle = f.color;
      const x = sx(f.x, 1, W), y = sy(f.alt, 1, H);
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.life * f.spin);
      const w = Q.chip;
      ctx.fillRect(-w / 2, -Q.chip / 2, w, Q.chip); ctx.restore();
    }
    ctx.restore();
  }

  // Die Gondel bleibt auch am oberen Umkehrpunkt erkennbar.
  V.playerScale = function(g,W,H,ppm=cam?.ppm || 1) {
    const scout = Math.min(H*A.scoutHeight,A.maxHeight,W*A.scoutWidth);
    const flight = Math.max(ppm*VIS*24,Math.min(A.minHeight,H*A.flightHeight,W*A.flightWidth));
    if(g.replay)return T.replay.hero/24;
    if(g.phase==='done')return (flight+(A.heroEnd-flight)*ease((g.phaseT-K.reveal)/K.pullback))/24;
    return (scout+(flight-scout)*(g.phase==='scout'?0:ease(g.phaseT/K.takeoff)))/24;
  };
  V.draw = function(c,g,W,H,dt,quiet=false){
    const base=cam;
    if(shake>0){
      const a=K.shake*shake/cam.ppm;
      cam={...base,x:base.x+Math.sin(tremor*E.spring*2)*a,alt:base.alt+Math.sin(tremor*E.spring*3)*a};
    }
    scene.setCamera(cam.x,cam.alt,cam.ppm);
    scene.update(dt); scene.draw(W,H);
    field(c,g,W,H);
    wagon(c,g,W,H);
    if(g.replay || g.phase==='done'){
      const R=T.replay;
      const style=g.replay ? {width:R.path} : {width:R.path*.87,dash:[4,3]};
      drawLine(c,g.track,W,H,{...style,width:style.width+1.25,color:R.shadow,alpha:R.alpha});
      drawLine(c,g.track,W,H,{...style,color:R.stroke});
    }
    if(!quiet)ghost(c,g,W,H);
    objects(c,g,W,H);
    const b=g.st.balloon;
    balloon(c,sx(b.x,1,W),sy(b.altitude,1,H),V.playerScale(g,W,H),g);
    drawFx(c,W,H);scene.drawFront();
    cam=base;
  };
  V.reset=()=>{bumpAge=Infinity;intensity=0;rings=[];fire=exhaust=refresh=0;trajectory=[];fx=[];cam=null;shake=0;};
  HB.abq.view=V;
})(globalThis.HB);
