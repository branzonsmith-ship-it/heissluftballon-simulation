// Darstellung: Seitenansicht als 2.5D-Papiercollage mit Parallaxe-Ebenen. Liest den Spielzustand nur.
(function (HB) {
  'use strict';
  const P = HB.abq.paper;
  const V = {};
  let fire = 0, recoil = 0;
  V.kick = () => { recoil = T.flame.recoil; };
  const ENV_R = 8.7;          // Hüllenradius in m (aus 2800 m³)
  const VIS = HB.abq.tuning.camera.playerScale;           // Ballon etwas größer zeichnen als echt (Lesbarkeit); Kollision bleibt echt

  let crowd = null, specks = [], fx = [], cam = null, shake = 0;

  // ---------- Kamera ----------
  const T = HB.abq.tuning, C = T.camera, F = T.feedback;
  const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const floor = (W,H) => H * (W < C.phoneWidth ? C.phoneFloor : C.floor);
  function overviewCam(W, H, L) {
    const ppm = W * (C.startX - C.targetX) / -L.target.x;
    return { x: (0.5 - C.startX) * W / ppm, alt: (floor(W,H) - H/2) / ppm, ppm };
  }
  function flyCam(W, H, g) {
    const b = g.st.balloon;
    const nominal = Math.min(H/C.maxScaleHeight,W/(W<C.phoneWidth ? C.portraitWidth : C.flightWidth));
    const turn = Math.min(1, Math.abs(b.vy)*C.reveal);
    const fit = H*(C.groundSafe-C.anchorMin)/Math.max(1,b.altitude);
    // Bei Bodenaufgaben bleiben Kontaktpunkt und Korb im selben Ausschnitt.
    const hold = award && !award.key && award.t<C.holdDrop;
    const aim = !g.marker || !g.marker.landed || hold || (b.vy<0 && b.altitude<C.span);
    const ppm = Math.min(nominal*(1-turn*C.pullOut), aim ? Math.max(fit,nominal*C.minZoom) : Infinity);
    const lead = Math.max(-C.leadMax,Math.min(C.leadMax,b.vx*C.lead));
    const center = b.altitude + C.lift + b.vy*C.riseLead;
    const rest = (floor(W,H)-H/2)/ppm;
    const alt = aim ? Math.max(rest, b.altitude-(0.5-C.anchorMin)*H/ppm) : Math.max(rest,center);
    return {x:b.x+lead,alt,ppm};

  }
  function lerpCam(a, b, t) {
    // Zoom logarithmisch überblenden, damit es sich wie eine Kamerafahrt anfühlt
    const ppm = Math.exp(Math.log(a.ppm) * (1 - t) + Math.log(b.ppm) * t);
    return { x: a.x + (b.x - a.x) * t, alt: a.alt + (b.alt - a.alt) * t, ppm };
  }
  const ease = (t) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

  V.updateCamera = function (g, W, H, dt) {
    const ov = overviewCam(W, H, g.L);
    let target;
    if (g.phase === 'scout') target = ov;
    else if (g.phase === 'fly') target = lerpCam(ov, flyCam(W, H, g), ease(g.phaseT / C.zoomTime));
    else target = lerpCam(flyCam(W, H, g), ov, ease((g.phaseT - C.endWait) / C.endEase));
    if (!cam || g.phase === 'scout') cam = target;
    else {
      const k = 1-Math.exp(-dt*C.follow);
      const z = 1-Math.exp(-dt*C.easeZoom);
      cam = { x: cam.x + (target.x - cam.x) * k, alt: cam.alt + (target.alt - cam.alt) * k, ppm: cam.ppm + (target.ppm - cam.ppm) * z };
    }
    shake = Math.max(0, shake - dt * F.shakeDecay);
    return cam;
  };
  V.shake = (a) => { if(!reduce?.matches)shake = Math.max(shake, a); };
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
  function makeCrowd(L) {
    const r = P.rng(2024), people = [], cars = [];
    for (let x = L.field.x0 - 40; x < L.field.x1 + 40; x += 2.2 + r() * 2) {
      if (x > L.field.x0 + 15 && x < L.field.x1 - 15) continue;
      people.push({ x, c: Math.floor(r() * 6), h: 1.6 + r() * 0.3 });
    }
    for (const x of [-170, -150, 150, 175, 188]) cars.push({ x, c: Math.floor(r() * 5) });
    return { people, cars };
  }

  // ---------- Ballon ----------
  function hw(y) { // halbe Hüllenbreite in m bei Höhe y über Korbboden
    if (y < 4.3) return 0;
    if (y < 15) return 2.2 + (ENV_R - 2.2) * Math.pow(Math.sin((y - 4.3) / (15 - 4.3) * Math.PI / 2), 0.8);
    const t = (y - 15) / 9; return t >= 1 ? 0 : ENV_R * Math.sqrt(1 - t * t);
  }
  function envelopePath(c, x, y, s, lift) {
    c.moveTo(x - 2.2 * s, y - 4.3 * s);
    for (let yy = 4.3; yy <= 24; yy += 0.7) c.lineTo(x - hw(yy) * s, y - (yy + (yy > 22 ? lift : 0)) * s);
    for (let yy = 24; yy >= 4.3; yy -= 0.7) c.lineTo(x + hw(yy) * s, y - (yy + (yy > 22 ? lift : 0)) * s);
    c.closePath();
  }

  /** x,y: Korbboden in Pixeln; s: Pixel pro Meter; o: {colors, pattern, burn, heat, vent, tilt, bags, key, flat} */
  function drawBalloon(ctx, x, y, s, o) {
    const [c1, c2] = o.colors;
    ctx.save();
    if (o.tilt) { ctx.translate(x, y); ctx.rotate(o.tilt); ctx.translate(-x, -y); }
    if (o.player) {
      const stretch = 1 + T.flame.breathe * fire * (1 + 0.3*Math.sin(o.time*T.flame.pulse));
      ctx.translate(x,y);
      ctx.scale(stretch, 1 + (stretch-1)*0.6);
      ctx.translate(-x,-y);
    }
    const lift = o.vent ? 0.9 : 0;
    // Silhouette mit Schnittrand und Schatten
    P.cut(ctx, (c) => { envelopePath(c, x, y, s, lift); c.rect(x - 0.85 * s, y - 1.4 * s, 1.7 * s, 1.4 * s); }, c1, { border: Math.max(1.2, s * 0.35), tone: false });
    // Bahnen
    ctx.save(); ctx.beginPath(); envelopePath(ctx, x, y, s, lift); ctx.clip();
    if (o.pattern === 1 || o.pattern === 2) {
      ctx.fillStyle = c2; ctx.fillRect(x - ENV_R * s, y - 16.5 * s, ENV_R * 2 * s, 3.2 * s);
    }
    if (o.pattern !== 1) {
      ctx.fillStyle = o.pattern === 3 ? c1 : c2;
      for (let k = -3; k <= 3; k += 2) {
        ctx.beginPath();
        for (let yy = 4.3; yy <= 24.5; yy += 1) ctx.lineTo(x + hw(yy) * s * (k / 4), y - yy * s);
        for (let yy = 24.5; yy >= 4.3; yy -= 1) ctx.lineTo(x + hw(yy) * s * ((k + 1) / 4), y - yy * s);
        ctx.fill();
      }
    }
    if (o.pattern === 3) { ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x, y - 15 * s, 3.2 * s, 0, Math.PI * 2); ctx.fill(); }
    // Rundung: Rasterschatten auf einer Seite
    ctx.fillStyle = P.tone(); ctx.fillRect(x + ENV_R * s * 0.25, y - 25 * s, ENV_R * s, 22 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(x - ENV_R * s * 0.45, y - 16 * s, 1.6 * s, 5 * s, -0.1, 0, Math.PI * 2); ctx.fill();
    // Hitze: Glühen von unten
    if (o.heat > 0.02) {
      const gr = ctx.createRadialGradient(x, y - 5 * s, 0, x, y - 9 * s, 13 * s);
      gr.addColorStop(0, 'rgba(255,170,60,' + (0.55 * o.heat) + ')'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - 10 * s, y - 25 * s, 20 * s, 22 * s);
    }
    if (o.player) {
      // Das bedruckte Papier wird von innen durchleuchtet. Befestigung am Korb bleibt fest.
      const power = fire * T.flame.glow;
      if (power > 0.01) {
        const glow=ctx.createRadialGradient(x,y-6*s,0,x,y-9*s,s*15);
        glow.addColorStop(0,'rgba(255,255,194,'+power+')');
        glow.addColorStop(0.52,'rgba(255,151,23,'+power*0.85+')');
        glow.addColorStop(1,'rgba(255,80,2,0)');
        ctx.fillStyle=glow; ctx.fillRect(x-11*s,y-27*s,22*s,27*s);
      }
      // Eine Reihe aufgenähter Dreiecke und die dunkle Schattenbahn.
      ctx.fillStyle='#fff0c1';
      for(let j=-5;j<=4;j++) {
        ctx.beginPath();ctx.moveTo(x+j*1.8*s,y-16*s);
        ctx.lineTo(x+(j+1)*1.8*s,y-16*s);ctx.lineTo(x+(j+0.5)*1.8*s,y-13.8*s);ctx.fill();
      }
      ctx.fillStyle='rgba(72,10,35,.30)';
      ctx.beginPath();ctx.moveTo(x+2*s,y-25*s);ctx.quadraticCurveTo(x+11*s,y-17*s,x-0.8*s,y-3*s);
      ctx.lineTo(x+11*s,y-3*s);ctx.lineTo(x+11*s,y-25*s);ctx.fill();
    }
    ctx.restore();
    if (o.player && o.vent) {
      for (let i=0;i<4;i++) {
        const q=(o.time*T.flame.ventRate+i*0.27)%1, px=x+(i-1.5)*s*1.8, y0=y-(24+q*T.flame.ventHeight)*s;
        ctx.save();ctx.globalAlpha=(1-q)*T.flame.ventOpacity;ctx.strokeStyle='#fffae4';ctx.lineWidth=0.65*s;
        ctx.beginPath();ctx.moveTo(px,y0);ctx.quadraticCurveTo(px-2*s,y0-2*s,px+s,y0-4*s);ctx.stroke();ctx.restore();
      }
    }
    if (o.vent) { // Ventilspalt oben
      ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = Math.max(1, s * 0.3);
      ctx.beginPath(); ctx.moveTo(x - hw(22) * s, y - 22 * s); ctx.lineTo(x + hw(22) * s, y - 22 * s); ctx.stroke();
    }
    if (o.flat) { ctx.restore(); return; }
    // Seile
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = Math.max(0.6, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(x - 0.8 * s, y - 1.4 * s); ctx.lineTo(x - 2.1 * s, y - 4.4 * s);
    ctx.moveTo(x + 0.8 * s, y - 1.4 * s); ctx.lineTo(x + 2.1 * s, y - 4.4 * s);
    ctx.stroke();
    // Flamme
    if (o.burn) {
      const jitter = Math.sin((o.time||0)*T.flame.flicker);
      const size = o.player ? 0.82 + 0.18*jitter : 0.35;
      ctx.save(); ctx.translate(x,y-1.6*s); ctx.scale(s,s);
      ctx.shadowColor='#ffbf2c'; ctx.shadowBlur=o.player?3*s:0;
      for(const [w,ht,col] of [[1.12,1,'#ff7821'],[0.69,0.84,'#fff291'],[0.28,0.46,'#fffef2']]) {
        ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(-w*0.52,0);
        const h=T.flame.plume*size*ht;
        ctx.bezierCurveTo(-w*1.6,-h*0.42,-w*0.6,-h*0.61,0,-h);
        ctx.bezierCurveTo(w*0.4,-h*0.47,w*1.6,-h*0.32,w*0.52,0);ctx.fill();
      }
      ctx.restore();
    }
    // Korb, Leute, Sandsäcke
    P.cut(ctx, (c) => c.rect(x - 0.85 * s, y - 1.4 * s, 1.7 * s, 1.4 * s), '#a0683a', { border: 0 });
    ctx.strokeStyle = 'rgba(60,35,15,0.6)'; ctx.lineWidth = Math.max(0.5, s * 0.08);
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 0.85 * s, y - i * 0.35 * s); ctx.lineTo(x + 0.85 * s, y - i * 0.35 * s); ctx.stroke(); }
    if (o.people) {
      for (const [dx, col] of [[-0.4, '#f1c27d'], [0.35, '#c68642']]) {
        P.cut(ctx, (c) => c.arc(x + dx * s, y - 1.75 * s, 0.33 * s, 0, Math.PI * 2), col, { border: 0, tone: false });
      }
    }
    for (let i = 0; i < (o.bags || 0); i++) {
      const bx = x + (i % 2 ? 1 : -1) * (1.05 + Math.floor(i / 2) * 0.5) * s;
      P.cut(ctx, (c) => c.ellipse(bx, y - 0.6 * s, 0.32 * s, 0.45 * s, 0, 0, Math.PI * 2), '#c9b48a', { border: 0 });
    }
    if (o.key) {
      ctx.strokeStyle = '#d4a017'; ctx.lineWidth = Math.max(1, s * 0.15);
      ctx.beginPath(); ctx.arc(x, y + 0.5 * s, 0.3 * s, 0, Math.PI * 2); ctx.moveTo(x, y + 0.8 * s); ctx.lineTo(x, y + 1.6 * s); ctx.lineTo(x + 0.3 * s, y + 1.6 * s); ctx.stroke();
    }
    ctx.restore();
  }
  V.drawBalloon = drawBalloon;

  function drawTraffic(ctx, g, W, H, front) {
    for (const t of g.traffic) {
      if ((t.z > 1) !== front) continue;
      const x = sx(t.x, t.z, W), y = sy(t.alt, t.z, H), s = cam.ppm * t.z * VIS;
      if (x < -30 * s || x > W + 30 * s) continue;
      const fade = T.print.trafficFade; // blass, damit der eigene Ballon heraussticht
      const cols = t.colors.map((c) => P.mix(c, '#f3d9bf', fade));
      drawBalloon(ctx, x, y, s, { colors: cols, pattern: t.pattern, burn: t.burn > 0.5 && Math.random() < 0.7, heat: t.burn * 0.5, flat: s < 0.9, people: true });
    }
  }

  // ---------- Boden ----------
  function drawGround(ctx, g, W, H) {
    if (sy(0,1,H)>H+100) return;
    const L = g.L, y0 = sy(0, 1, H);
    // Boden
    P.cut(ctx, (c) => c.rect(-10, y0, W + 20, H - y0 + 10), '#dc9149', { border: 2, sy: -2, sx: 0 });
    ctx.fillStyle = '#b96539';
    for (let i=-210;i<210;i++) {
      const u = sx(i*16,1,W);
      if (u < -40 || u > W) continue;
      ctx.fillRect(u, y0+18+Math.abs(Math.sin(i*18))*H*0.18, 12+(i%6)*2, 1.4);
    }
    // Wiese
    const fx0 = sx(L.field.x0, 1, W), fx1 = sx(L.field.x1, 1, W);
    P.cut(ctx, (c) => c.rect(fx0, y0, fx1 - fx0, 14), '#45825d', { border: 1.5 });
    // Fluss
    const rx0 = sx(L.river.x0, 1, W), rx1 = sx(L.river.x1, 1, W);
    P.cut(ctx, (c) => { c.moveTo(rx0, y0); c.quadraticCurveTo((rx0 + rx1) / 2, y0 + 30, rx1, y0); c.lineTo(rx1, y0 + 12); c.lineTo(rx0, y0 + 12); c.closePath(); }, '#4f8fb8', { border: 1.5 });
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 6; i++) { const wx = rx0 + (rx1 - rx0) * (i + 0.5) / 6 + Math.sin(g.phaseT * 2 + i) * 3; ctx.fillRect(wx, y0 + 4 + (i % 2) * 4, 10, 2); }
    // Ziel-Kreuz
    const tx = sx(L.target.x, 1, W), tr = L.target.r * cam.ppm;
    P.cut(ctx, (c) => c.ellipse(tx, y0 + 4, tr * 1.1, 5, 0, 0, Math.PI * 2), '#f7f2e6', { border: 1 });
    ctx.save(); ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(tx - tr, y0 + 1); ctx.lineTo(tx + tr, y0 + 7); ctx.moveTo(tx + tr, y0 + 1); ctx.lineTo(tx - tr, y0 + 7); ctx.stroke(); ctx.restore();
    // Häuser mit Kaminen
    if (!scene.real) for (const cx of L.chimneys) {
      const x = sx(cx, 1, W), s = cam.ppm; if (x < -60 || x > W + 60) continue;
      P.cut(ctx, (c) => { c.rect(x - 7 * s, y0 - 6 * s, 12 * s, 6 * s); c.rect(x + 2 * s, y0 - 9 * s, 2 * s, 3 * s); }, '#e0a36f', { border: 1.5 });
      ctx.fillStyle = '#5a3b2a'; ctx.fillRect(x - 4 * s, y0 - 4 * s, 2 * s, 2 * s); ctx.fillRect(x - 0.5 * s, y0 - 4 * s, 2 * s, 2 * s);
    }
    // Autos
    const CAR = ['#d7263d', '#1b998b', '#f4d35e', '#2e86ab', '#ffffff'];
    for (const car of crowd.cars) {
      const x = sx(car.x, 1, W), s = cam.ppm; if (x < -40 || x > W + 40) continue;
      P.cut(ctx, (c) => { c.rect(x - 2.3 * s, y0 - 1.3 * s, 4.6 * s, 0.9 * s); c.rect(x - 1.3 * s, y0 - 2 * s, 2.4 * s, 0.8 * s); }, CAR[car.c], { border: 1 });
    }
    // Pfahl mit Schlüssel
    const px = sx(L.pole.x, 1, W), ph = L.pole.h * cam.ppm;
    P.cut(ctx, (c) => c.rect(px - 0.3 * cam.ppm, y0 - ph, 0.6 * cam.ppm, ph), '#8a5a35', { border: 1.2 });
    P.cut(ctx, (c) => c.rect(px - 2.6 * cam.ppm, y0 - 1.6 * cam.ppm, 5.2 * cam.ppm, 1.2 * cam.ppm), '#3a6ea5', { border: 1 }); // das Auto zum Gewinnen
    if (!g.key) {
      const rx=L.pole.rx*cam.ppm,ry=L.pole.ry*cam.ppm;
      const cy=y0-ph;
      ctx.save();
      ctx.beginPath();ctx.ellipse(px,cy,rx,ry,0,0,Math.PI*2);
      ctx.fillStyle='#ffcb4940';ctx.fill();
      ctx.strokeStyle='#4b2f24';ctx.lineWidth=6;ctx.stroke();
      ctx.strokeStyle='#ffcb49';ctx.lineWidth=4;ctx.stroke();
      ctx.setLineDash([6,8]);ctx.strokeStyle='#fff3d4';ctx.stroke();
      ctx.setLineDash([]);ctx.fillStyle='#ffcb49';ctx.beginPath();
      ctx.arc(px,cy,Math.min(16,ry),0,Math.PI*2);ctx.fill();
      ctx.lineCap=ctx.lineJoin='round';
      HB.abq.hud.icon(ctx,1,px,cy,Math.min(T.cues.keySize,ry*0.69),'#192538');
      ctx.restore();
    }
    // Stromleitung
    for (const w of L.lines) {
      const a = sx(w.x0, 1, W), b = sx(w.x1, 1, W), hpx = w.h * cam.ppm;
      for (const x of [a, b]) P.cut(ctx, (c) => { c.rect(x - 0.4 * cam.ppm, y0 - hpx - 1.5 * cam.ppm, 0.8 * cam.ppm, hpx + 1.5 * cam.ppm); c.rect(x - 2 * cam.ppm, y0 - hpx - 1 * cam.ppm, 4 * cam.ppm, 0.5 * cam.ppm); }, '#6b5a4a', { border: 1 });
      ctx.save(); ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1.4;
      for (const off of [-1.2, 1.2]) { ctx.beginPath(); ctx.moveTo(a + off * cam.ppm, y0 - hpx - 0.5 * cam.ppm); ctx.quadraticCurveTo((a + b) / 2, y0 - hpx + 2.5 * cam.ppm, b + off * cam.ppm, y0 - hpx - 0.5 * cam.ppm); ctx.stroke(); }
      ctx.restore();
    }
    // Fahnen und Publikum an der Wiese
    const gw = HB.abq.sim.windAt(g, 0, 3);
    for (const fxw of [L.field.x0, L.field.x1]) {
      const x = sx(fxw, 1, W), s = cam.ppm;
      ctx.fillStyle = '#5a4030'; ctx.fillRect(x - 0.15 * s, y0 - 8 * s, Math.max(1, 0.3 * s), 8 * s);
      const dir = Math.sign(gw) || 1, flap = Math.sin(g.phaseT * 9 + fxw) * 0.4 * s;
      P.cut(ctx, (c) => { c.moveTo(x, y0 - 8 * s); c.lineTo(x + dir * 4 * s, y0 - 7.3 * s + flap); c.lineTo(x, y0 - 6.4 * s); c.closePath(); }, '#d7263d', { border: 0.8 });
    }
    const HUE = ['#e94f37', '#2e86ab', '#f6c445', '#6a4c93', '#1b998b', '#ff8c42'];
    for (const p of crowd.people) {
      const x = sx(p.x, 1, W), s = cam.ppm; if (x < -10 || x > W + 10) continue;
      const bob = Math.abs(Math.sin(g.phaseT * 5 + p.x)) * (g.cheer || 0) * 0.6 * s;
      ctx.fillStyle = HUE[p.c]; ctx.fillRect(x - 0.35 * s, y0 - p.h * s - bob, 0.7 * s, (p.h - 0.3) * s);
      ctx.fillStyle = '#e8b98a'; ctx.beginPath(); ctx.arc(x, y0 - (p.h + 0.15) * s - bob, 0.28 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- Luftbewegung sichtbar machen ----------
  function updateSpecks(g, W, H, simDt) {
    const want = T.cues.wisps;
    const tl = V.toWorld(0, 0, W, H), br = V.toWorld(W, H, W, H);
    while (specks.length < want) specks.push({ x: tl.x + Math.random() * (br.x - tl.x), alt: br.alt + Math.random() * (tl.alt - br.alt), a: Math.random() * 6, c: Math.random() });
    for (const s of specks) {
      s.x += HB.abq.sim.windAt(g, s.x, s.alt) * simDt; s.a += simDt * 0.8;
      if (s.x < tl.x - 20 || s.x > br.x + 20 || s.alt > tl.alt + 20 || s.alt < Math.max(1, br.alt)) {
        s.x = tl.x + Math.random() * (br.x - tl.x); s.alt = Math.max(2, br.alt) + Math.random() * (tl.alt - Math.max(2, br.alt));
      }
    }
  }
  // Windstriche: kurze weiße Striche, die mit dem Wind ziehen. Länge und Richtung = Wind in dieser Höhe.
  function drawSpecks(ctx, g, W, H) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineCap = 'round'; ctx.lineWidth = 2;
    for (const s of specks) {
      const u = HB.abq.sim.windAt(g, s.x, s.alt);
      if (Math.abs(u) < T.cues.calm) continue;
      const x = sx(s.x, 1, W), y = sy(s.alt, 1, H), len = Math.min(40, Math.abs(u) * T.cues.wispLength) * Math.sign(u);
      ctx.globalAlpha = T.cues.wispAlpha*(0.6+0.4*Math.abs(Math.sin(s.a*0.5)));
      ctx.beginPath(); ctx.moveTo(x - len, y); ctx.lineTo(x,y);
      const tail=x-Math.sign(u)*Math.min(5,Math.abs(len)*0.45);
      ctx.moveTo(tail,y-3);ctx.lineTo(x,y);ctx.lineTo(tail,y+3);ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Dinge in der Luft ----------
  function drawSmoke(ctx, g, W, H) {
    for (const s of g.smoke) {
      const x = sx(s.x, 1, W), y = sy(s.alt, 1, H); if (x < -30 || x > W + 30) continue;
      const r = (1.2 + s.age * 0.12) * cam.ppm, a = Math.max(0, 0.55 - s.age / 45 * 0.55);
      ctx.fillStyle = 'rgba(120,115,110,' + a + ')'; ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, r), 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawPibals(ctx, g, W, H) {
    for (const p of g.pibals) {
      if(p.alt>HB.abq.sim.BAND*HB.abq.sim.BANDS + 25) continue;
      ctx.fillStyle = '#ffede3';
      for (const q of p.trail.slice(-9)) { ctx.beginPath(); ctx.arc(sx(q.x, 1, W), sy(q.alt, 1, H), 1.65, 0, Math.PI * 2); ctx.fill(); }
      if (p.alt < 900) {
        const x = sx(p.x, 1, W), y = sy(p.alt, 1, H);
        ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 12); ctx.stroke();
        P.cut(ctx, (c) => c.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2), '#ff3b3b', { border: 1.5, tone: false });
      }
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
  function drawBirds(ctx, g, W, H) {
    const bd = g.birds, sc = bd.scatter;
    for (let i = 0; i < bd.n; i++) {
      const ox = (i - bd.n / 2) * 5 + Math.sin(i * 7.3) * sc * 40, oa = -Math.abs(i - bd.n / 2) * 2.2 + Math.cos(i * 3.1) * sc * 30;
      const x = sx(bd.x + ox, 1, W), y = sy(bd.alt + oa, 1, H), s = Math.max(3, cam.ppm * 1.3);
      const f = Math.sin(g.phaseT * 14 + i) * 0.6;
      ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1.6; ctx.beginPath();
      ctx.moveTo(x - s, y - f * s); ctx.lineTo(x, y); ctx.lineTo(x + s, y - f * s); ctx.stroke();
    }
  }
  function drawPlane(ctx, g, W, H) {
    const pl = g.plane; if (pl.wait > 0) return;
    const x = sx(pl.x, 1, W), y = sy(pl.alt, 1, H), s = Math.max(1.2, cam.ppm), d = pl.dir;
    if (x < -400 || x > W + 400) return;
    // Banner hinterher
    const bx = x - d * 26 * s;
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - d * 5 * s, y); ctx.lineTo(bx, y); ctx.stroke();
    P.cut(ctx, (c) => c.rect(Math.min(bx, bx - d * 30 * s), y - 3 * s, 30 * s, 6 * s), '#fff6d8', { border: 1.2, tone: false });
    ctx.fillStyle = '#d7263d'; ctx.font = '700 ' + Math.round(4.2 * s) + 'px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('FIESTA!', bx - d * 15 * s, y + 0.3 * s);
    P.cut(ctx, (c) => { c.ellipse(x, y, 6 * s, 1.6 * s, 0, 0, Math.PI * 2); c.moveTo(x - d * 5 * s, y); c.lineTo(x - d * 7 * s, y - 3.4 * s); c.lineTo(x - d * 4 * s, y - 1 * s); }, '#f4f1de', { border: 1.5 });
    P.cut(ctx, (c) => c.rect(x - 1.2 * s, y - 0.6 * s, 3 * s, 1.2 * s), '#2e86ab', { border: 0 });
    ctx.fillStyle = 'rgba(60,60,60,0.5)'; ctx.fillRect(x + d * 6 * s - 0.4 * s, y - 2.5 * s * Math.abs(Math.sin(g.phaseT * 40)), 0.8 * s, 5 * s * Math.abs(Math.sin(g.phaseT * 40)));
  }
  function drawDrops(ctx, g, W, H) {
    for (const d of g.drops) {
      const x = sx(d.x, 1, W), y = sy(d.alt, 1, H), s = Math.max(6, cam.ppm * 0.92);
      ctx.save(); ctx.translate(x, y); ctx.rotate(d.landed ? 0.3 : d.spin);
      P.cut(ctx, (c) => c.ellipse(0, 0, s * 0.8, s, 0, 0, Math.PI * 2), '#c9b48a', { border: 1 });
      ctx.fillStyle='#774626';ctx.fillRect(-s*0.74,-s*0.48,1.48*s,2);
      ctx.restore();
    }
    const m = g.marker;
    if (m) {
      const x = sx(m.x, 1, W), y = sy(m.alt, 1, H), s = Math.max(3, cam.ppm * 0.5);
      ctx.strokeStyle = '#f6c445'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 1; i < 6; i++) ctx.lineTo(x + Math.sin(g.phaseT * 12 + i) * s * 0.6, y - i * s * (m.landed ? 0.15 : 1));
      ctx.stroke();
      P.cut(ctx, (c) => c.arc(x, y, s * 0.8, 0, Math.PI * 2), '#d7263d', { border: 1 });
    }
  }

  // ---------- Effekte ----------
  let award=null, risk=0;
  V.warning = value => { risk=value; };
  V.stamp = function(x,alt,key=false) {
    award = {x,alt,key,t:0};
    V.burst(x,alt,'confetti',F.particles);
  };
  function drawStamp(c,g,W,H,dt) {
    if(!award)return;
    const a=award, t=a.t+=dt;
    const [x,y]=V.toScreen(a.x,a.alt,W,H);
    const k=Math.min(1,t/F.pulseTime);
    c.save(); c.globalAlpha=1-k*k;
    c.translate(x,y);
    c.lineWidth=4*(1-k)+1; c.strokeStyle='#fff4c2';
    const r=F.pulseSize*(1-(1-k)**2);
    c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.stroke();
    c.beginPath();
    for(let i=0;i<12;i++){
      c.rotate(Math.PI/6); c.moveTo(r*1.1,0); c.lineTo(r*1.35,0);
    }
    c.stroke(); c.restore();
    if(a.key&&t<F.pickupTime) {
      const b=g.st.balloon, [tx,ty]=V.toScreen(b.x,b.altitude,W,H);
      const q=ease(t/F.pickupTime);
      const f=Math.sin(Math.PI*q);
      c.save(); c.translate(x+(tx-x)*q,y+(ty-y)*q-f*F.pickupArc); c.rotate(q*Math.PI*2);
      const s=1+f*0.55-q*0.65;
      c.scale(s,s);
      P.cut(c,k=>k.arc(0,0,18,0,2*Math.PI),'#ffcf4c',{border:2,tone:false});
      HB.abq.hud.icon(c,1,0,0,11,'#192538'); c.restore();
    }
    if(t>=Math.max(F.pulseTime,F.pickupTime,C.holdDrop))award=null;
  }

  // Der Hut ist aus Papier. Nur er fliegt nach einem Aufprall weiter.
  function drawHat(c,x,y,age) {
    const k=Math.min(1,age/F.hatTime);
    c.save(); c.translate(x+k*F.hatDrift,y-F.hatRise*4*k*(1-k));
    c.rotate(k*Math.PI*2.15);
    P.cut(c,a=>{a.rect(-6,-9,12,8);a.rect(-13,-3,26,4);},'#ffd776',{border:1.5,tone:false});
    c.fillStyle='#bc2f2a'; c.fillRect(-6,-6,12,3);
    c.restore();
  }

  V.burst = function (x, alt, kind, n) {
    const COL = { spark: ['#fff27a', '#ffb000', '#ffffff'], splash: ['#8fc4e8', '#ffffff', '#4f8fb8'], sand: ['#c9b48a', '#a68b5b'], confetti: ['#e94f37', '#f6c445', '#2e86ab', '#1b998b', '#6a4c93'], feather: ['#2b2b2b', '#777'] }[kind];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = F.minSpeed + Math.random() * (kind === 'spark' ? F.sparkSpeed : F.speed);
      fx.push({ x, alt, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v + (kind === 'splash' ? F.splash : 0), life: 1, color: COL[i % COL.length], kind });
    }
  };
  function stepFx(dt) {
    for (const f of fx) {
      f.life -= dt * (f.kind==='confetti'?F.confettiFade:F.fade);
      f.vy -= F.gravity * (f.kind==='spark'?F.sparkFall:1) * dt;
      f.vx *= Math.exp(-dt*F.drag);
      f.x += f.vx*dt; f.alt += f.vy*dt;
    }
    fx = fx.filter((f) => f.life > 0);
  }
  function drawFx(ctx, W, H) {
    for (const f of fx) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5)); ctx.fillStyle = f.color;
      const x = sx(f.x, 1, W), y = sy(f.alt, 1, H);
      ctx.save(); ctx.translate(x,y); ctx.rotate(f.life*F.flutter+f.vx);
      if(f.kind==='confetti')ctx.fillRect(-4,-2,8,4*Math.cos(f.vy));
      else ctx.fillRect(-3,-1.5,6,3);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // Prognose ab Korbboden, ohne Höhen- oder Geschwindigkeitskorrektur.
  function drawPreview(c,g,W,H) {
    if(g.phase!=='fly')return;
    const cfg=T.preview, pts=HB.abq.sim.forecast(g).map(q=>V.toScreen(q.x,q.alt,W,H));
    const [x,y]=pts.at(-1), [u,v]=pts.at(-2);
    if(Math.hypot(x-pts[0][0],y-pts[0][1])<cfg.minLength)return;
    c.save(); c.globalAlpha=cfg.alpha; c.lineCap=c.lineJoin='round';
    c.beginPath(); for(const [a,b] of pts)c.lineTo(a,b);
    c.setLineDash([2,8]); c.strokeStyle='#192538a8'; c.lineWidth=cfg.width+2; c.stroke();
    c.strokeStyle='#fffae3'; c.lineWidth=cfg.width; c.stroke();
    c.setLineDash([]); c.translate(x,y); c.rotate(Math.atan2(y-v,x-u));
    const r=cfg.arrow;
    P.cut(c,k=>{ k.moveTo(r,0); k.lineTo(-r,-r*0.74); k.lineTo(-r*0.48,0); k.lineTo(-r,r*0.74); k.closePath(); },'#fff8d6',{edge:'#192538',tone:false,border:1.55,shadow:false});
    c.restore();
  }

  let lastSize = 1;
  V.playerSize = () => lastSize;

  // ---------- Hauptzeichnung ----------
  V.draw = function (ctx, g, W, H, dtReal) {
    const L = g.L;
    if (!crowd) crowd = makeCrowd(L);
    const simDt = Math.min(dtReal, T.maxFrame) * L.timeScale;
    updateSpecks(g, W, H, simDt); stepFx(dtReal);
    ctx.save();
    if(shake>0) {
      const d=shake*shake*F.shakePx,t=g.phaseT*F.shakeHz;
      ctx.translate(Math.sin(t)*d,Math.cos(t*0.7)*d);
      // Kleiner Überstand, damit an den Rändern kein altes Bild stehen bleibt.
      ctx.translate(-d,-d);ctx.scale(1+2*d/W,1+2*d/H);
    }
    scene.setCamera(cam.x,cam.alt,cam.ppm);
    scene.update(dtReal);
    const plates=scene.syncTraffic?.(g.traffic);
    scene.draw();
    if(!plates)drawTraffic(ctx,g,W,H,false);
    drawGround(ctx, g, W, H);
    drawSmoke(ctx, g, W, H);
    if (g.phase !== 'done') drawPibals(ctx, g, W, H);
    if (g.phase === 'done') drawLine(ctx, g.track.concat([{ x: g.st.balloon.x, alt: g.st.balloon.altitude }]), W, H, { color: '#e94f37', width: 3 });
    drawSpecks(ctx, g, W, H);
    drawBirds(ctx, g, W, H);
    drawDrops(ctx, g, W, H);
    if(g.aid.aim===null || g.marker || Math.abs(g.aid.aim-L.target.x)>T.lesson.showAim) drawPreview(ctx,g,W,H);
    // Spielerballon
    const b = g.st.balloon, d = g.st.derived;
    const hero = Math.min(C.heroMax,Math.max(C.heroMin,H*C.heroHeight));
    const opening = g.phase === 'scout' ? 1 : g.phase === 'fly' ? 1-ease(g.phaseT/C.zoomTime) : 0;
    const s = Math.max(cam.ppm*VIS,(C.flightMin+(hero-C.flightMin)*opening)/24);
    const heat = Math.max(0, Math.min(1, (b.innerTemp - d.outsideTemp - 42) / 40));
    lastSize = s;
    const lit = g.phase==='fly' && g.st.controls.burner;
    fire += ((lit?1:0)-fire)*(1-Math.exp(-(lit?T.flame.attack:T.flame.release)*dtReal));
    recoil *= Math.exp(-T.flame.settle*dtReal);
    const reason=g.result?.reason;
    const accident=['strom','flugzeug','river'].includes(reason) || (reason==='landed'&&!g.result.soft);
    let tilt=recoil;
    if(accident) {
      const a=ease(g.phaseT/F.crashTime);
      tilt+=F.crashTilt*a+Math.sin(g.phaseT*F.crashRate)*F.crashTwist*(1-a);
    }
    const by = sy(b.altitude, 1, H) + (g.result && g.result.reason === 'river' ? 1.0 * s : 0);
    drawBalloon(ctx, sx(b.x, 1, W), by, s, {
      player: true, time: g.phaseT,
      colors: g.result && g.result.reason === 'strom' ? ['#3b3b3b', '#555'] : ['#ffb32f', '#c62922'], pattern: 2,
      burn: g.st.controls.burner && g.phase === 'fly', heat, vent: g.st.controls.vent && g.phase === 'fly', bags: g.sandbags, key: g.key && (!award?.key||award.t>=F.pickupTime), people: true, tilt,
    });
    drawPlane(ctx, g, W, H);
    drawFx(ctx, W, H);
    drawStamp(ctx,g,W,H,dtReal);
    if(accident)drawHat(ctx,sx(b.x,1,W),by-s*2,g.phaseT);
    scene.drawFront();
    ctx.restore();
    if(!scene.real)P.grain(ctx, W, H, T.print.grain);
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(60,40,20,0)'); vg.addColorStop(1, 'rgba(24,22,44,' + T.print.vignette + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if(risk>F.warningMin) {
      const pulse=reduce?.matches?1:0.65+0.35*Math.cos(g.phaseT*F.warningPulse);
      const edge=ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.hypot(W,H)*0.5);
      edge.addColorStop(0.52,'#d7263d00');edge.addColorStop(1,'#e31e12');
      ctx.save();ctx.globalAlpha=pulse*risk*F.maxVignette;
      ctx.fillStyle=edge;ctx.fillRect(0,0,W,H);ctx.restore();
    }
  };

  V.reset = function () { award=null; risk=0; fire=0; recoil=0; fx = []; specks = []; cam = null; shake = 0; };
  HB.abq.view = V;
})(globalThis.HB = globalThis.HB || {});
