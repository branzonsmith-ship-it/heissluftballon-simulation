// Parcours-Logik: Bodenhöhe, Kollisionen, Ziel. Reine Funktionen von state + Parcours-Daten (kein DOM).
(function (HB) {
  'use strict';

  // Ballon-Umriss in Metern relativ zum Korbboden (Hülle ~2800 m³, ca. 26 m hoch)
  const HULL = [
    { dy: 16.5, r: 8.6 },  // Kuppel
    { dy: 8.0, r: 4.2 },   // Hüllen-Unterteil
    { dy: 0.8, r: 1.0 },   // Korb
  ];
  const HEIGHT = 26;

  function groundAt(def, x) {
    const t = def.terrain;
    if (x <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) {
      if (x <= t[i][0]) {
        const [x0, h0] = t[i - 1], [x1, h1] = t[i];
        return h0 + ((h1 - h0) * (x - x0)) / (x1 - x0);
      }
    }
    return t[t.length - 1][1];
  }

  // Bodenhöhe unter dem Korb; Wasser zählt als Boden in Wasserhöhe
  function supportAt(def, x) {
    let g = Math.max(groundAt(def, x - 0.8), groundAt(def, x + 0.8));
    for (const wtr of def.water || []) if (x >= wtr.from && x <= wtr.to) g = Math.max(g, wtr.level);
    return g;
  }

  // Kollisionsformen der Hindernisse: Rechtecke {x0,x1,y0,y1} und Strecken {ax,ay,bx,by}
  function shapes(def) {
    if (def._shapes) return def._shapes;
    const rects = [], segs = [], names = [];
    const base = (o) => (o.onTerrain ? groundAt(def, o.x) : 0);
    for (const o of def.obstacles) {
      if (o.type === 'tree') { const b = base(o); rects.push({ x0: o.x - o.h * 0.3, x1: o.x + o.h * 0.3, y0: b, y1: b + o.h, name: 'einen Baum' }); }
      if (o.type === 'house') rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: 0, y1: o.h + o.w * 0.35, name: 'ein Dach' });
      if (o.type === 'chimney') rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: 0, y1: o.h, name: 'einen Schornstein' });
      if (o.type === 'church') {
        rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: 0, y1: o.h, name: 'die Kirche' });
        rects.push({ x0: o.x - 2, x1: o.x + 2, y0: o.h, y1: o.spire, name: 'den Kirchturm' });
      }
      if (o.type === 'powerline') {
        const n = 8;
        for (let i = 0; i < n; i++) {
          const t0 = i / n, t1 = (i + 1) / n;
          const y = (t) => o.h - o.sag * 4 * t * (1 - t);
          segs.push({ ax: o.x1 + (o.x2 - o.x1) * t0, ay: y(t0), bx: o.x1 + (o.x2 - o.x1) * t1, by: y(t1), name: 'die Stromleitung' });
        }
        for (const px of [o.x1, o.x2]) rects.push({ x0: px - 0.6, x1: px + 0.6, y0: 0, y1: o.h + 2, name: 'einen Strommast' });
      }
      if (o.type === 'viaduct') {
        rects.push({ x0: o.x1 - o.pierW / 2, x1: o.x2 + o.pierW / 2, y0: o.deck, y1: o.deck + o.thickness, name: 'die Brücke' });
        for (const px of o.piers) rects.push({ x0: px - o.pierW / 2, x1: px + o.pierW / 2, y0: -6, y1: o.deck, name: 'einen Brückenpfeiler' });
      }
    }
    def._shapes = { rects, segs };
    return def._shapes;
  }

  function circleRect(cx, cy, r, R) {
    const nx = Math.max(R.x0, Math.min(cx, R.x1)), ny = Math.max(R.y0, Math.min(cy, R.y1));
    return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
  }
  function circleSeg(cx, cy, r, S) {
    const dx = S.bx - S.ax, dy = S.by - S.ay;
    const t = Math.max(0, Math.min(1, ((cx - S.ax) * dx + (cy - S.ay) * dy) / (dx * dx + dy * dy)));
    const px = S.ax + t * dx, py = S.ay + t * dy;
    return (cx - px) ** 2 + (cy - py) ** 2 < r * r;
  }

  /** Was trifft der Ballon gerade? Gibt einen Namen zurück oder null. */
  function hit(def, x, alt) {
    const { rects, segs } = shapes(def);
    for (const c of HULL) {
      const cy = alt + c.dy;
      for (const R of rects) if (circleRect(x, cy, c.r, R)) return R.name;
      for (const S of segs) if (circleSeg(x, cy, c.r, S)) return S.name;
    }
    // Hülle am Hang (der Korb darf aufsetzen, die Hülle nicht in den Berg)
    for (const c of HULL.slice(0, 2)) {
      for (const dx of [-c.r, -c.r / 2, 0, c.r / 2, c.r]) {
        if (groundAt(def, x + dx) > alt + c.dy - c.r * 0.8) return 'den Hang';
      }
    }
    return null;
  }

  /** Nächstes Hindernis voraus (für das Cockpit): {name, top, dist} */
  // Nur Hindernisse, die auf der aktuellen Höhe gefährlich werden können (Oberkante über dem Korb − 10 m)
  function ahead(def, x, dir, alt) {
    const { rects, segs } = shapes(def);
    let best = null;
    const all = rects.concat(segs.map((S) => ({ x0: Math.min(S.ax, S.bx), x1: Math.max(S.ax, S.bx), y0: Math.min(S.ay, S.by), y1: Math.max(S.ay, S.by), name: S.name })));
    for (const R of all) {
      if (alt != null && (R.y1 < alt - 10 || R.y0 > alt + HEIGHT + 10)) continue;
      const dist = dir >= 0 ? R.x0 - x : x - R.x1;
      if (dist > 0 && dist < 250 && (!best || dist < best.dist)) best = { name: R.name, top: R.y1, bottom: R.y0, dist };
    }
    return best;
  }

  function init(def) {
    return { def, crashed: false, crashReason: '', won: false, bestX: 0 };
  }

  /** Jeden Frame nach der Physik. Prüft Kollisionen, Landungen, Ziel. */
  function update(state, events) {
    const c = state.course, b = state.balloon, def = c.def;
    if (c.crashed || c.won) return;
    c.bestX = Math.max(c.bestX, b.x);
    const what = hit(def, b.x, b.altitude);
    if (what) { c.crashed = true; c.crashReason = `Hängengeblieben an ${what}.`; return; }
    const touch = events.find((e) => e.type === 'touchdown');
    if (touch) {
      const inGoal = b.x >= def.goal.from && b.x <= def.goal.to;
      const onWater = (def.water || []).some((w) => b.x >= w.from && b.x <= w.to);
      if (onWater) { c.crashed = true; c.crashReason = 'Im Fluss gelandet.'; }
      else if (touch.speed > 3) { c.crashed = true; c.crashReason = `Zu hart aufgesetzt (${touch.speed.toFixed(1).replace('.', ',')} m/s).`; }
      else if (inGoal && touch.speed <= def.goal.maxSpeed) c.won = true;
      else if (inGoal) { c.crashed = true; c.crashReason = `Im Zielfeld, aber zu hart (${touch.speed.toFixed(1).replace('.', ',')} m/s).`; }
    }
    if (b.x > def.goal.to + 60) { c.crashed = true; c.crashReason = 'Am Zielfeld vorbeigetrieben.'; }
  }

  HB.courses.play = { init, update, groundAt, supportAt, hit, ahead, shapes, HULL, HEIGHT };
})(globalThis.HB = globalThis.HB || {});
