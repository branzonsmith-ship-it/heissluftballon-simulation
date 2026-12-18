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
      if (o.type === 'chimney') rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: 0, y1: o.h, name: o.name || 'einen Schornstein' });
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
      if (o.type === 'tower') rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: 0, y1: o.h, name: o.name || 'ein Hochhaus' });
      if (o.type === 'crane') {
        rects.push({ x0: o.x - 1.2, x1: o.x + 1.2, y0: 0, y1: o.h + 4, name: 'einen Kran' });
        rects.push({ x0: o.x - o.back, x1: o.x + o.reach, y0: o.h, y1: o.h + 2.5, name: 'einen Kran' });
        const hx = o.x + o.reach * 0.75;
        segs.push({ ax: hx, ay: o.h, bx: hx, by: o.h - o.hook, name: 'einen Kran' });
      }
      if (o.type === 'viaduct') {
        rects.push({ x0: o.x1 - o.pierW / 2, x1: o.x2 + o.pierW / 2, y0: o.deck, y1: o.deck + o.thickness, name: 'die Brücke' });
        // piersBehind: Pfeiler stehen neben der Flugbahn (Tiefe), man kann unter dem Deck hindurch
        if (!o.piersBehind) for (const px of o.piers) rects.push({ x0: px - o.pierW / 2, x1: px + o.pierW / 2, y0: -6, y1: o.deck, name: 'einen Brückenpfeiler' });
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

  /** Kleinster Abstand zwischen Ballon-Umriss und einem Hindernis: {d (m), name, id} – für Knapp-vorbei und Spannung */
  function clearance(def, x, alt) {
    const { rects, segs } = shapes(def);
    let best = { d: Infinity, name: '', id: -1 };
    for (const c of HULL) {
      const cy = alt + c.dy;
      rects.forEach((R, i) => {
        if (R.x1 < x - 40 || R.x0 > x + 40) return;
        const nx = Math.max(R.x0, Math.min(x, R.x1)), ny = Math.max(R.y0, Math.min(cy, R.y1));
        const d = Math.hypot(x - nx, cy - ny) - c.r;
        if (d < best.d) best = { d, name: R.name, id: i };
      });
      segs.forEach((S, i) => {
        if (Math.max(S.ax, S.bx) < x - 40 || Math.min(S.ax, S.bx) > x + 40) return;
        const dx = S.bx - S.ax, dy = S.by - S.ay;
        const t = Math.max(0, Math.min(1, ((x - S.ax) * dx + (cy - S.ay) * dy) / (dx * dx + dy * dy)));
        const d = Math.hypot(x - S.ax - t * dx, cy - S.ay - t * dy) - c.r;
        if (d < best.d) best = { d, name: S.name, id: 1000 + Math.floor(i / 8) };
      });
    }
    return best;
  }

  const NEAR_MISS = 2.5;   // m: so knapp zählt als "knapp vorbei"
  const NEAR_BONUS = 3;    // s Zeitgutschrift je knappem Vorbeiflug

  // Ein Spruch zum Absturz, damit Scheitern Spaß macht (Happy-Wheels-Prinzip: Fehler sind komisch, nicht frustrierend)
  const QUIPS = {
    'einen Baum': ['Der Baum hat Vorfahrt.', 'Ein Nest weniger.', 'Eichhörnchen: 1, Ballon: 0.'],
    'ein Dach': ['Die Ziegel wurden gezählt.', 'Unangemeldeter Besuch.', 'Das Dach war zuerst da.'],
    'einen Schornstein': ['Der Schornsteinfeger lacht.', 'Ruß im Gesicht.', 'Kamin 1, Ballon 0.'],
    'die Kirche': ['Ein Stoßgebet zu spät.', 'Die Glocken läuten – für dich.'],
    'den Kirchturm': ['Der Kirchturm gewinnt.', 'Spitz war er. Sehr spitz.', 'Amen.'],
    'die Stromleitung': ['Bzzzt.', 'Die Leitung war schneller.', 'Das Dorf hat jetzt keinen Strom.'],
    'einen Strommast': ['Der Mast steht noch. Du nicht.'],
    'die Brücke': ['Die Brücke war zu tief. Oder du zu hoch.', 'Der Zug hatte Vorfahrt.'],
    'einen Brückenpfeiler': ['Pfeiler: unbeeindruckt.', 'Mitten rein.'],
    'den Hang': ['Der Berg ist nicht ausgewichen.', 'Bergfest – etwas zu wörtlich.'],
    'ein Hochhaus': ['Fensterputzer erschrocken.', 'Büro im dritten Stock: winkt.'],
    'einen Kran': ['Der Kranführer schüttelt den Kopf.', 'Haken dran.'],
    'den Fabrikschlot': ['Volle Ladung Rauch.', 'Der Schlot qualmt weiter. Du nicht.'],
    water: ['Platsch.', 'Die Enten sind beeindruckt.', 'Badetag.'],
    hard: ['Die Passagiere küssen den Boden. Unfreiwillig.', 'Rums.', 'Der Korb ist jetzt flacher.'],
    drift: ['Tschüss, Zielfeld.', 'Der Wind hatte andere Pläne.'],
  };
  function quip(key, n) {
    const list = QUIPS[key] || ['Autsch.'];
    return list[(n || 0) % list.length];
  }

  /** Medaille aus der Wertungszeit (s) und den Schwellen des Parcours [Gold, Silber, Bronze] */
  function medal(def, score) {
    const m = def.medals || [];
    if (score <= m[0]) return 'Gold';
    if (score <= m[1]) return 'Silber';
    if (score <= m[2]) return 'Bronze';
    return '';
  }

  function init(def) {
    return {
      def, crashed: false, crashReason: '', crashKey: '', crashedAt: 0, won: false, bestX: 0,
      clearance: Infinity, nearMisses: [], grazing: -1, finishTime: 0, score: 0, medal: '',
    };
  }

  /** Jeden Frame nach der Physik. Prüft Kollisionen, Landungen, Ziel. */
  function update(state, events) {
    const c = state.course, b = state.balloon, def = c.def;
    if (c.crashed || c.won) return;
    c.bestX = Math.max(c.bestX, b.x);
    const crash = (reason, key) => { c.crashed = true; c.crashReason = reason; c.crashKey = key; c.crashedAt = state.time; };
    const what = hit(def, b.x, b.altitude);
    if (what) { crash(`Erwischt: ${what}.`, what); return; }
    // Knapp vorbei: einmal je Hindernis, sobald der Abstand wieder wächst
    const cl = clearance(def, b.x, b.altitude);
    c.clearance = cl.d;
    if (cl.d < NEAR_MISS) c.grazing = cl.id;
    else if (c.grazing >= 0) {
      if (!c.nearMisses.some((m) => m.id === c.grazing)) c.nearMisses.push({ id: c.grazing, name: cl.name, time: state.time });
      c.grazing = -1;
    }
    const touch = events.find((e) => e.type === 'touchdown');
    if (touch) {
      const inGoal = b.x >= def.goal.from && b.x <= def.goal.to;
      const onWater = (def.water || []).some((w) => b.x >= w.from && b.x <= w.to);
      const v = touch.speed.toFixed(1).replace('.', ',');
      if (onWater) crash('Im Wasser gelandet.', 'water');
      else if (touch.speed > 3) crash(`Zu hart aufgesetzt (${v} m/s).`, 'hard');
      else if (inGoal && touch.speed <= def.goal.maxSpeed) {
        c.won = true; c.finishTime = state.time; c.landingSpeed = touch.speed;
        c.score = Math.max(0, state.time - NEAR_BONUS * c.nearMisses.length);
        c.medal = medal(def, c.score);
      } else if (inGoal) crash(`Im Zielfeld, aber zu hart (${v} m/s).`, 'hard');
    }
    if (b.x > def.goal.to + 60) crash('Am Zielfeld vorbeigetrieben.', 'drift');
  }

  HB.courses.play = { init, update, groundAt, supportAt, hit, ahead, shapes, clearance, quip, medal, HULL, HEIGHT, NEAR_MISS, NEAR_BONUS };
})(globalThis.HB = globalThis.HB || {});
