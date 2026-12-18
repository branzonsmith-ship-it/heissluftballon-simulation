// Cockpit für den Parcours: wissenschaftliche Diagramme als Instrumente, die man im Flug lesen muss.
// Jedes Instrument ist eine kleine Lehrtafel-Figur. Liest state, schreibt nie hinein.
(function (HB) {
  'use strict';
  const T = HB.render.theme;
  const E = HB.render.engraving;
  const ink = () => T.color('--ink', '#2b2118');
  const paperC = () => T.color('--paper', '#efe5cf');
  const warm = () => T.color('--warm', '#b4482c');
  const cold = () => T.color('--cold', '#2f4f73');
  const num = (v, d) => v.toFixed(d).replace('.', ',');
  let tilt = 0;

  function draw(ctx, x, y, w, h, state, dt) {
    ctx.save();
    ctx.fillStyle = paperC(); ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = ink(); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
    ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + w, y + 4); ctx.stroke();
    ctx.restore();

    // Platz rechts für Flamme/Ventil-Knöpfe lassen
    const usable = Math.max(600, w - 300);
    const slots = [heat, balance, vario, windColumn, profile];
    const widths = [150, 150, 130, 130, Math.max(160, usable - 560 - 24)];
    let cx = x + 14;
    slots.forEach((fn, i) => {
      const sw = widths[i];
      if (cx + sw > x + w - 10) return;
      fn(ctx, cx, y + 14, sw, h - 24, state, dt);
      cx += sw + 6;
    });
  }

  function box(ctx, x, y, w, h, title) {
    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 0.8; ctx.strokeRect(x, y, w, h);
    ctx.restore();
    E.label(ctx, title, x + w / 2, y + h - 10, { size: 12, italic: true });
  }

  // Zifferblatt mit Zeiger; marks = [{v, color, label}]
  function dial(ctx, cx, cy, r, v, min, max, ticks, marks) {
    const a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
    const ang = (val) => a0 + ((Math.max(min, Math.min(max, val)) - min) / (max - min)) * (a1 - a0);
    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
    ctx.lineWidth = 0.8;
    for (const t of ticks) {
      const a = ang(t);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); ctx.stroke();
      E.label(ctx, String(t), cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14), { size: 10 });
    }
    for (const m of marks || []) {
      const a = ang(m.v);
      ctx.strokeStyle = m.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r + 1), cy + Math.sin(a) * (r + 1)); ctx.lineTo(cx + Math.cos(a) * (r + 9), cy + Math.sin(a) * (r + 9)); ctx.stroke();
    }
    const a = ang(v);
    ctx.strokeStyle = ink(); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * 6, cy - Math.sin(a) * 6); ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4)); ctx.stroke();
    ctx.fillStyle = ink(); ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // I. Wärme: Innentemperatur, rote Marke = Schwebetemperatur, blaue = außen
  function heat(ctx, x, y, w, h, state) {
    const tin = state.balloon.innerTemp - 273.15, d = state.derived;
    const eq = d.equilibriumTemp - 273.15, out = d.outsideTemp - 273.15;
    box(ctx, x, y, w, h, 'I. Wärme innen');
    dial(ctx, x + w / 2, y + h * 0.47, 48, tin, 0, 120, [0, 40, 80, 120], [
      { v: out, color: cold() },
      ...(Number.isFinite(eq) ? [{ v: eq, color: warm() }] : []),
    ]);
    const diff = tin - eq;
    E.label(ctx, `${Math.round(tin)}°`, x + w / 2, y + h * 0.47 + 24, { size: 16 });
    E.label(ctx, diff > 1 ? 'über Schwebe-Marke' : diff < -1 ? 'unter Schwebe-Marke' : 'auf der Marke',
      x + w / 2, y + h - 26, { size: 11, italic: true, color: diff > 1 ? warm() : diff < -1 ? cold() : ink() });
  }

  // II. Waage: Tragkraft gegen Gewicht, Ausschlag = Überschuss in kg
  function balance(ctx, x, y, w, h, state, dt) {
    const net = state.derived.netKg;
    box(ctx, x, y, w, h, 'II. Auftrieb – Gewicht');
    const target = Math.max(-0.35, Math.min(0.35, net / 150));
    tilt += (target - tilt) * Math.min(1, dt * 4);
    const cx = x + w / 2, cy = y + 48, half = w * 0.34;
    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + 52); ctx.moveTo(cx - 16, cy + 52); ctx.lineTo(cx + 16, cy + 52); ctx.stroke();
    const lx = cx - half * Math.cos(tilt), ly = cy + half * Math.sin(tilt), rx = cx + half * Math.cos(tilt), ry = cy - half * Math.sin(tilt);
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(rx, ry); ctx.stroke();
    ctx.restore();
    // links hängt das Gewicht (B), rechts zieht der Auftrieb (A) nach oben
    E.arrow(ctx, lx, ly, 0, 26, 'B');
    E.arrow(ctx, rx, ry, 0, -26, 'A');
    E.label(ctx, `${net >= 0 ? '+' : '−'}${Math.round(Math.abs(net))} kg`, cx, cy + 66, { size: 16, color: net >= 0 ? warm() : cold() });
    E.label(ctx, net >= 0 ? 'leichter als Luft' : 'schwerer als Luft', cx, y + h - 26, { size: 11, italic: true });
  }

  // III. Steigen/Sinken
  function vario(ctx, x, y, w, h, state) {
    const vy = state.balloon.vy;
    box(ctx, x, y, w, h, 'III. Steigen');
    dial(ctx, x + w / 2, y + h * 0.47, 44, vy, -5, 5, [-4, -2, 0, 2, 4], [{ v: -1.5, color: warm() }]);
    E.label(ctx, `${vy >= 0 ? '▲' : '▼'} ${num(Math.abs(vy), 1)} m/s`, x + w / 2, y + h * 0.47 + 24, { size: 14 });
    E.label(ctx, `${Math.round(state.balloon.altitude)} m hoch`, x + w / 2, y + h - 26, { size: 11, italic: true });
  }

  // IV. Winde: Windschichten über der Höhe, Ballon als Marke
  function windColumn(ctx, x, y, w, h, state) {
    box(ctx, x, y, w, h, 'IV. Winde');
    const layers = state.params.windLayers || [];
    const top = y + 8, bottom = y + h - 24, maxAlt = 260;
    const Y = (alt) => bottom - (Math.min(alt, maxAlt) / maxAlt) * (bottom - top);
    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x + 22, top); ctx.lineTo(x + 22, bottom); ctx.stroke();
    for (const L of layers) {
      const yA = Y(L.from), yB = Y(L.to == null ? maxAlt : L.to);
      ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(x + 18, yA); ctx.lineTo(x + w - 6, yA); ctx.stroke(); ctx.setLineDash([]);
      const mid = (yA + yB) / 2, len = Math.max(6, Math.abs(L.speed) * 9);
      const cx = x + w / 2 + 10;
      E.arrow(ctx, cx - (L.speed > 0 ? len / 2 : -len / 2), mid, L.speed > 0 ? len : -len, 0, null, L.speed > 0 ? ink() : warm());
      E.label(ctx, `${num(Math.abs(L.speed), 1)}`, cx, mid - 9, { size: 10, italic: true });
    }
    for (const alt of [0, 100, 200]) E.label(ctx, `${alt}`, x + 11, Y(alt), { size: 9 });
    // Ballon-Marke
    const by = Y(state.balloon.altitude);
    ctx.fillStyle = warm(); ctx.beginPath(); ctx.arc(x + 22, by, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // V. Strecke: Profil des Parcours mit Hindernissen, Ballon und Ziel
  function profile(ctx, x, y, w, h, state) {
    box(ctx, x, y, w, h, 'V. Strecke');
    const def = state.course.def, play = HB.courses.play;
    const x0 = -50, x1 = def.length, maxAlt = 120;
    const X = (m) => x + 8 + ((m - x0) / (x1 - x0)) * (w - 16);
    const Y = (alt) => y + h - 30 - (Math.max(-6, alt) / maxAlt) * (h - 50);
    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 1;
    ctx.beginPath();
    for (let m = x0; m <= x1; m += 5) ctx.lineTo(X(m), Y(play.groundAt(def, m)));
    ctx.stroke();
    ctx.fillStyle = ink();
    for (const R of play.shapes(def).rects) ctx.fillRect(X(R.x0), Y(R.y1), Math.max(1, X(R.x1) - X(R.x0)), Y(R.y0) - Y(R.y1));
    ctx.strokeStyle = warm(); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(def.goal.from), Y(0) + 2); ctx.lineTo(X(def.goal.to), Y(0) + 2); ctx.stroke();
    ctx.fillStyle = warm();
    ctx.beginPath(); ctx.arc(X(state.balloon.x), Y(state.balloon.altitude + 13), 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  HB.render.cockpit = { draw };
})(globalThis.HB = globalThis.HB || {});
