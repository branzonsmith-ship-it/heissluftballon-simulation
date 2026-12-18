// Hauptszene im Stil eines kolorierten Kupferstichs (Vorbilder: docs/bildquellen.md).
// Vertrag: liest state, schreibt NIE hinein. Was gezeigt wird, steuert state.unlocked.figures.
(function (HB) {
  'use strict';
  const T = HB.render.theme;
  const E = HB.render.engraving;

  const PX_PER_M = 1.6;          // Maßstab der Landschaft (der Ballon selbst ist zur Lesbarkeit vergrößert)
  const BALLOON_H = 250;         // px, Krone bis Korbboden
  const ink = () => T.color('--ink', '#2b2118');
  const warm = () => T.color('--warm', '#b4482c');
  const cold = () => T.color('--cold', '#2f4f73');
  const paperC = () => T.color('--paper', '#efe5cf');

  function createScene(canvas) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, bg = null;
    const cam = { x: 0, alt: 0, init: false };
    const inner = particles(160, 1), outer = particles(420, 2);
    let clock = 0;

    function resize() {
      dpr = window.devicePixelRatio || 1;
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bg = E.paper(w, h, dpr);
    }
    window.addEventListener('resize', resize);
    resize();

    function draw(state, dt) {
      if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize();
      clock += dt;
      const b = state.balloon, d = state.derived, figs = state.unlocked.figures;
      const has = (f) => figs.includes(f);

      if (!cam.init) { cam.x = b.x; cam.alt = b.altitude; cam.init = true; }
      cam.x += (b.x - cam.x) * Math.min(1, dt * 3);
      cam.alt += (b.altitude - cam.alt) * Math.min(1, dt * 3);
      const groundY = h * 0.84;
      const lift = Math.max(0, cam.alt * PX_PER_M - (groundY - h * 0.6));
      const toY = (alt) => groundY - alt * PX_PER_M + lift;
      const toX = (x) => w / 2 + (x - cam.x) * PX_PER_M;

      ctx.drawImage(bg, 0, 0, w, h);
      sky(ctx, w, toY(0), cam.alt);
      clouds(ctx, w, h, toY, cam);
      if (has('band') && state.lesson.band) band(ctx, w, toY, state.lesson.band);
      hills(ctx, w, h, toY, cam);
      ground(ctx, w, h, toX, toY, cam);
      if (has('scale')) scale(ctx, h, toY);

      const bx = toX(b.x), by = toY(b.altitude) - 2;
      balloon(ctx, bx, by, state, inner, outer, dt, clock, has('particles'), toY(0));
      if (has('forces')) forces(ctx, bx, by, d);
      if (has('lens')) HB.render.figures.lens(ctx, 24, 24, state, dt);
      if (has('thermometer')) HB.render.figures.thermometers(ctx, w - 154, 64, state);
      if (state.params.windSpeed) wind(ctx, w, h, d, clock);
    }
    return { draw };
  }

  // ---------- Himmel: waagrechte Schraffur, oben dichter ----------
  function sky(ctx, w, horizonY, alt) {
    const top = 0, bottom = Math.min(horizonY, ctx.canvas.clientHeight);
    const dark = Math.min(1, alt / 4000);
    ctx.save();
    ctx.strokeStyle = ink();
    let y = top + 2, i = 0;
    while (y < bottom) {
      const t = (y - top) / Math.max(1, bottom - top); // 0 oben, 1 Horizont
      ctx.globalAlpha = 0.16 + 0.22 * (1 - t) + 0.25 * dark;
      ctx.lineWidth = 0.6 + 0.6 * (1 - t);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.013 + i) * 0.6);
      ctx.stroke();
      y += 2.6 + 9 * t * t * (1 - dark * 0.6);
      i++;
    }
    ctx.restore();
  }

  function clouds(ctx, w, h, toY, cam) {
    const span = w + 500;
    for (let i = 0; i < 18; i++) {
      const alt = 200 + i * 160 + hash(i) * 110;
      const y = toY(alt);
      if (y < -80 || y > h + 80) continue;
      const x = (((hash(i + 50) * span - cam.x * PX_PER_M * 0.6) % span) + span) % span - 250;
      cloud(ctx, x, y, 34 + hash(i + 9) * 40, i);
    }
  }
  function cloud(ctx, x, y, r, seed) {
    const p = new Path2D();
    const n = 7;
    p.moveTo(x - r * 1.8, y + r * 0.3);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const px = x - r * 1.8 + t * r * 3.6;
      const bump = r * (0.35 + 0.45 * Math.sin(Math.PI * t)) * (0.8 + 0.4 * hash(seed * 13 + i));
      p.quadraticCurveTo(px - r * 0.25, y - bump * 1.3, px + r * 0.3, y - bump * 0.4);
    }
    p.lineTo(x + r * 1.8, y + r * 0.3);
    p.closePath();
    ctx.save();
    ctx.fillStyle = paperC(); ctx.globalAlpha = 0.92; ctx.fill(p); ctx.globalAlpha = 1;
    ctx.clip(p);
    E.hatch(ctx, { x: x - r * 2, y: y - r * 0.1, w: r * 4, h: r * 0.6 }, 0, 3, 0.5, ink());
    ctx.restore();
    ctx.save(); ctx.strokeStyle = ink(); ctx.lineWidth = 0.9; ctx.stroke(p); ctx.restore();
  }

  function band(ctx, w, toY, [lo, hi]) {
    ctx.save();
    ctx.strokeStyle = warm(); ctx.lineWidth = 1.2; ctx.setLineDash([2, 5]);
    for (const a of [lo, hi]) { const y = toY(a); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.restore();
    E.label(ctx, `Ziel: ${lo}–${hi} m`, w - 80, (toY(lo) + toY(hi)) / 2, { italic: true, size: 16, color: warm() });
  }

  function hills(ctx, w, h, toY, cam) {
    const layers = [
      { par: 0.12, amp: 80, base: 34, alpha: 0.35, sp: 5 },
      { par: 0.3, amp: 46, base: 8, alpha: 0.6, sp: 3.6 },
    ];
    for (const L of layers) {
      const y0 = toY(0);
      const p = new Path2D();
      p.moveTo(0, y0 + 2);
      for (let x = 0; x <= w + 8; x += 8) {
        const wx = x / PX_PER_M + cam.x * L.par;
        p.lineTo(x, y0 - L.base - L.amp * (0.5 + 0.3 * Math.sin(wx * 0.004) + 0.2 * Math.sin(wx * 0.011 + 1.3)));
      }
      p.lineTo(w, y0 + 2); p.closePath();
      ctx.save();
      ctx.fillStyle = paperC(); ctx.fill(p);
      ctx.clip(p);
      ctx.globalAlpha = L.alpha;
      E.hatch(ctx, { x: 0, y: y0 - L.base - L.amp, w, h: L.amp + L.base }, -0.35, L.sp, 0.6, ink(), 0.8);
      ctx.restore();
      ctx.save(); ctx.globalAlpha = L.alpha + 0.2; ctx.strokeStyle = ink(); ctx.lineWidth = 0.9; ctx.stroke(p); ctx.restore();
    }
  }

  function ground(ctx, w, h, toX, toY, cam) {
    const gy = toY(0);
    if (gy > h + 10) return;
    ctx.save();
    ctx.fillStyle = paperC(); ctx.fillRect(0, gy, w, h - gy);
    // Ackerfurchen: waagrechte Striche, nach vorn weiter
    ctx.strokeStyle = ink(); ctx.globalAlpha = 0.55;
    for (let y = gy + 3, s = 2.5; y < h; y += s, s *= 1.18) {
      ctx.lineWidth = 0.5 + (y - gy) / 300;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    ctx.restore();

    const step = 22;
    const left = cam.x - w / 2 / PX_PER_M - step, right = cam.x + w / 2 / PX_PER_M + step;
    for (let wx = Math.floor(left / step) * step; wx < right; wx += step) {
      if (Math.abs(wx) < 40) continue; // Startplatz frei
      const r = hash(wx * 0.37);
      const x = toX(wx + r * 8);
      if (r < 0.5) tree(ctx, x, gy, 12 + r * 18, wx);
      else if (r < 0.58) house(ctx, x, gy, r > 0.55);
    }
    // Startplatz mit Fähnchen
    for (const s of [-1, 1]) {
      const fx = toX(s * 30);
      ctx.save(); ctx.strokeStyle = ink(); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(fx, gy); ctx.lineTo(fx, gy - 22); ctx.stroke();
      ctx.fillStyle = warm(); ctx.beginPath(); ctx.moveTo(fx, gy - 22); ctx.lineTo(fx + 10 * s, gy - 18); ctx.lineTo(fx, gy - 14); ctx.fill();
      ctx.restore();
    }
  }
  function tree(ctx, x, gy, s, seed) {
    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy - s * 0.55); ctx.stroke();
    const crown = new Path2D();
    const cy = gy - s * 0.9, r = s * 0.45;
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rr = r * (0.85 + 0.25 * hash(seed + i));
      const px = x + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.9;
      i ? crown.quadraticCurveTo(x + Math.cos(a - 0.3) * rr * 1.2, cy + Math.sin(a - 0.3) * rr * 1.1, px, py) : crown.moveTo(px, py);
    }
    ctx.fillStyle = paperC(); ctx.fill(crown);
    ctx.save(); ctx.clip(crown);
    E.hatch(ctx, { x: x - r, y: cy - r, w: r * 2.2, h: r * 2 }, 0.8, 2.2, 0.6, ink());
    ctx.restore();
    ctx.lineWidth = 0.9; ctx.stroke(crown);
    ctx.restore();
  }
  function house(ctx, x, gy, spire) {
    ctx.save();
    ctx.strokeStyle = ink(); ctx.fillStyle = paperC(); ctx.lineWidth = 0.9;
    ctx.fillRect(x - 10, gy - 13, 20, 13); ctx.strokeRect(x - 10, gy - 13, 20, 13);
    ctx.beginPath(); ctx.moveTo(x - 12, gy - 13); ctx.lineTo(x, gy - (spire ? 34 : 22)); ctx.lineTo(x + 12, gy - 13); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip();
    E.hatch(ctx, { x: x - 12, y: gy - 34, w: 24, h: 22 }, 1.2, 2, 0.5, ink());
    ctx.restore();
    ctx.fillStyle = ink(); ctx.fillRect(x - 2, gy - 7, 4, 7);
    ctx.restore();
  }

  function scale(ctx, h, toY) {
    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(14, h); ctx.stroke();
    for (let alt = 0; alt < 12000; alt += 50) {
      const y = toY(alt);
      if (y < -10) break;
      if (y > h + 10) continue;
      const major = alt % 250 === 0;
      ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(major ? 28 : 20, y); ctx.stroke();
      if (major) E.label(ctx, `${alt} m`, 34, y, { size: 13, align: 'left', italic: true });
    }
    ctx.restore();
  }

  // ---------- Der Ballon ----------
  function balloon(ctx, x, basketY, state, inner, outer, dt, clock, showParticles, groundY, size) {
    const b = state.balloon, d = state.derived, c = state.controls;
    const H = size || BALLOON_H;
    const k = H / BALLOON_H; // Maßstab für Korb, Flamme, Linien
    const R = H * 0.3;
    const cy = basketY - H + R + 4;    // Mittelpunkt der Kuppel
    const neckY = cy + R * 1.7;        // unterer Rand der Hülle
    const neckW = R * 0.36;
    const heat = Math.min(1, Math.max(0, (b.innerTemp - d.outsideTemp) / 95));

    const env = new Path2D();
    env.moveTo(x - neckW, neckY);
    env.bezierCurveTo(x - R * 0.75, cy + R * 1.05, x - R * 1.12, cy + R * 0.35, x - R * 1.05, cy - R * 0.1);
    env.bezierCurveTo(x - R * 1.0, cy - R * 0.95, x - R * 0.35, cy - R * 1.12, x, cy - R * 1.12);
    env.bezierCurveTo(x + R * 0.35, cy - R * 1.12, x + R * 1.0, cy - R * 0.95, x + R * 1.05, cy - R * 0.1);
    env.bezierCurveTo(x + R * 1.12, cy + R * 0.35, x + R * 0.75, cy + R * 1.05, x + neckW, neckY);
    env.closePath();

    // Luftteilchen außen: gleiche Teilchen pro Fläche wie innen bei gleicher Dichte,
    // damit man den Unterschied direkt sieht. Nur in einem Hof um den Ballon.
    const PER_PX = 60 / (Math.PI * R * R); // Teilchen pro px² bei Dichte 1 kg/m³
    if (showParticles) {
      const bw2 = R * 2.3, bh2 = R * 2.1, ocx = x, ocy = cy + R * 0.25;
      const n = Math.min(outer.length, Math.round(PER_PX * d.rhoOut * (4 * bw2 * bh2) * 0.785));
      const speed = 22 * Math.sqrt(d.outsideTemp / 288);
      const sc = ctx.getTransform().a;
      ctx.save();
      ctx.fillStyle = cold();
      for (let i = 0; i < n; i++) {
        const p = outer[i];
        jiggle(p, speed, dt);
        const px = ocx + p.x * bw2, py = ocy + p.y * bh2;
        if (py > groundY - 3 || ctx.isPointInPath(env, px * sc, py * sc)) continue;
        ctx.globalAlpha = Math.max(0, 1 - (p.x * p.x + p.y * p.y) ** 2);
        ctx.beginPath(); ctx.arc(px, py, 1.9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Grund + Lavierung: kalt blau-grau, heiß rötlich
    ctx.save();
    ctx.fillStyle = paperC(); ctx.fill(env);
    ctx.fillStyle = T.mix(T.color('--cold-wash', '#8aa0b8'), T.color('--warm-wash', '#d9774f'), heat);
    ctx.globalAlpha = 0.28 + 0.32 * heat; ctx.fill(env); ctx.globalAlpha = 1;

    ctx.clip(env);
    // Bahnen (Meridiane)
    ctx.strokeStyle = ink(); ctx.lineWidth = 0.7;
    for (let i = -3; i <= 3; i++) {
      const k = i / 3.4;
      ctx.beginPath();
      ctx.moveTo(x, cy - R * 1.12);
      ctx.bezierCurveTo(x + k * R * 1.3, cy - R * 0.9, x + k * R * 1.5, cy + R * 0.5, x + k * neckW, neckY);
      ctx.stroke();
    }
    // Schatten rechts: Schraffur, ganz rechts Kreuzschraffur
    ctx.save();
    ctx.beginPath(); ctx.rect(x + R * 0.2, cy - R * 1.3, R * 1.2, R * 3.2); ctx.clip();
    E.hatch(ctx, { x: x, y: cy - R * 1.3, w: R * 1.4, h: R * 3.2 }, 1.2, 3.4, 0.6, ink());
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.rect(x + R * 0.65, cy - R * 1.3, R, R * 3.2); ctx.clip();
    E.hatch(ctx, { x: x, y: cy - R * 1.3, w: R * 1.4, h: R * 3.2 }, -0.4, 3.4, 0.5, ink());
    ctx.restore();
    // Unterseite der Kuppel abdunkeln
    ctx.save();
    ctx.beginPath(); ctx.rect(x - R * 1.2, cy + R * 0.9, R * 2.4, R); ctx.clip();
    E.hatch(ctx, { x: x - R * 1.2, y: cy + R * 0.9, w: R * 2.4, h: R }, 0.15, 3, 0.5, ink());
    ctx.restore();

    // Zierbänder wie bei den Montgolfièren von 1783
    ctx.lineWidth = 0.9;
    for (const by of [cy - R * 0.25, cy + R * 0.55]) {
      ctx.beginPath(); ctx.moveTo(x - R * 1.2, by - 5); ctx.lineTo(x + R * 1.2, by - 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - R * 1.2, by + 5); ctx.lineTo(x + R * 1.2, by + 5); ctx.stroke();
      ctx.beginPath();
      for (let k = -12; k <= 12; k++) { const px = x + k * R * 0.1; ctx.lineTo(px, by + (k % 2 ? -4 : 4)); }
      ctx.stroke();
    }
    // Girlande unten
    ctx.beginPath();
    for (let k = -5; k < 5; k++) {
      const px = x + k * R * 0.17;
      ctx.moveTo(px, cy + R * 1.08); ctx.quadraticCurveTo(px + R * 0.085, cy + R * 1.22, px + R * 0.17, cy + R * 1.08);
    }
    ctx.stroke();

    // Luftteilchen innen: rötlich, Anzahl ~ Dichte, Tempo ~ Temperatur
    if (showParticles) {
      const n = Math.min(inner.length, Math.round(60 * d.rhoIn));
      const speed = 22 * Math.sqrt(b.innerTemp / 288);
      ctx.fillStyle = warm();
      for (let i = 0; i < n; i++) {
        const p = inner[i];
        jiggle(p, speed, dt);
        const px = x + p.x * R * 1.0, py = cy + p.y * R * 1.05 + R * 0.2;
        ctx.beginPath(); ctx.arc(px, py, 2.1, 0, Math.PI * 2);
        ctx.strokeStyle = paperC(); ctx.lineWidth = 1.2; ctx.stroke(); ctx.fill();
      }
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 1.8; ctx.stroke(env);

    // Ventil an der Krone
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(x, cy - R * 1.1, R * 0.14, R * 0.04, 0, 0, Math.PI * 2); ctx.stroke();
    if (c.vent) {
      ctx.strokeStyle = warm(); ctx.lineWidth = 1.3;
      for (let i = -1; i <= 1; i++) {
        const t = (clock * 1.2 + (i + 1) * 0.33) % 1;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        const sx = x + i * 9, sy = cy - R * 1.14 - t * 34;
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(sx + 5, sy - 6, sx - 5, sy - 10, sx, sy - 16);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Ventilleine
      ctx.strokeStyle = ink(); ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(x, cy - R * 1.08); ctx.lineTo(x + 2, basketY - 24); ctx.stroke();
    }

    // Seile, Brennerrahmen, Korb
    const bw = 34 * k, bh = 24 * k;
    ctx.strokeStyle = ink(); ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - neckW, neckY); ctx.lineTo(x - bw / 2 + 1, basketY - bh);
    ctx.moveTo(x + neckW, neckY); ctx.lineTo(x + bw / 2 - 1, basketY - bh);
    ctx.moveTo(x - neckW * 0.4, neckY); ctx.lineTo(x - bw / 6, basketY - bh);
    ctx.moveTo(x + neckW * 0.4, neckY); ctx.lineTo(x + bw / 6, basketY - bh);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(x, neckY, neckW, 3, 0, 0, Math.PI * 2); ctx.stroke();

    if (c.burner) flame(ctx, x, basketY - bh - 4 * k, clock, k);

    // Menschen
    const n = state.params.passengers;
    for (let i = 0; i < n; i++) {
      const px = x - bw / 2 + ((i + 0.5) * bw) / n;
      ctx.fillStyle = paperC(); ctx.strokeStyle = ink(); ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(px, basketY - bh - 4 * k, 3.2 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Korb mit Flechtwerk
    const basket = new Path2D();
    basket.moveTo(x - bw / 2, basketY - bh); basket.lineTo(x + bw / 2, basketY - bh);
    basket.lineTo(x + bw / 2 - 3, basketY); basket.lineTo(x - bw / 2 + 3, basketY); basket.closePath();
    ctx.fillStyle = paperC(); ctx.fill(basket);
    ctx.save(); ctx.clip(basket);
    E.hatch(ctx, { x: x - bw / 2, y: basketY - bh, w: bw, h: bh }, 0, 3, 0.7, ink());
    E.hatch(ctx, { x: x - bw / 2, y: basketY - bh, w: bw, h: bh }, Math.PI / 2, 5, 0.5, ink());
    ctx.restore();
    ctx.lineWidth = 1.4; ctx.stroke(basket);
    ctx.restore();
  }

  function flame(ctx, x, y, clock, k) {
    k = k || 1;
    const f = 0.85 + 0.15 * Math.sin(clock * 37) + 0.08 * Math.sin(clock * 21);
    const fh = 44 * f * k;
    const p = new Path2D();
    p.moveTo(x - 7, y);
    p.bezierCurveTo(x - 12, y - fh * 0.4, x - 3, y - fh * 0.6, x + Math.sin(clock * 9) * 3, y - fh);
    p.bezierCurveTo(x + 4, y - fh * 0.6, x + 12, y - fh * 0.4, x + 7, y);
    p.closePath();
    ctx.save();
    ctx.fillStyle = T.color('--flame', '#e0a13a'); ctx.globalAlpha = 0.85; ctx.fill(p); ctx.globalAlpha = 1;
    ctx.strokeStyle = warm(); ctx.lineWidth = 1.2; ctx.stroke(p);
    // Strahlen
    ctx.strokeStyle = warm(); ctx.lineWidth = 0.7;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.32;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 16, y - fh * 0.5 + Math.sin(a) * 16);
      ctx.lineTo(x + Math.cos(a) * 24, y - fh * 0.5 + Math.sin(a) * 24);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Kräfte: A hebt, B zieht – beide vom selben Punkt, damit man die Längen vergleicht ----------
  function forces(ctx, x, basketY, d) {
    const f = d.forces;
    const k = 120 / 40000; // px pro N
    const ox = x + BALLOON_H * 0.42, oy = basketY - BALLOON_H * 0.58;
    const up = f.buoyancy, down = -(f.innerAirWeight + f.weight);
    ctx.save();
    ctx.fillStyle = ink(); ctx.beginPath(); ctx.arc(ox, oy, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    E.arrow(ctx, ox, oy, 0, -up * k, 'A');
    E.arrow(ctx, ox + 14, oy, 0, down * k, 'B');
    E.label(ctx, 'Auftrieb', ox + 30, oy - up * k * 0.55, { size: 14, italic: true, align: 'left' });
    E.label(ctx, 'Gewicht', ox + 30, oy + down * k * 0.55, { size: 14, italic: true, align: 'left' });
  }

  function wind(ctx, w, h, d, clock) {
    if (!d.wind) return;
    ctx.save();
    ctx.strokeStyle = ink(); ctx.globalAlpha = 0.5; ctx.lineWidth = 0.8;
    for (let i = 0; i < 6; i++) {
      const y = 80 + i * 60 + hash(i) * 40;
      const x = ((clock * d.wind * 30 + hash(i + 3) * w) % (w + 200)) - 100;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 30, y - 6, x + 50, y + 6, x + 80, y);
      ctx.stroke();
    }
    ctx.restore();
    E.label(ctx, `Wind ${d.wind.toFixed(1).replace('.', ',')} m/s`, w - 90, h - 24, { size: 14, italic: true });
  }

  // ---------- Hilfsfunktionen ----------
  function particles(n, seed) {
    const arr = [];
    for (let i = 0; i < n; i++) {
      const a = hash(i * 7.1 + seed), r = Math.sqrt(hash(i * 3.3 + seed * 11));
      arr.push({ x: Math.cos(a * 6.283) * r, y: Math.sin(a * 6.283) * r, vx: hash(i + seed * 5) - 0.5, vy: hash(i * 1.7 + seed) - 0.5 });
    }
    return arr;
  }
  function jiggle(p, speed, dt) {
    p.vx += (Math.random() - 0.5) * 1.6; p.vy += (Math.random() - 0.5) * 1.6;
    const m = Math.hypot(p.vx, p.vy) || 1;
    p.vx /= m; p.vy /= m;
    p.x += p.vx * speed * dt * 0.012; p.y += p.vy * speed * dt * 0.012;
    if (p.x * p.x + p.y * p.y > 1) { p.x *= -0.97; p.y *= -0.97; }
  }
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  HB.render.createScene = createScene;
  // Bausteine, die auch der Parcours (src/render/course.js) nutzt
  HB.render.parts = { sky, cloud, tree, house, balloon, flame, particles, hash, BALLOON_H };
})(globalThis.HB = globalThis.HB || {});
