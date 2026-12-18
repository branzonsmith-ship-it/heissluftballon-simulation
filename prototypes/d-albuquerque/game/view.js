// Darstellung: Seitenansicht als 2.5D-Papiercollage mit Parallaxe-Ebenen. Liest den Spielzustand nur.
(function (HB) {
  'use strict';
  const P = HB.abq.paper, T = HB.abq.tune, K = T.camera, A = T.art;
  const V = {};
  const ENV_R = 8.7;          // Hüllenradius in m (aus 2800 m³)
  const VIS = A.size;           // Ballon etwas größer zeichnen als echt (Lesbarkeit); Kollision bleibt echt

  let crowd = null, specks = [], fx = [], cam = null, shake = 0;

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
    if (g.phase !== 'fly') { trajectory = []; refresh = 0; return; }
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
    drawLine(c, line, W, H, { color: A.ink, width: cfg.width + 2, alpha: cfg.opacity * 0.6, dash: [1, 8] });
    drawLine(c, line, W, H, { color, width: cfg.width, alpha: cfg.opacity, dash: [1, 8] });
    c.save(); c.translate(x, y); c.globalAlpha = cfg.opacity;
    c.rotate(Math.atan2(prev.alt - end.alt, end.x - prev.x));
    P.cut(c, p => { p.moveTo(0, 0); p.lineTo(-13, -7); p.lineTo(-10, 0); p.lineTo(-13, 7); p.closePath(); },
      color, { border: 1.5, edge: A.ink, tone: false });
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
    const focus = Math.max(H * (0.5 - K.focus), V.playerScale(g, W, H) * 24 + K.headroom);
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
      const room = W >= K.reportMin ? K.report : 0;
      const left = Math.min(g.L.target.x, ...g.track.map(p => p.x));
      const right = Math.max(g.L.pole.x, ...g.track.map(p => p.x));
      const max = Math.max(1, g.st.balloon.maxAltitude);
      const ppm = Math.min((W - room) * (1 - 2 * K.mapPad) / (right - left), H * (room ? K.reportHeight : K.narrowHeight) / max);
      ov.x = (left + right) / 2 - room / (2 * ppm);
      ov.alt = H * (room ? K.reportLift : K.narrowLift) / ppm; ov.ppm = ppm;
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
  function makeCrowd(L) {
    const r = P.rng(2024), people = [], cars = [];
    for (let x = L.field.x0 - 40; x < L.field.x1 + 40; x += 2.2 + r() * 2) {
      if (x > L.field.x0 + 15 && x < L.field.x1 - 15) continue;
      people.push({ x, c: Math.floor(r() * 6), h: 1.6 + r() * 0.3 });
    }
    for (const x of [-170, -150, 95, 115, 140]) cars.push({ x, c: Math.floor(r() * 5) });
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

  // Gerundete Stoffbahnen und ein Rautenband, wie auf einem gedruckten Fiesta-Plakat.
  function fiesta(c, x, y, s, red, linen) {
    c.save(); c.translate(x, y); c.scale(s, -s);
    const seams = [-1, -0.8, -0.47, -0.10, 0.32, 0.68, 0.9, 1];
    const colors = ['#9e2030', red, '#ff7628', linen, '#ffa41c', red, '#881d32'];
    const point = (k, h) => [hw(h) * (k + 0.14 * (k * k - 1) * Math.sin((h - 5) / 7)), h];
    for (let i = 0; i < seams.length - 1; i++) {
      c.beginPath();
      for (let j = 0; j <= 40; j++) c.lineTo(...point(seams[i], 4.3 + j * 0.495));
      for (let j = 40; j >= 0; j--) c.lineTo(...point(seams[i+1], 4.3 + j * 0.495));
      c.closePath(); c.fillStyle = colors[i]; c.fill();
      c.strokeStyle = 'rgba(95,21,24,0.28)'; c.lineWidth = 0.12; c.stroke();
    }
    for (const [h, thick, color] of [[15, 3.6, A.ink], [15, 2.8, linen], [5, 1.6, A.ink], [22.9, 0.95, red]]) {
      c.lineWidth = thick; c.strokeStyle = color; c.beginPath();
      c.moveTo(-10, h + 1); c.quadraticCurveTo(0, h - 1.6, 10, h + 1); c.stroke();
    }
    for (let i = -3; i <= 3; i++) {
      c.save(); c.translate(i * 3, 14.7 + i * i * 0.12); c.rotate(i * 0.07);
      c.fillStyle = i % 2 ? red : A.sky; c.beginPath();
      c.moveTo(-1.35, 0); c.lineTo(0, 1.2); c.lineTo(1.35, 0); c.lineTo(0, -1.2); c.fill(); c.restore();
    }
    c.fillStyle = 'rgba(61,14,35,0.31)'; c.beginPath(); c.moveTo(2, 24);
    c.bezierCurveTo(8, 15, 3, 9, -1, 4); c.lineTo(11, 3); c.lineTo(11, 25); c.fill();
    c.restore();
  }

  /** x,y: Korbboden in Pixeln; s: Pixel pro Meter; o: {colors, pattern, burn, heat, vent, tilt, bags, key, flat} */
  function drawBalloon(ctx, x, y, s, o) {
    const [c1, c2] = o.colors;
    ctx.save();
    if (o.tilt) { ctx.translate(x, y); ctx.rotate(o.tilt); ctx.translate(-x, -y); }
    ctx.save();
    const hero = o.pattern === 4;
    if (hero) {
      const breath = fire * (1 + F.breath * Math.sin(o.time * F.pulse)) * F.expand - exhaust * F.contract;
      ctx.translate(x, y); ctx.scale(1 + breath, 1 + breath * 0.6); ctx.translate(-x, -y);
    }
    const lift = o.vent ? 0.9 : 0;
    // Silhouette mit Schnittrand und Schatten
    P.cut(ctx, (c) => { envelopePath(c, x, y, s, lift); c.rect(x - 0.85 * s, y - 1.4 * s, 1.7 * s, 1.4 * s); }, c1, { border: Math.max(1.2, s * 0.35), tone: false });
    // Bahnen
    ctx.save(); ctx.beginPath(); envelopePath(ctx, x, y, s, lift); ctx.clip();
    if (o.pattern === 1 || o.pattern === 2) {
      ctx.fillStyle = c2; ctx.fillRect(x - ENV_R * s, y - 16.5 * s, ENV_R * 2 * s, 3.2 * s);
    }
    if (o.pattern === 4) {
      fiesta(ctx, x, y, s, c1, c2);
    } else if (o.pattern !== 1) {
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
      gr.addColorStop(0, 'rgba(255,170,60,' + (F.heatGlow * o.heat) + ')'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - 10 * s, y - 25 * s, 20 * s, 22 * s);
    }
    ctx.restore();
    ctx.restore();
    if (hero && exhaust > 0.02) {
      ctx.save(); ctx.translate(x, y - 24 * s);
      for (let i = -1; i <= 1; i++) {
        const f = (o.time * F.ventFlow + (i + 1) / 3) % 1;
        ctx.globalAlpha = exhaust * (1 - f);
        ctx.strokeStyle = A.rim; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(i * 2 * s, -f * F.plume);
        ctx.quadraticCurveTo(i * 2.2 * s, -f * F.plume - 7, i * 4 * s, -f * F.plume - 12);
        ctx.stroke();
      }
      ctx.restore();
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
    if (hero && fire > 0.01) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, -s);
      const light = ctx.createRadialGradient(0, 6, 0, 0, 7, 11);
      light.addColorStop(0, '#fffca3'); light.addColorStop(0.45, '#ffb50099'); light.addColorStop(1, '#ff6b0000');
      ctx.globalAlpha = fire * F.bloom; ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = light; ctx.fillRect(-12, -4, 24, 24);
      ctx.restore();
    }
    if (o.burn || (hero && fire > F.trimBrightness * 0.6)) {
      const f = (hero ? F.flame * (o.burn ? 1 : fire) : 3) * (1 + F.flutter * Math.sin((o.time || 0) * F.flicker));
      ctx.save(); ctx.translate(x, y - 2 * s); ctx.scale(s, -s);
      for (const [w, k, col] of [[1.14, 1, '#ff6418'], [0.83, 0.82, '#ffcc27'], [0.45, 0.62, '#fffde6']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-w * 0.48, 0);
        ctx.bezierCurveTo(-w, 2, -w * 1.5, 3, 0, k * f);
        ctx.bezierCurveTo(w, k * f * 0.4, w * 1.6, 2, w * 0.48, 0); ctx.fill();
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
      const fade = A.distantFade; // blass, damit der eigene Ballon heraussticht
      const cols = t.colors.map((c) => P.mix(c, '#f3d9bf', fade));
      drawBalloon(ctx, x, y, s, { colors: cols, pattern: t.pattern, burn: t.burn > 0.5 && Math.random() < 0.7, heat: t.burn * 0.5, flat: s < 0.9, people: true });
    }
  }

  // ---------- Boden ----------
  function drawGround(ctx, g, W, H, real) {
    const L = g.L, y0 = sy(0, 1, H);
    // Boden, Wiese, Fluss: liefert die echte Kulisse selbst
    if (!real) {
    P.cut(ctx, (c) => c.rect(-10, y0, W + 20, H - y0 + 10), '#dcbb85', { border: 2, sy: -2, sx: 0 });
    // Wiese
    const fx0 = sx(L.field.x0 - 30, 1, W), fx1 = sx(L.field.x1 + 30, 1, W);
    P.cut(ctx, (c) => c.rect(fx0, y0, fx1 - fx0, 14), '#93b95c', { border: 1.5 });
    // Fluss
    const rx0 = sx(L.river.x0, 1, W), rx1 = sx(L.river.x1, 1, W);
    P.cut(ctx, (c) => { c.moveTo(rx0, y0); c.quadraticCurveTo((rx0 + rx1) / 2, y0 + 30, rx1, y0); c.lineTo(rx1, y0 + 12); c.lineTo(rx0, y0 + 12); c.closePath(); }, '#4f8fb8', { border: 1.5 });
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 6; i++) { const wx = rx0 + (rx1 - rx0) * (i + 0.5) / 6 + Math.sin(g.phaseT * A.waveRate + i) * 3; ctx.fillRect(wx, y0 + 4 + (i % 2) * 4, 10, 2); }
    }
    // Der Landestreifen liegt exakt zwischen den beiden Feldgrenzen.
    if (g.key) {
      const start = sx(L.field.x0, 1, W), span = (L.field.x1 - L.field.x0) * cam.ppm;
      P.cut(ctx, p => p.rect(start, y0, span, 12), A.green, { border: 2, tone:false });
      ctx.fillStyle = A.rim;
      for (let x = start + 5; x < start + span - 10; x += 22) ctx.fillRect(x, y0 + 5, 10, 2);
    }
    // Ziel-Kreuz
    const tx = sx(L.target.x, 1, W), tr = Math.max(19, L.target.r * cam.ppm);
    P.cut(ctx, (c) => c.ellipse(tx, y0 + 4, tr * 1.1, 10, 0, 0, Math.PI * 2), '#f7f2e6', { border: 1 });
    ctx.save(); ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(tx - tr * 0.72, y0 - 3); ctx.lineTo(tx + tr * 0.72, y0 + 11); ctx.moveTo(tx + tr * 0.72, y0 - 3); ctx.lineTo(tx - tr * 0.72, y0 + 11); ctx.stroke(); ctx.restore();
    // Häuser mit Kaminen
    if (!real) for (const cx of L.chimneys) {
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
    if (!g.key && g.marker?.landed) {
      const rw = L.keyReach * cam.ppm, rh = L.keyUp * cam.ppm;
      ctx.save(); ctx.translate(px, y0 - ph); ctx.setLineDash([4, 4]);
      ctx.strokeStyle = A.rim; ctx.lineWidth = 2.5;
      ctx.strokeRect(-rw, -rh, rw * 2, 2 * rh); ctx.restore();
    }
    P.cut(ctx, (c) => c.rect(px - 0.3 * cam.ppm, y0 - ph, 0.6 * cam.ppm, ph), '#8a5a35', { border: 1.2 });
    P.cut(ctx, (c) => c.rect(px - 2.6 * cam.ppm, y0 - 1.6 * cam.ppm, 5.2 * cam.ppm, 1.2 * cam.ppm), '#3a6ea5', { border: 1 }); // das Auto zum Gewinnen
    if (!g.key) {
      const glint = 1 - E.glint + E.glint * Math.sin(g.phaseT * E.keyPulse);
      ctx.save(); ctx.fillStyle = 'rgba(255,215,0,' + glint + ')';
      ctx.beginPath(); ctx.arc(px, y0 - ph, Math.max(4, cam.ppm * 4), 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(px, y0 - ph); ctx.scale(Math.min(1, cam.ppm / 2), Math.min(1, cam.ppm / 2));
      ctx.rotate(-0.4); ctx.beginPath(); ctx.arc(-6, 0, 5, 0, Math.PI * 2);
      ctx.moveTo(-1, 0); ctx.lineTo(10, 0); ctx.lineTo(10, 6); ctx.moveTo(5, 0); ctx.lineTo(5, 4);
      ctx.strokeStyle = A.ink; ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = A.gold; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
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
    for (const fxw of [L.field.x0 - 6, L.field.x1 + 6]) {
      const x = sx(fxw, 1, W), s = cam.ppm;
      ctx.fillStyle = '#5a4030'; ctx.fillRect(x - 0.15 * s, y0 - 8 * s, Math.max(1, 0.3 * s), 8 * s);
      const dir = Math.sign(gw) || 1, flap = Math.sin(g.phaseT * A.flagRate + fxw) * 0.4 * s;
      P.cut(ctx, (c) => { c.moveTo(x, y0 - 8 * s); c.lineTo(x + dir * 4 * s, y0 - 7.3 * s + flap); c.lineTo(x, y0 - 6.4 * s); c.closePath(); }, '#d7263d', { border: 0.8 });
    }
    const HUE = ['#e94f37', '#2e86ab', '#f6c445', '#6a4c93', '#1b998b', '#ff8c42'];
    for (const p of crowd.people) {
      const x = sx(p.x, 1, W), s = cam.ppm; if (x < -10 || x > W + 10) continue;
      const bob = Math.abs(Math.sin(g.phaseT * A.crowdRate + p.x)) * (g.cheer || 0) * A.crowdBounce * s;
      ctx.fillStyle = HUE[p.c]; ctx.fillRect(x - 0.35 * s, y0 - p.h * s - bob, 0.7 * s, (p.h - 0.3) * s);
      ctx.fillStyle = '#e8b98a'; ctx.beginPath(); ctx.arc(x, y0 - (p.h + 0.15) * s - bob, 0.28 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- Luftbewegung sichtbar machen ----------
  function updateSpecks(g, W, H, simDt) {
    const want = T.wind.streakCount;
    const tl = V.toWorld(0, 0, W, H), br = V.toWorld(W, H, W, H);
    while (specks.length < want) specks.push({ x: tl.x + Math.random() * (br.x - tl.x), alt: br.alt + Math.random() * (tl.alt - br.alt), a: Math.random() * 6, c: Math.random() });
    for (const s of specks) {
      s.x += HB.abq.sim.windAt(g, s.x, s.alt) * simDt; s.a += simDt * T.wind.fade;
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
      if (Math.abs(u) < T.wind.calm) continue;
      const x = sx(s.x, 1, W), y = sy(s.alt, 1, H), len = Math.min(T.wind.streakLimit, Math.abs(u) * T.wind.streakLength) * Math.sign(u);
      ctx.globalAlpha = T.wind.drift * Math.abs(Math.sin(s.a * 0.5));
      ctx.beginPath(); ctx.moveTo(x - len, y); ctx.lineTo(x, y); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Dinge in der Luft ----------
  function drawSmoke(ctx, g, W, H) {
    for (const s of g.smoke) {
      const x = sx(s.x, 1, W), y = sy(s.alt, 1, H); if (x < -30 || x > W + 30) continue;
      const r = (1.2 + s.age * 0.12) * cam.ppm, a = Math.max(0, 0.55 - s.age / T.world.plumeLife * 0.55);
      ctx.fillStyle = 'rgba(120,115,110,' + a + ')'; ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, r), 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawPibals(ctx, g, W, H) {
    for (const p of g.pibals) {
      ctx.fillStyle = '#d7263d';
      for (const q of p.trail) { ctx.beginPath(); ctx.arc(sx(q.x, 1, W), sy(q.alt, 1, H), 2.6, 0, Math.PI * 2); ctx.fill(); }
      if (p.alt < T.world.pilotTop) {
        const x = sx(p.x, 1, W), y = sy(p.alt, 1, H);
        ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 19); ctx.stroke();
        P.cut(ctx, (c) => c.ellipse(x, y, 8, 10, 0, 0, Math.PI * 2), '#ff3b3b', { border: 1.5, tone: false });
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
      const f = Math.sin(g.phaseT * A.wingRate + i) * 0.6;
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
    ctx.fillStyle = 'rgba(60,60,60,0.5)'; ctx.fillRect(x + d * 6 * s - 0.4 * s, y - 2.5 * s * Math.abs(Math.sin(g.phaseT * A.propellerRate)), 0.8 * s, 5 * s * Math.abs(Math.sin(g.phaseT * A.propellerRate)));
  }
  function drawDrops(ctx, g, W, H) {
    for (const d of g.drops) {
      const x = sx(d.x, 1, W), y = sy(d.alt, 1, H);
      const size = Math.max(F.bagSize, cam.ppm);
      ctx.save(); ctx.translate(x, y); ctx.rotate(d.landed ? 0.3 : d.spin);
      P.cut(ctx, c => { c.moveTo(-size/2, -size); c.lineTo(size/2, -size); c.lineTo(0, -size/2);
        c.bezierCurveTo(size * 1.8, size, -size * 1.8, size, 0, -size/2); }, A.gold, { border: 1.8, edge:A.ink });
      ctx.restore();
    }
    const m = g.marker;
    if (m) {
      const x = sx(m.x, 1, W), y = sy(m.alt, 1, H), s = Math.max(3, cam.ppm * 0.5);
      ctx.strokeStyle = '#f6c445'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 1; i < 6; i++) ctx.lineTo(x + Math.sin(g.phaseT * A.streamerRate + i) * s * 0.6, y - i * s * (m.landed ? 0.15 : 1));
      ctx.stroke();
      P.cut(ctx, (c) => c.arc(x, y, s * 0.8, 0, Math.PI * 2), '#d7263d', { border: 1 });
    }
  }

  // ---------- Effekte ----------
  V.burst = function (x, alt, kind, n) {
    const COL = { spark: ['#fff27a', '#ffb000', '#ffffff'], splash: ['#8fc4e8', '#ffffff', '#4f8fb8'], sand: ['#c9b48a', '#a68b5b'], confetti: ['#e94f37', '#f6c445', '#2e86ab', '#1b998b', '#6a4c93'], feather: ['#2b2b2b', '#777'] }[kind];
    if (kind === 'confetti' || kind === 'splash' || kind === 'spark') rings.push({x, alt, age: 0});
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
      f.life -= dt / (f.kind === 'confetti' ? Q.confetti : Q.lifetime);
      f.vy -= (f.kind === 'confetti' || f.kind === 'feather' ? Q.air : Q.gravity) * dt;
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
      const w = f.kind === 'confetti' ? Q.paper : Q.chip;
      ctx.fillRect(-w / 2, -Q.chip / 2, w, Q.chip); ctx.restore();
    }
    ctx.restore();
  }

  // Vordere Papierkante. Yuccas und Kies liegen unterhalb der Spielfläche.
  function foreground(c, W, H) {
    const y = sy(0, 1, H);
    if (y > H - 12) return;
    const dx = cam.x * cam.ppm * 1.3, r = P.rng(618);
    c.save();
    for (const [a, col] of [[0.24, '#8a3e2d'], [0.49, '#442637'], [0.75, '#192c39']]) {
      const row = y + a * (H - y);
      c.fillStyle = col; c.beginPath(); c.moveTo(-2, H);
      for (let x = Math.floor(dx / 22) * 22 - 22; x < W + dx + 44; x += 22) {
        const pos = x - dx;
        c.lineTo(pos, row + Math.sin(x / 130 + a * 16) * 7 + Math.sin(x * 31) * 3);
      }
      c.lineTo(W + 5, H); c.fill();
    }
    const pad = Math.min(42, W * 0.06);
    for (const [x, sign] of [[pad, 1], [W - pad * 1.8, -1]]) {
      c.save(); c.translate(x, H); c.scale(sign, Math.min(1.3, (H - y) / 160));
      c.fillStyle = '#172937';
      for (let i = 0; i < 17; i++) {
        const end = r() * 145 - 72, top = -(1 - Math.abs(end) / 120) * (62 + r() * 71);
        c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(end / 2 - 12, top * 0.74, end, top);
        c.quadraticCurveTo(end / 2 + 10, top * 0.72, 10, 0); c.fill();
      }
      c.restore();
    }
    c.restore();
  }

  // ---------- Hauptzeichnung ----------
  V.draw = function (ctx, g, W, H, dtReal) {
    const L = g.L;
    if (!crowd) crowd = makeCrowd(L);
    const simDt = Math.min(dtReal, T.clock.maxFrame) * L.timeScale;
    updateSpecks(g, W, H, simDt);
    const base = cam;
    if (shake > 0) {
      const amplitude = K.shake * shake / cam.ppm;
      cam = { ...base, x: base.x + Math.sin(tremor * E.spring * 2) * amplitude, alt: base.alt + Math.sin(tremor * E.spring * 3) * amplitude };
    }
    ctx.save();
    scene.setCamera(cam.x, cam.alt, cam.ppm); scene.update(dtReal);
    const real = !!scene.real;
    const plates = real && scene.syncTraffic(g.traffic);
    const game = () => {
      ctx.save(); const dpr = ctx.canvas.width / W; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPlay(ctx, g, W, H, real);
      ctx.restore();
    };
    if (real) { scene.setGamePainter(game); scene.draw(); ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.width / W, 0, 0); ctx.restore(); }
    else { scene.draw(); if (!plates) drawTraffic(ctx, g, W, H, false); drawPlay(ctx, g, W, H, false); scene.drawFront(); ctx.restore(); }
    foreground(ctx, W, H);
    cam = base;
    if (g.tension > 0 && g.phase === 'fly') {
      const warn = ctx.createLinearGradient(0, H * E.skyTrail, 0, H);
      const pulse = reduced ? 1 : 0.8 + 0.2 * Math.cos(g.phaseT * E.pulse);
      warn.addColorStop(0, 'rgba(217,54,39,0)');
      warn.addColorStop(1, 'rgba(217,54,39,' + g.tension * E.warning * pulse + ')');
      ctx.fillStyle = warn; ctx.fillRect(0, 0, W, H);
    }
    P.grain(ctx, W, H, A.grain);
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(60,40,20,0)'); vg.addColorStop(1, 'rgba(60,40,20,' + A.vignette + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  };

  V.playerScale = function (g, W, H) {
    const min = Math.min(H * A.scoutHeight, A.maxHeight, W * A.scoutWidth);
    const flight = Math.min(A.minHeight, H * A.flightHeight, W * A.flightWidth);
    if (g.phase === 'done') {
      const end = ease((g.phaseT - K.reveal) / K.pullback);
      return (flight + (A.heroEnd - flight) * end) / 24;
    }
    const zoom = g.phase === 'scout' ? 0 : ease(g.phaseT / K.takeoff);
    return Math.max(cam.ppm * VIS, (min + (flight - min) * zoom) / 24);
  };

  function drawPlay(ctx, g, W, H, real) {
    drawGround(ctx, g, W, H, real);
    drawSmoke(ctx, g, W, H);
    if (g.phase === 'done') {
      const track = g.track.concat([{ x: g.st.balloon.x, alt: g.st.balloon.altitude }]);
      drawLine(ctx, track, W, H, { color: A.rim, width: 5 });
      drawLine(ctx, track, W, H, { color: A.red, width: 3, dash: [8, 4] });
    }
    drawSpecks(ctx, g, W, H);
    drawBirds(ctx, g, W, H);
    ghost(ctx, g, W, H);
    drawDrops(ctx, g, W, H);
    // Spielerballon
    const b = g.st.balloon, d = g.st.derived;
    const s = V.playerScale(g, W, H);
    const heat = Math.max(0, Math.min(1, (b.innerTemp - d.outsideTemp - F.hot) / F.range));
    const age = g.phaseT, reason = g.result?.reason;
    const fried = reason === 'strom' || reason === 'flugzeug';
    const hard = reason === 'landed' && !g.result.soft;
    const flop = fried || reason === 'river' || (hard && !g.result.home);
    const wobble = reduced ? 0 : Math.exp(-bumpAge * E.settle) * intensity;
    const squash = wobble * E.squash * (1 + Math.cos(Math.min(bumpAge, 1) * E.spring));
    const tilt = flop ? E.flop * ease(age / Q.ring) : wobble * Math.sin(Math.min(bumpAge, 1) * E.spring) * E.squash;
    const by = sy(b.altitude, 1, H) + (reason === 'river' ? s * ease(age / Q.ring) * 3 : 0);
    const bx = sx(b.x, 1, W);
    ctx.save(); ctx.translate(bx, by);
    const collapse = flop ? E.flop * ease(age / Q.ring) : 0;
    ctx.scale(1 + squash + collapse * 0.4, 1 - squash - collapse);
    ctx.translate(-bx, -by);
    drawBalloon(ctx, bx, by, s, {
      colors: g.result && g.result.reason === 'strom' ? ['#3b3b3b', '#555'] : [A.red, A.rim], pattern: 4, time: g.phaseT,
      burn: g.ctl.burner && g.phase === 'fly' && !g.trimming, heat, vent: g.ctl.vent && g.phase === 'fly' && !g.trimming, bags: g.sandbags, key: g.key, people: true, tilt,
    });
    ctx.restore();
    if (g.phase === 'scout') drawPibals(ctx, g, W, H);
    drawPlane(ctx, g, W, H);
    drawFx(ctx, W, H);
  }

  V.reset = function () { bumpAge = Infinity; intensity = 0; rings = []; fire = exhaust = refresh = 0; trajectory = []; fx = []; specks = []; cam = null; shake = 0; };
  HB.abq.view = V;
})(globalThis.HB = globalThis.HB || {});
