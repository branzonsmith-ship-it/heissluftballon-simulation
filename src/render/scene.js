// Hauptszene: Himmel, Landschaft, Ballon, Luftteilchen, Kraftpfeile.
// Vertrag: liest state, schreibt NIE hinein.
(function (HB) {
  'use strict';
  const T = HB.render.theme;

  const PX_PER_M = 1.6;        // Maßstab der Welt (Ballon selbst ist zur Lesbarkeit nicht maßstäblich)
  const BALLOON_SCREEN_H = 170; // px, Höhe des Ballons von Krone bis Korbboden

  function createScene(canvas) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    const cam = { x: 0, alt: 0 };
    const inner = makeParticles(90, 1);
    const outer = makeParticles(160, 2);
    let flicker = 0;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    resize();

    function draw(state, frameDt) {
      if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize();
      const b = state.balloon, d = state.derived;
      flicker += frameDt;

      // Kamera folgt weich; Ballon sitzt bei ~62 % der Bildhöhe
      cam.x += (b.x - cam.x) * Math.min(1, frameDt * 3);
      cam.alt += (b.altitude - cam.alt) * Math.min(1, frameDt * 3);
      const groundScreenY = h * 0.82;
      const camAltPx = Math.max(0, cam.alt * PX_PER_M - (groundScreenY - h * 0.62));
      const toY = (alt) => groundScreenY - alt * PX_PER_M + camAltPx;
      const toX = (x) => w / 2 + (x - cam.x) * PX_PER_M;

      drawSky(ctx, w, h, cam.alt);
      drawClouds(ctx, w, h, toX, toY, cam);
      drawHills(ctx, w, h, toY, cam);
      drawGround(ctx, w, h, toX, toY, cam);
      drawAltitudeScale(ctx, w, h, toY);

      const bx = toX(b.x);
      const basketY = toY(b.altitude) - 4;
      if (state.view.showParticles) drawOuterParticles(ctx, outer, w, h, d, frameDt, bx, basketY, toY(0));
      drawBalloon(ctx, bx, basketY, state, inner, frameDt, flicker);
      if (state.view.showForces) drawForces(ctx, bx, basketY, d, state);
      drawWindIndicator(ctx, w, d, state);
    }

    return { draw };
  }

  // ---------- Hintergrund ----------
  function drawSky(ctx, w, h, alt) {
    const t = Math.min(1, alt / 3000);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, T.mix(T.color('--sky-top', '#4a7fd0'), T.color('--sky-space', '#1b2a5c'), t));
    g.addColorStop(1, T.mix(T.color('--sky-bottom', '#cfe6ff'), T.color('--sky-top', '#4a7fd0'), t * 0.7));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function drawClouds(ctx, w, h, toX, toY, cam) {
    ctx.fillStyle = T.color('--cloud', '#ffffff');
    const span = w + 400;
    for (let i = 0; i < 16; i++) {
      const alt = 220 + i * 170 + hash(i) * 120;
      const y = toY(alt);
      if (y < -60 || y > h + 60) continue;
      // horizontal gekachelt, mit Parallaxe – zeigt Drift im Wind
      const sx = (((hash(i + 50) * span - cam.x * PX_PER_M * 0.6) % span) + span) % span - 200;
      cloud(ctx, sx, y, 30 + hash(i + 9) * 45);
    }
  }
  function cloud(ctx, x, y, r) {
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(x - r * 0.7, y + 4, r * 0.8, r * 0.45, 0, 0, Math.PI * 2);
    ctx.ellipse(x + r * 0.6, y - r * 0.25, r * 0.9, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawHills(ctx, w, h, toY, cam) {
    const layers = [
      { color: T.color('--hill-far', '#8fb3a0'), par: 0.15, amp: 70, base: 40 },
      { color: T.color('--hill-near', '#6f9b6a'), par: 0.35, amp: 45, base: 10 },
    ];
    for (const L of layers) {
      const y0 = toY(0);
      ctx.fillStyle = L.color;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) {
        const wx = x / PX_PER_M + cam.x * L.par;
        const y = y0 - L.base - L.amp * (0.5 + 0.3 * Math.sin(wx * 0.004) + 0.2 * Math.sin(wx * 0.011 + 1.3));
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.fill();
    }
  }

  function drawGround(ctx, w, h, toX, toY, cam) {
    const gy = toY(0);
    ctx.fillStyle = T.color('--ground', '#5f8f45');
    ctx.fillRect(0, gy, w, h - gy + 2);
    ctx.fillStyle = T.color('--ground-dark', '#4d7a37');
    ctx.fillRect(0, gy, w, 3);

    // Bäume und Häuser alle 25 m, pseudozufällig – zeigen horizontale Drift
    const step = 25;
    const left = cam.x - w / 2 / PX_PER_M - step, right = cam.x + w / 2 / PX_PER_M + step;
    for (let wx = Math.floor(left / step) * step; wx < right; wx += step) {
      const r = hash(wx * 0.37);
      const x = toX(wx + r * 10);
      if (r < 0.55) tree(ctx, x, gy, 10 + r * 14);
      else if (r < 0.65) house(ctx, x, gy);
    }
    // Startplatz-Markierung
    const sx = toX(0);
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.fillRect(sx - 30, gy + 4, 60, 3);
  }
  function tree(ctx, x, gy, s) {
    ctx.fillStyle = T.color('--trunk', '#6b4a2b');
    ctx.fillRect(x - 1.5, gy - s * 0.6, 3, s * 0.6);
    ctx.fillStyle = T.color('--tree', '#3f6e2f');
    ctx.beginPath();
    ctx.arc(x, gy - s * 0.8, s * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  function house(ctx, x, gy) {
    ctx.fillStyle = '#e9dcc4';
    ctx.fillRect(x - 9, gy - 12, 18, 12);
    ctx.fillStyle = '#b24a3a';
    ctx.beginPath(); ctx.moveTo(x - 11, gy - 12); ctx.lineTo(x, gy - 21); ctx.lineTo(x + 11, gy - 12); ctx.fill();
  }

  function drawAltitudeScale(ctx, w, h, toY) {
    ctx.save();
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = T.color('--scale', 'rgba(20,30,60,.65)');
    ctx.strokeStyle = T.color('--scale', 'rgba(20,30,60,.65)');
    for (let alt = 0; alt < 12000; alt += 50) {
      const y = toY(alt);
      if (y < -10) break;
      if (y > h + 10) continue;
      const major = alt % 250 === 0;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(major ? 14 : 7, y); ctx.stroke();
      if (major) ctx.fillText(alt + ' m', 18, y + 4);
    }
    ctx.restore();
  }

  // ---------- Ballon ----------
  function drawBalloon(ctx, x, basketY, state, inner, dt, flicker) {
    const d = state.derived, b = state.balloon;
    const H = BALLOON_SCREEN_H;
    const R = H * 0.33;              // Hüllenradius
    const cy = basketY - H + R;      // Mittelpunkt der Hülle
    const mouthY = cy + R * 1.55;
    const mouthW = R * 0.32;
    const heat = Math.min(1, Math.max(0, (b.innerTemp - d.outsideTemp) / 100));

    // Hüllen-Pfad
    const env = new Path2D();
    env.moveTo(x - mouthW, mouthY);
    env.bezierCurveTo(x - R * 1.25, cy + R * 0.6, x - R * 1.15, cy - R * 1.05, x, cy - R);
    env.bezierCurveTo(x + R * 1.15, cy - R * 1.05, x + R * 1.25, cy + R * 0.6, x + mouthW, mouthY);
    env.closePath();

    // Glühen bei Hitze
    if (heat > 0.05 && !state.view.thermal) {
      ctx.save();
      ctx.shadowColor = `rgba(255,140,40,${0.6 * heat})`;
      ctx.shadowBlur = 30 * heat;
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fill(env);
      ctx.restore();
    }

    ctx.save();
    if (state.view.thermal) {
      ctx.fillStyle = T.thermal((b.innerTemp - 273.15) / 120);
      ctx.fill(env);
    } else {
      // Bahnen in zwei Farben
      ctx.fillStyle = T.color('--envelope-a', '#d9483b');
      ctx.fill(env);
      ctx.clip(env);
      ctx.fillStyle = T.color('--envelope-b', '#f2c14e');
      const gores = 8;
      for (let i = 0; i < gores; i += 2) {
        const x0 = x - R * 1.2 + (i * 2.4 * R) / gores;
        ctx.beginPath();
        ctx.moveTo(x, cy - R * 1.1);
        ctx.quadraticCurveTo(x0 + R * 0.15, cy, x0 + R * 0.3, mouthY);
        ctx.lineTo(x0 + R * 0.3 + (2.4 * R) / gores, mouthY);
        ctx.quadraticCurveTo(x0 + R * 0.15 + (2.4 * R) / gores, cy, x, cy - R * 1.1);
        ctx.fill();
      }
      // Wärme-Tönung
      ctx.fillStyle = `rgba(255,120,30,${0.25 * heat})`;
      ctx.fillRect(x - R * 2, cy - R * 2, R * 4, R * 4);
    }
    ctx.restore();

    // Innenluft-Teilchen: Anzahl ~ Dichte, Tempo ~ sqrt(T)
    if (state.view.showParticles) {
      ctx.save();
      ctx.clip(env);
      const n = Math.round(inner.length * (d.rhoIn / 1.3));
      const speed = 25 * Math.sqrt(b.innerTemp / 288);
      ctx.fillStyle = T.color('--particle-inner', 'rgba(255,255,255,.85)');
      for (let i = 0; i < n; i++) {
        const p = inner[i];
        jiggle(p, speed, dt);
        ctx.beginPath();
        ctx.arc(x + p.x * R * 1.15, cy + p.y * R * 1.2 + R * 0.15, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke(env);

    // Seile und Korb
    const bw = 30, bh = 22;
    ctx.strokeStyle = '#3b2f2f';
    ctx.beginPath();
    ctx.moveTo(x - mouthW, mouthY); ctx.lineTo(x - bw / 2 + 2, basketY - bh);
    ctx.moveTo(x + mouthW, mouthY); ctx.lineTo(x + bw / 2 - 2, basketY - bh);
    ctx.stroke();

    // Flamme
    if (state.controls.burner) {
      const fl = 0.8 + 0.2 * Math.sin(flicker * 40) + 0.1 * Math.sin(flicker * 23);
      const fh = 38 * fl;
      const g = ctx.createLinearGradient(0, basketY - bh, 0, basketY - bh - fh);
      g.addColorStop(0, '#2f6bff'); g.addColorStop(0.25, '#ffd23f'); g.addColorStop(1, 'rgba(255,80,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 7, basketY - bh - 2);
      ctx.quadraticCurveTo(x - 10, basketY - bh - fh * 0.5, x, basketY - bh - fh);
      ctx.quadraticCurveTo(x + 10, basketY - bh - fh * 0.5, x + 7, basketY - bh - 2);
      ctx.fill();
    }
    // Ventil offen: Spalt oben mit entweichender Luft
    if (state.controls.vent) {
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const t = (flicker * 1.5 + i * 0.33) % 1;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.moveTo(x + i * 8, cy - R - 2 - t * 25);
        ctx.lineTo(x + i * 10, cy - R - 10 - t * 25);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = '#9a6b3a';
    ctx.fillRect(x - bw / 2, basketY - bh, bw, bh);
    ctx.strokeStyle = '#5a3d1e';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - bw / 2, basketY - bh, bw, bh);
    // Personen
    const n = state.params.passengers;
    ctx.fillStyle = '#2b2b2b';
    for (let i = 0; i < n; i++) {
      const px = x - bw / 2 + ((i + 0.5) * bw) / n;
      ctx.beginPath(); ctx.arc(px, basketY - bh - 3, 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- Außenluft-Teilchen ----------
  function drawOuterParticles(ctx, pool, w, h, d, dt, bx, by, groundY) {
    const n = Math.round(pool.length * (d.rhoOut / 1.3));
    const speed = 25 * Math.sqrt(d.outsideTemp / 288);
    ctx.fillStyle = T.color('--particle-outer', 'rgba(255,255,255,.55)');
    for (let i = 0; i < n; i++) {
      const p = pool[i];
      jiggle(p, speed, dt);
      const sx = bx + p.x * w * 0.5;
      const sy = by - 80 + p.y * h * 0.45;
      if (sy > groundY - 2) continue;
      ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- Kraftpfeile ----------
  // Auftrieb zeigt nach oben; daneben die beiden Gewichte Kopf-an-Fuß nach unten gestapelt.
  // So vergleicht man direkt die Pfeillängen: Ist der blaue länger als der Stapel, steigt der Ballon.
  function drawForces(ctx, x, basketY, d, state) {
    const f = d.forces;
    const k = 130 / 40000; // px pro N (40 kN ≈ 130 px)
    const cy = basketY - BALLOON_SCREEN_H * 0.55;
    const ox = BALLOON_SCREEN_H * 0.5;

    arrow(ctx, x + ox, cy, 0, -f.buoyancy * k, T.color('--force-buoyancy', '#1f6feb'), 'Auftrieb', kN(f.buoyancy), 'above');
    const innerLen = -f.innerAirWeight * k;
    arrow(ctx, x + ox + 34, cy, 0, innerLen, T.color('--force-innerair', '#e07b00'), 'Innenluft', kN(f.innerAirWeight), 'right');
    arrow(ctx, x + ox + 34, cy + innerLen, 0, -f.weight * k, T.color('--force-weight', '#333333'), 'Ballon + Personen', kN(f.weight), 'right');
    if (f.ground > 50) arrow(ctx, x, basketY + 2 + f.ground * k * 10, 0, -f.ground * k * 10, '#6b8e23', 'Boden trägt (10×)', kN(f.ground), 'right');

    // Summe aller Kräfte, 10× vergrößert, links vom Ballon
    const net = f.netY;
    const netColor = net >= 0 ? T.color('--force-net-up', '#1a9e5a') : T.color('--force-net-down', '#c62828');
    arrow(ctx, x - ox, cy, 0, -net * k * 10, netColor, 'Summe (10×)', kN(net), net >= 0 ? 'above' : 'below');
    if (Math.abs(f.dragY) > 50) {
      arrow(ctx, x - ox - 46, cy, 0, -f.dragY * k * 10, '#7a7a7a', 'Luftwiderstand (10×)', kN(f.dragY), f.dragY >= 0 ? 'above' : 'below');
    }
  }
  function kN(v) { return (Math.abs(v) / 1000).toFixed(1) + ' kN'; }

  function arrow(ctx, x, y, dx, dy, color, label, value, place) {
    const len = Math.hypot(dx, dy);
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    if (len > 3) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.stroke();
      const a = Math.atan2(dy, dx), s = 10;
      ctx.beginPath();
      ctx.moveTo(x + dx, y + dy);
      ctx.lineTo(x + dx - s * Math.cos(a - 0.45), y + dy - s * Math.sin(a - 0.45));
      ctx.lineTo(x + dx - s * Math.cos(a + 0.45), y + dy - s * Math.sin(a + 0.45));
      ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    }
    let tx = x, ty1, ty2;
    ctx.textAlign = 'center';
    if (place === 'right') { tx = x + 9; ctx.textAlign = 'left'; ty1 = y + dy / 2 - 2; ty2 = ty1 + 12; }
    else if (place === 'below') { ty1 = y + Math.max(dy, 0) + 16; ty2 = ty1 + 12; }
    else { ty2 = y + Math.min(dy, 0) - 6; ty1 = ty2 - 12; }
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.strokeText(value, tx, ty1); ctx.fillText(value, tx, ty1);
    ctx.font = '10px system-ui, sans-serif';
    ctx.strokeText(label, tx, ty2); ctx.fillText(label, tx, ty2);
    ctx.restore();
  }

  function drawWindIndicator(ctx, w, d, state) {
    if (!state.params.windSpeed) return;
    ctx.save();
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(20,30,60,.8)';
    ctx.textAlign = 'right';
    ctx.fillText(`Wind auf Ballonhöhe: ${d.wind.toFixed(1)} m/s →`, w - 12, 20);
    ctx.restore();
  }

  // ---------- Hilfsfunktionen ----------
  function makeParticles(n, seed) {
    const arr = [];
    for (let i = 0; i < n; i++) {
      const a = hash(i * 7.1 + seed), r = Math.sqrt(hash(i * 3.3 + seed * 11));
      arr.push({ x: Math.cos(a * 6.283) * r, y: Math.sin(a * 6.283) * r, vx: hash(i + seed * 5) - 0.5, vy: hash(i * 1.7 + seed) - 0.5 });
    }
    return arr;
  }
  // Brown'sche Bewegung in normierten Koordinaten [-1,1]
  function jiggle(p, speed, dt) {
    p.vx += (Math.random() - 0.5) * 2; p.vy += (Math.random() - 0.5) * 2;
    const m = Math.hypot(p.vx, p.vy) || 1;
    p.vx /= m; p.vy /= m;
    p.x += p.vx * speed * dt * 0.01; p.y += p.vy * speed * dt * 0.01;
    if (p.x * p.x + p.y * p.y > 1) { p.x *= -0.98; p.y *= -0.98; }
  }
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  HB.render.createScene = createScene;
})(globalThis.HB = globalThis.HB || {});
