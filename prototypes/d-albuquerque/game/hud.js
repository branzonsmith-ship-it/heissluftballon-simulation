// Anzeigen auf dem Canvas: Aufgaben-Zettel, Erkundungs-Uhr, Steigmesser, Pfeil zum nächsten Ziel. Keine Zahlen.
(function (HB) {
  'use strict';
  const P = HB.abq.paper, H = {};

  function slip(ctx, x, y, w, h, rot, color) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot);
    P.cut(ctx, (c) => c.rect(-w / 2, -h / 2, w, h), color || '#fbf6ea', { border: 0, tone: false, sx: 3, sy: 4 });
    ctx.restore();
  }

  function icon(ctx, kind, x, y, s) {
    ctx.save(); ctx.lineWidth = 3; ctx.lineCap = 'round';
    if (kind === 'x') { ctx.strokeStyle = '#d7263d'; ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.6); ctx.lineTo(x + s, y + s * 0.6); ctx.moveTo(x + s, y - s * 0.6); ctx.lineTo(x - s, y + s * 0.6); ctx.stroke(); }
    if (kind === 'key') { ctx.strokeStyle = '#c08a00'; ctx.beginPath(); ctx.arc(x - s * 0.5, y, s * 0.45, 0, Math.PI * 2); ctx.moveTo(x - s * 0.05, y); ctx.lineTo(x + s, y); ctx.lineTo(x + s, y + s * 0.4); ctx.moveTo(x + s * 0.55, y); ctx.lineTo(x + s * 0.55, y + s * 0.35); ctx.stroke(); }
    if (kind === 'home') { ctx.fillStyle = '#93b95c'; ctx.fillRect(x - s, y + s * 0.2, s * 2, s * 0.5); ctx.fillStyle = '#d7263d'; ctx.beginPath(); ctx.moveTo(x - s * 0.2, y + s * 0.2); ctx.lineTo(x - s * 0.2, y - s); ctx.lineTo(x + s * 0.7, y - s * 0.7); ctx.lineTo(x - s * 0.2, y - s * 0.4); ctx.fill(); }
    ctx.restore();
  }

  function objectives(g) {
    const r = g.result;
    return [
      { k: 'x', text: '1  Marker aufs Kreuz', done: g.marker && g.marker.landed && g.marker.dist <= g.L.target.r, failed: g.marker && g.marker.landed && g.marker.dist > g.L.target.r, x: g.L.target.x },
      { k: 'key', text: '2  Schlüssel vom Pfahl', done: g.key, x: g.L.pole.x },
      { k: 'home', text: '3  Zurück zum Start', done: !!(r && r.home), x: 0 },
    ];
  }

  H.draw = function (ctx, g, W, Hh, V) {
    ctx.save();
    ctx.textBaseline = 'middle';
    // Kopfzeile wie eine Zeitungsmarke
    slip(ctx, 14, 12, 250, 46, -0.02, '#2a1f17');
    ctx.fillStyle = '#fbf6ea'; ctx.font = '900 22px Georgia, serif'; ctx.fillText('ALBUQUERQUE', 26, 30);
    ctx.font = 'italic 13px Georgia, serif'; ctx.fillText('Balloon Fiesta · Die Box', 26, 48);
    // Aufgaben
    const obs = objectives(g);
    obs.forEach((o, i) => {
      const y = 70 + i * 40;
      slip(ctx, 14, y, 250, 32, (i % 2 ? 0.012 : -0.01));
      icon(ctx, o.k, 34, y + 16, 9);
      ctx.fillStyle = o.done || o.failed ? '#8a7a6a' : '#2a1f17'; ctx.font = '16px Georgia, serif'; ctx.fillText(o.text, 54, y + 17);
      if (o.done || o.failed) {
        ctx.strokeStyle = o.done ? '#1b7f3b' : '#d7263d'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(52, y + 17); ctx.lineTo(54 + ctx.measureText(o.text).width, y + 17); ctx.stroke();
        ctx.font = '900 22px Georgia, serif'; ctx.fillStyle = o.done ? '#1b7f3b' : '#d7263d'; ctx.fillText(o.done ? '✓' : '✗', 236, y + 16);
      }
    });

    // Windleiter: was die Pilotballone gezeigt haben, Höhe für Höhe. Im Flug die einzige Windanzeige.
    {
      const S = HB.abq.sim, top = 214, bot = Math.min(Hh - 100, top + 400), x0 = 14, w = 110;
      const bandH = (bot - top) / S.BANDS;
      slip(ctx, x0, top - 30, w, bot - top + 40, 0.006);
      ctx.fillStyle = '#2a1f17'; ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('Windleiter', x0 + w / 2, top - 15);
      for (let i = 0; i < S.BANDS; i++) {
        const y = bot - (i + 0.5) * bandH, u = g.known[i];
        if (u == null) { ctx.fillStyle = '#b8a88f'; ctx.font = '12px Georgia, serif'; ctx.fillText('?', x0 + w / 2, y); continue; }
        if (Math.abs(u) < 1) { ctx.fillStyle = '#6b5a4a'; ctx.font = 'italic 11px Georgia, serif'; ctx.fillText('still', x0 + w / 2, y); continue; }
        const len = Math.min(40, 10 + Math.abs(u) * 5), d = Math.sign(u), cx = x0 + w / 2;
        ctx.strokeStyle = ctx.fillStyle = d > 0 ? '#2e86ab' : '#d7263d'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - d * len / 2, y); ctx.lineTo(cx + d * len / 2, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + d * (len / 2 + 6), y); ctx.lineTo(cx + d * len / 2 - d * 2, y - 6); ctx.lineTo(cx + d * len / 2 - d * 2, y + 6); ctx.fill();
      }
      ctx.font = 'italic 11px Georgia, serif'; ctx.fillStyle = '#6b5a4a';
      ctx.fillText('oben', x0 + w / 2, top - 3); ctx.fillText('Boden', x0 + w / 2, bot + 4);
      // Du-Marke an deiner Höhe
      const alt = g.st.balloon.altitude, yy = bot - Math.min(1, alt / (S.BAND * S.BANDS)) * (bot - top);
      ctx.fillStyle = '#2a1f17'; ctx.beginPath(); ctx.moveTo(x0 + w + 2, yy); ctx.lineTo(x0 + w + 14, yy - 7); ctx.lineTo(x0 + w + 14, yy + 7); ctx.fill();
      ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillText('Du', x0 + w + 16, yy + 1);
      ctx.textAlign = 'left';
    }

    if (g.phase === 'scout') {
      // Uhr
      const left = Math.max(0, g.scoutLeft) / g.L.scoutSeconds;
      const cx = W / 2, cy = 52;
      P.cut(ctx, (c) => c.arc(cx, cy, 34, 0, Math.PI * 2), '#fbf6ea', { border: 0, tone: false });
      ctx.fillStyle = left < 0.25 ? '#d7263d' : '#2a1f17';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a1f17'; ctx.font = 'italic 15px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('Erkunden', cx, cy + 50); ctx.textAlign = 'left';
    }

    if (g.phase === 'fly') {
      // Steigmesser: Pfeil nach oben/unten, keine Zahlen
      const vy = g.st.balloon.vy, x = W - 58, y = Hh * 0.42, len = 90;
      slip(ctx, x - 28, y - len - 26, 56, len * 2 + 60, 0.01);
      ctx.fillStyle = '#2a1f17'; ctx.font = 'italic 12px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('steigen', x, y - len - 12); ctx.fillText('sinken', x, y + len + 22);
      ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.stroke();
      const a = Math.max(-1, Math.min(1, vy / 3)) * len;
      ctx.fillStyle = a > 0 ? '#1b998b' : '#d7263d';
      ctx.fillRect(x - 7, Math.min(y, y - a), 14, Math.abs(a));
      if (Math.abs(a) > 6) { ctx.beginPath(); ctx.moveTo(x - 13, y - a); ctx.lineTo(x + 13, y - a); ctx.lineTo(x, y - a - Math.sign(a) * 14); ctx.fill(); }
      // Hitze: ein Streifen, der sich mit Glut füllt
      const d = g.st.derived, heat = Math.max(0, Math.min(1, (g.st.balloon.innerTemp - d.outsideTemp - 30) / 45));
      slip(ctx, x - 28, y + len + 46, 56, 60, -0.01);
      ctx.fillStyle = '#ffe0b0'; ctx.fillRect(x - 18, y + len + 56, 36, 30);
      ctx.fillStyle = P.mix('#f6c445', '#d7263d', heat); ctx.fillRect(x - 18, y + len + 86 - 30 * heat, 36, 30 * heat);
      ctx.fillStyle = '#2a1f17'; ctx.fillText('Hitze', x, y + len + 96);
      ctx.textAlign = 'left';
      // Pfeil zum nächsten Ziel, wenn es außerhalb des Bildes liegt
      const next = obs.find((o) => !o.done && !o.failed);
      if (next) {
        const [sxp] = V.toScreen(next.x, 0, W, Hh);
        if (sxp < 0 || sxp > W) {
          const right = sxp > W, ax = right ? W - 210 : 160, ay = Hh * 0.5;
          slip(ctx, ax - 6, ay - 22, 96, 44, right ? 0.03 : -0.03);
          icon(ctx, next.k, ax + (right ? 22 : 62), ay, 9);
          ctx.fillStyle = '#2a1f17'; ctx.beginPath();
          if (right) { ctx.moveTo(ax + 60, ay - 12); ctx.lineTo(ax + 84, ay); ctx.lineTo(ax + 60, ay + 12); }
          else { ctx.moveTo(ax + 28, ay - 12); ctx.lineTo(ax + 4, ay); ctx.lineTo(ax + 28, ay + 12); }
          ctx.fill();
        }
      }
    }
    ctx.restore();
  };
  HB.abq.hud = H;
})(globalThis.HB = globalThis.HB || {});
