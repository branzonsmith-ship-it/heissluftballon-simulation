// Drei Stempel für den Flug. Dasselbe Zeichen hängt über dem nächsten Ziel und auf der Bordkarte.
(function (HB) {
  'use strict';
  const P = HB.abq.paper, S = HB.abq.sim, T = HB.abq.tune, A = T.art, C = T.cue;
  const colors = [A.red, '#9d5309', A.green];

  function objectives(g) {
    const m = g.marker, L = g.L;
    return [
      { x: L.target.x, h: 0, ok: m?.landed && m.dist <= L.target.r, missed: m?.landed && m.dist > L.target.r },
      { x: L.pole.x, h: L.pole.h, ok: g.key },
      { x: 0, h: 0, ok: g.result?.home },
    ];
  }
  function stamp(c, i, x, y, radius, active, ok, missed) {
    c.save(); c.translate(x, y); c.scale(radius / 20, radius / 20);
    const color = ok ? A.green : colors[i];
    P.cut(c, p => p.arc(0, 0, 18, 0, 2 * Math.PI), active || ok ? color : A.rim, { border: 2, edge: A.rim, tone: false });
    c.fillStyle = c.strokeStyle = active || ok ? A.rim : color;
    c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    if (ok) { c.moveTo(-9, 0); c.lineTo(-2, 7); c.lineTo(10, -7); }
    else if (!i) { c.moveTo(-7, -7); c.lineTo(7, 7); c.moveTo(-7, 7); c.lineTo(7, -7); }
    else if (i === 1) {
      c.rotate(-0.65); c.lineWidth = 3.5; c.arc(-6, 0, 5, 0, 2 * Math.PI);
      c.moveTo(-1, 0); c.lineTo(11, 0); c.lineTo(11, 5); c.moveTo(6, 0); c.lineTo(6, 3);
    } else {
      c.lineWidth = 3; c.moveTo(-6, 10); c.lineTo(-6, -10); c.lineTo(10, -6); c.lineTo(-6, 0); c.fill();
    }
    c.stroke();
    if (missed) { c.strokeStyle = A.ink; c.beginPath(); c.moveTo(-14, 14); c.lineTo(14, -14); c.stroke(); }
    c.restore();
  }

  function title(c, W, H) {
    const scale = Math.min(1.45, W / 850, H / 490);
    c.save(); c.translate(W * 0.035, H * 0.05); c.scale(scale, scale); c.rotate(-0.04);
    c.fillStyle = A.rim; c.font = '900 31px Georgia, serif'; c.lineJoin = 'round';
    c.strokeStyle = A.ink; c.lineWidth = 6;
    c.strokeText('ALBUQUERQUE', 0, 35); c.fillText('ALBUQUERQUE', 0, 33);
    c.strokeStyle = A.rim; c.lineWidth = 0.9; c.strokeText('ALBUQUERQUE', 0, 33);
    P.cut(c, p => { p.moveTo(0, 45); p.lineTo(191, 44); p.lineTo(181, 56); p.lineTo(191, 66); p.lineTo(0, 65); }, A.red, { border: 1.3, tone: false });
    c.font = 'bold 12px Georgia, serif'; c.fillStyle = A.rim;
    c.fillText('B A L L O O N   F I E S T A', 12, 59);
    c.restore();
  }

  function route(c, W, H, obs, next, scout) {
    const small = W < A.compact, r = Math.min(C.badge, W / 22, H / 20);
    const x = small ? W / 2 : W - 4.65 * r, y = 16 + r;
    c.save(); c.translate(x, y); c.rotate(0.018);
    c.setLineDash([3, 5]); c.strokeStyle = A.rim; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-3 * r, 0); c.lineTo(3 * r, 0); c.stroke(); c.setLineDash([]);
    obs.forEach((o, i) => stamp(c, i, (i - 1) * 3 * r, 0, i === next ? r : r * 0.76, i === next, o.ok, o.missed));
    c.restore();
    if (scout && !small && H > T.camera.shortHeight) title(c, W, H);
  }

  function goal(c, g, W, H, V, o, i) {
    const [x, y] = V.toScreen(o.x, o.h, W, H);
    const r = Math.min(C.badge, W / 23, H / 22), pad = r + 12;
    const xmin = Math.min(108, W * 0.224);
    const px = Math.max(xmin, Math.min(W - pad, x));
    const py = Math.max(pad * 2.4, Math.min(H * 0.59, y - 3.2 * r));
    const outside = Math.abs(px - x) > 1 || y > H - T.camera.shortFloor || y < 0;
    const [bx, by] = V.toScreen(g.st.balloon.x, g.st.balloon.altitude, W, H);
    const close = Math.abs(bx - px) < V.playerScale(g, W, H) * 10 + r && by > py - r;
    if (close && !outside) return;
    c.save();
    if (outside) {
      c.translate(px, py); c.rotate(Math.atan2(y - py, x - px));
      P.cut(c, p => { p.moveTo(r, -7); p.lineTo(r + 11, 0); p.lineTo(r, 7); }, colors[i], { border: 2, tone: false });
      c.restore(); stamp(c, i, px, py, r, true); return;
    }
    c.strokeStyle = A.rim; c.lineWidth = 2; c.setLineDash([2, 5]);
    c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); c.setLineDash([]);
    const phase = (g.phaseT % C.dropCycle) / C.dropCycle;
    if (i === 0 && !g.marker) {
      const my = py + r + (y - py - r) * Math.min(1, phase * 1.35) ** 1.3;
      c.globalAlpha = Math.min(1, (1 - phase) * 5);
      P.cut(c, p => { p.moveTo(x, my); p.lineTo(x - 6, my - 9); p.lineTo(x + 6, my - 9); }, A.red, { border: 1.5, tone: false });
    }
    c.restore();
    stamp(c, i, px, py, r + Math.sin(g.phaseT * C.beat), true);
  }

  function motion(c, g, W, H, V) {
    const b = g.st.balloon, u = S.windAt(g, b.x, b.altitude);
    const [x, y] = V.toScreen(b.x, b.altitude, W, H);
    const s = V.playerScale(g, W, H);
    const dir = Math.sign(u), rising = Math.sign(b.vy);
    // Waagerechter Windsack = Luft am Korb, auch wenn der Ballon noch andersherum fährt.
    c.save(); c.translate(x, y - 8 * s);
    if (Math.abs(u) < T.wind.liveCalm) {
      c.translate(-s * 9, 0);
      P.cut(c, p => p.arc(0, 0, 4, 0, Math.PI * 2), A.ink, { border:2, tone:false });
    } else {
      c.scale(dir, 1);
      const n = Math.min(1, Math.abs(u) / T.wind.fullArrow);
      const end = 15 + C.liftScale * n, wave = Math.sin(g.phaseT * C.flutter) * 2;
      c.translate(s * 7.4 + 3, 0);
      P.cut(c, p => {
        p.moveTo(0, -4); p.lineTo(end - 8, wave - 4); p.lineTo(end - 8, wave - 9);
        p.lineTo(end + 4, wave); p.lineTo(end - 8, wave + 9); p.lineTo(end - 8, wave + 4);
        p.lineTo(0, 4); p.closePath();
      }, dir < 0 ? A.red : A.sky, { border: 2, tone: false });
    }
    c.restore();

    // Die kurze senkrechte Nadel zeigt die momentane Steigrate, keine Steuerempfehlung.
    c.save(); c.translate(x, y - s * 24 - (rising < 0 ? 31 : 17));
    if (Math.abs(b.vy) <= C.verticalDeadband) {
      P.cut(c, p => p.rect(-7, -2, 14, 4), A.ink, { border:2, tone:false });
    } else {
      c.scale(1, -rising);
      const end = C.liftScale * Math.min(1, Math.abs(b.vy) / C.verticalMax);
      P.cut(c, p => {
        p.moveTo(-3, -4); p.lineTo(3, -4); p.lineTo(3, end); p.lineTo(9, end);
        p.lineTo(0, end + 11); p.lineTo(-9, end); p.lineTo(-3, end); p.closePath();
      }, rising > 0 ? A.green : A.ink, { border: 2, tone: false });
    }
    c.restore();
  }

  function ladder(c, g, W, H, trim) {
    const height = Math.min(252, H * 0.43), dy = height / S.BANDS, w = Math.min(46, W * 0.095);
    const x = 14 + w / 2, bottom = H * 0.68;
    c.save(); c.translate(x, bottom);
    P.cut(c, p => p.rect(-w/2, -height - 6, w, height + 12), A.rim, {border:1, tone:false});
    for (let i = 0; i < S.BANDS; i++) {
      const y = -(i + 0.5) * dy, u = g.known[i];
      c.save(); c.translate(0, y);
      if (u == null || Math.abs(u) < T.wind.calm) {
        c.fillStyle = u == null ? '#ccbb99' : A.ink;
        c.fillRect(u == null ? -1 : -5, -1, u == null ? 2 : 10, 2);
      } else {
        c.scale(Math.sign(u) * w / 46, Math.min(1, dy / 14));
        c.fillStyle = u > 0 ? A.sky : A.red;
        c.fillRect(-12, -1.5, 20, 3);
        c.beginPath(); c.moveTo(5, -5); c.lineTo(14, 0); c.lineTo(5, 5); c.fill();
      }
      c.restore();
    }
    if (trim && g.phase === 'fly') {
      // Zielhöhe der Hilfe links in Gold, gemessener Wind rechts am dunklen Zeiger.
      const ty = -Math.min(height, Math.max(0, trim.target) * dy / S.BAND);
      P.cut(c, p => {p.moveTo(-w/2 + 2, ty); p.lineTo(-w/2 - 11, ty - 6); p.lineTo(-w/2 - 11, ty + 6);}, A.gold, {border:1.5,edge:A.ink,tone:false});
    }
    const y = -Math.min(height, g.st.balloon.altitude * dy / S.BAND);
    const u = S.windAt(g, g.st.balloon.x, g.st.balloon.altitude);
    c.save(); c.translate(0, y);
    const r = Math.min(w * 0.49, C.cursor * 2);
    P.cut(c, p => p.rect(-w/2 - 2, -C.cursor, w + 4, C.cursor * 2), A.ink, { border: 1.5, tone: false });
    c.scale(Math.sign(u) || 1, 1); c.fillStyle = A.rim;
    if (Math.abs(u) < T.wind.liveCalm) c.fillRect(-6, -1, 12, 2);
    else {
      c.fillRect(-r + 3, -1.6, r * 2 - 11, 3.2);
      c.beginPath(); c.moveTo(r - 10, -5); c.lineTo(r - 2, 0); c.lineTo(r - 10, 5); c.fill();
    }
    c.restore();
    P.cut(c, p => { p.moveTo(w/2, y); p.lineTo(w/2 + 11, y - 6); p.lineTo(w/2 + 11, y + 6); }, A.ink, { border:1, tone:false });
    c.restore();
  }
  function sight(c, g, W, H, V, aim) {
    const b = g.st.balloon;
    const [x, y] = V.toScreen(aim.x, 0, W, H);
    const [bx, by] = V.toScreen(b.x, b.altitude, W, H);
    if (y > H - T.camera.shortFloor) return;
    c.save(); c.lineWidth = 2; c.strokeStyle = A.rim; c.setLineDash([3,5]);
    c.beginPath(); c.moveTo(bx, by); c.lineTo(x, y); c.stroke(); c.setLineDash([]);
    c.lineWidth = 3; c.strokeStyle = A.ink; c.beginPath(); c.ellipse(x, y + 3, 12, 6, 0, 0, Math.PI*2); c.stroke();
    c.strokeStyle = aim.hit ? A.gold : A.rim; c.lineWidth = 2; c.stroke();
    if (aim.hit) {
      P.cut(c, p => {p.moveTo(x, y - 9); p.lineTo(x - 9, y - 22); p.lineTo(x + 9, y - 22);}, A.green, {border:2,tone:false});
    }
    c.restore();
  }

  function draw(c, g, W, H, V, aim, trim) {
    if (g.phase === 'done') return;
    c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const obs = objectives(g), next = obs.findIndex(o => !o.ok && !o.missed);
    route(c, W, H, obs, next, g.phase === 'scout');
    ladder(c, g, W, H, trim);
    if (g.phase === 'fly') motion(c, g, W, H, V);
    if (aim) sight(c, g, W, H, V, aim);
    if (next >= 0 && !aim?.hit) goal(c, g, W, H, V, obs[next], next);
    c.restore();
  }
  HB.abq.hud = { draw, objectives };
})(globalThis.HB = globalThis.HB || {});
