// Prototyp C – Windschicht-Lieferrennen. Reine Spiellogik, kein DOM (läuft in Node, siehe test/).
// Nutzt die echte Ballonphysik aus src/physics/ (step) und Boden/Hüllform aus src/courses/play.js.
// Dieses Modul besitzt im Prototyp: run.*, state.params.emptyMass/passengers (Ladung) und darf nach
// Kollisionen balloon.vx/vy/x/altitude korrigieren (Abprallen) – das ist bewusst außerhalb des Hauptspiels.
(function (HB) {
  'use strict';
  const P = HB.physics, play = HB.courses.play;

  const FRAME = 1 / 60;          // echte Sekunden pro Frame
  const PARCEL_MASS = 35;        // kg
  const SERVICE_TIME = 0.7;      // s (echt) am Boden im Feld stehen, bis ein-/ausgestiegen ist
  const HARD_LANDING = 3.4;      // m/s: härter = Bruch
  const HOP_LANDING = 1.4;       // m/s: dazwischen hüpft der Korb wieder hoch
  const ENVELOPES = {
    S: { volume: 2200, emptyMass: 290, label: 'Klein', note: 'heizt schnell, trägt wenig' },
    M: { volume: 2800, emptyMass: 350, label: 'Mittel', note: 'ausgewogen' },
    L: { volume: 3600, emptyMass: 420, label: 'Groß', note: 'trägt viel, träge, breit' },
  };

  // ---------- Geometrie ----------
  function hullFor(volume) {
    const k = Math.cbrt(volume / 2800);
    return play.HULL.map((c, i) => (i === 2 ? { dy: 0.8, r: 0.75 } : { dy: c.dy * k, r: c.r * k }));
  }

  // Eigene Kollisionsformen: Rechtecke mit flat (Landen erlaubt) und Seile/Leitungen als Strecken
  function shapes(def) {
    if (def._raceShapes) return def._raceShapes;
    const base = play.shapes(def);
    const rects = base.rects.map((R) => Object.assign({}, R, { flat: /Hochhaus|Brücke|Dach-Terrasse/.test(R.name) }));
    for (const o of def.obstacles) if (o.type === 'terrace') rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: 0, y1: o.h, name: 'die Dach-Terrasse', flat: true });
    def._raceShapes = { rects, segs: base.segs };
    return def._raceShapes;
  }

  function nearestOnRect(cx, cy, R) {
    return [Math.max(R.x0, Math.min(cx, R.x1)), Math.max(R.y0, Math.min(cy, R.y1))];
  }
  function nearestOnSeg(cx, cy, S) {
    const dx = S.bx - S.ax, dy = S.by - S.ay;
    const t = Math.max(0, Math.min(1, ((cx - S.ax) * dx + (cy - S.ay) * dy) / (dx * dx + dy * dy)));
    return [S.ax + t * dx, S.ay + t * dy];
  }

  /** Höhe, auf der der Korb aufsetzen kann: Gelände, Wasser oder flaches Dach unter ihm. */
  function supportUnder(def, x, alt) {
    let g = play.supportAt(def, x);
    for (const R of shapes(def).rects) {
      if (R.flat && x > R.x0 + 0.3 && x < R.x1 - 0.3 && alt >= R.y1 - 0.4) g = Math.max(g, R.y1);
    }
    return g;
  }

  // ---------- Lauf ----------
  function createRun(def, opts) {
    opts = opts || {};
    const env = ENVELOPES[opts.envelope || 'M'];
    const crew = 1;
    const state = HB.state.createState({
      params: { groundTemp: def.groundTemp, windLayers: def.wind, volume: env.volume, emptyMass: env.emptyMass, passengers: crew },
      balloon: { x: def.start.x, altitude: play.supportAt(def, def.start.x) },
    });
    const run = {
      def, env, envelopeKey: opts.envelope || 'M', state, hull: hullFor(env.volume),
      frame: 0, started: false, phase: 'fly', // fly | crash | done
      stopIdx: 0, aboard: [], parcels: 0, serviceT: 0,
      falling: [], // Pakete in der Luft
      toasts: [], fx: [], // für die Darstellung: {kind, x, y, t}
      ghost: [], crash: null, crashReason: '', crashKey: '',
      bonks: 0, hops: 0, time: 0, result: null, splits: [],
      input: { burner: false, vent: false, drop: false },
    };
    if (def.startCargo) { run.parcels = def.startCargo.parcels || 0; for (const w of def.startCargo.people || []) run.aboard.push(w); }
    applyCargo(run);
    preheat(run);
    return run;
  }

  // Hülle so vorheizen, dass ein kurzer Brennerstoß reicht (kein langweiliges Warten am Start)
  function preheat(run) {
    const s = run.state;
    P.balloon.computeDerived(s, s.balloon.altitude);
    s.balloon.innerTemp = Math.min(P.constants.MAX_INNER_TEMP, s.derived.equilibriumTemp - 0.6);
  }

  function totalCargoMass(run) {
    return run.parcels * PARCEL_MASS;
  }
  function applyCargo(run) {
    run.state.params.emptyMass = run.env.emptyMass + totalCargoMass(run);
    run.state.params.passengers = 1 + run.aboard.length;
  }

  function currentStop(run) { return run.def.stops[run.stopIdx] || null; }
  function inZone(stop, x) { return x >= stop.x - stop.w / 2 && x <= stop.x + stop.w / 2; }

  function toast(run, text, kind) { run.toasts.push({ text, kind: kind || 'info', t: run.time }); }
  function fx(run, kind, x, y, extra) { run.fx.push(Object.assign({ kind, x, y, t: run.time }, extra || {})); }

  /** Ein Frame (1/60 s echt). input: {burner, vent, drop} */
  function tick(run, input) {
    const s = run.state, b = s.balloon, def = run.def;
    run.input = input;
    if (run.phase === 'crash') { HB.race.crash.step(run, FRAME); run.time += FRAME; return; }
    if (run.phase === 'done') return;
    if (!run.started && (input.burner || input.vent)) run.started = true;
    if (!run.started) { s.controls.burner = false; s.controls.vent = false; return; }

    run.frame++; run.time = run.frame * FRAME;
    s.controls.burner = !!input.burner;
    s.controls.vent = !!input.vent;

    const n = def.timeScale || 4;
    const dt = FRAME;
    for (let i = 0; i < n; i++) {
      const g0 = supportUnder(def, b.x, b.altitude);
      s.events.length = 0;
      P.balloon.step(s, dt, g0);
      for (const e of s.events) if (e.type === 'touchdown') onTouchdown(run, e, g0);
      if (run.phase !== 'fly') return;
      collide(run);
      if (run.phase !== 'fly') return;
      stepParcels(run, dt);
      if (run.phase !== 'fly') return;
    }
    if (input.drop && !run._dropHeld) dropParcel(run);
    run._dropHeld = !!input.drop;

    service(run);
    if (b.x < def.bounds[0] || b.x > def.bounds[1]) crashNow(run, 'Abgetrieben – aus der Karte geweht.', 'drift', { nx: 0, ny: 1 });
    if (run.frame % 2 === 0) run.ghost.push(Math.round(b.x * 10) / 10, Math.round(b.altitude * 10) / 10);
  }

  function onTouchdown(run, e, g0) {
    const def = run.def, b = run.state.balloon;
    const onWater = (def.water || []).some((w) => b.x >= w.from && b.x <= w.to);
    const v = e.speed;
    if (onWater) return crashNow(run, 'Im Wasser gelandet.', 'water', { nx: 0, ny: 1, speed: v + 4 });
    if (v > HARD_LANDING) return crashNow(run, `Zu hart aufgesetzt (${fmt(v)} m/s).`, 'hard', { nx: 0, ny: 1, speed: v });
    if (v > HOP_LANDING) {
      // Hopser: Korb federt zurück, Spieler muss neu ansetzen
      b.onGround = false; b.altitude = g0 + 0.06; b.vy = v * 0.55 + 0.4;
      b.vx = (Math.random() < 0.5 ? -1 : 1) * 0.6 + b.vx;
      run.hops++;
      fx(run, 'hop', b.x, g0, { v });
      toast(run, 'Hopser!', 'bonk');
    } else {
      fx(run, 'dust', b.x, g0, { v });
    }
  }

  function collide(run) {
    const def = run.def, s = run.state, b = s.balloon;
    const { rects, segs } = shapes(def);
    for (let ci = 0; ci < run.hull.length; ci++) {
      const c = run.hull[ci];
      const cx = b.x, cy = b.altitude + c.dy;
      const isBasket = ci === 2;
      for (const S of segs) {
        const [px, py] = nearestOnSeg(cx, cy, S);
        if ((cx - px) ** 2 + (cy - py) ** 2 < c.r * c.r) {
          return crashNow(run, `Verfangen: ${S.name}.`, S.name, { snag: { x: px, y: py }, nx: 0, ny: -1 });
        }
      }
      for (const R of rects) {
        if (R.x1 < cx - c.r || R.x0 > cx + c.r || R.y1 < cy - c.r || R.y0 > cy + c.r) continue;
        const [px, py] = nearestOnRect(cx, cy, R);
        let dx = cx - px, dy = cy - py;
        const d = Math.hypot(dx, dy);
        if (d >= c.r) continue;
        // Normale (bei Mittelpunkt im Rechteck: kürzester Weg hinaus)
        let nx, ny, depth;
        if (d > 1e-6) { nx = dx / d; ny = dy / d; depth = c.r - d; }
        else {
          const opts = [[cx - R.x0, -1, 0], [R.x1 - cx, 1, 0], [R.y1 - cy, 0, 1], [cy - R.y0, 0, -1]].sort((a, z) => a[0] - z[0]);
          nx = opts[0][1]; ny = opts[0][2]; depth = opts[0][0] + c.r;
        }
        const vn = b.vx * nx + b.vy * ny; // < 0 = auf das Hindernis zu
        const impact = Math.max(0, -vn);
        if (isBasket && (impact > 3.0 || (Math.abs(nx) > 0.8 && impact > 2.4))) {
          return crashNow(run, `Korb gegen ${R.name} (${fmt(impact)} m/s).`, R.name, { nx, ny, speed: impact });
        }
        if (!isBasket && impact > 5.5) {
          return crashNow(run, `Hülle zerrissen an ${R.name}.`, R.name, { nx, ny, speed: impact });
        }
        // Abprallen: übertrieben federnd (Stoff + Gummi-Physik)
        b.x += nx * (depth + 0.05);
        b.altitude += ny * (depth + 0.05);
        const e = isBasket ? 0.55 : 0.85;
        const kick = isBasket ? 0.6 : 1.4;
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
        b.vx += nx * kick; b.vy += ny * kick;
        if (b.altitude <= 0.05 + play.supportAt(def, b.x)) b.vy = Math.max(b.vy, 0.5);
        b.onGround = false;
        if (run.time - (run._lastBonk || -9) > 0.25) {
          run.bonks++; run._lastBonk = run.time;
          fx(run, 'bonk', px, py, { v: impact, basket: isBasket });
          toast(run, isBasket ? 'Rumms!' : pick(['Boing!', 'Bonk!', 'Plopp!', 'Dong!'], run.bonks), 'bonk');
        }
        return;
      }
    }
    // Hülle in den Hang
    for (const c of run.hull.slice(0, 2)) {
      for (const dx of [-c.r, 0, c.r]) {
        if (play.groundAt(def, b.x + dx) > b.altitude + c.dy - c.r * 0.8) return crashNow(run, 'Hülle in den Hang.', 'den Hang', { nx: -Math.sign(dx || 1), ny: 0.5 });
      }
    }
  }

  function dropParcel(run) {
    const b = run.state.balloon;
    if (!run.parcels) { toast(run, 'Kein Paket an Bord.', 'warn'); return; }
    run.parcels--; applyCargo(run);
    run.falling.push({ x: b.x, y: b.altitude - 0.3, vx: b.vx, vy: b.vy - 0.5, rot: 0, vr: (Math.random() - 0.5) * 6, landed: false });
    toast(run, 'Paket ab!', 'info');
  }

  function stepParcels(run, dt) {
    const def = run.def;
    for (const p of run.falling) {
      if (p.landed) continue;
      const wind = P.atmosphere.windAt(0, p.y, def.wind);
      p.vx += (wind - p.vx) * Math.min(1, dt * 0.8);
      p.vy -= 9.81 * dt; p.vy = Math.max(p.vy, -22);
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const g = supportUnder(def, p.x, p.y + 0.5);
      if (p.y <= g) {
        p.y = g;
        if (Math.abs(p.vy) > 4 && !p.bounced) { p.vy = -p.vy * 0.35; p.vx *= 0.6; p.bounced = true; fx(run, 'dust', p.x, g, { v: 2 }); continue; }
        p.landed = true; p.vx = p.vy = 0;
        const stop = currentStop(run);
        if (stop && stop.type === 'drop' && inZone(stop, p.x)) {
          p.good = true; advance(run, 'Zugestellt – Treffer!'); fx(run, 'confetti', p.x, g);
        } else {
          p.good = false;
          fx(run, 'splat', p.x, g);
          if (!run.parcels && stop && stop.type === 'drop') return crashNow(run, 'Paket daneben – und keins mehr an Bord.', 'missed', { nx: 0, ny: 1, soft: true });
          toast(run, 'Daneben!', 'warn');
        }
      }
    }
  }

  // Am Boden im Feld: Ein-/Aussteigen, Pakete laden, Ziel
  function service(run) {
    const b = run.state.balloon, stop = currentStop(run);
    if (!stop) return;
    if (b.onGround && inZone(stop, b.x)) run.serviceT += FRAME;
    else { run.serviceT = 0; return; }
    if (run.serviceT < SERVICE_TIME) return;
    run.serviceT = 0;
    if (stop.type === 'pickup') {
      if (stop.kind === 'parcel') { run.parcels += stop.count || 1; toast(run, `${stop.count || 1} Paket${(stop.count || 1) > 1 ? 'e' : ''} geladen (+${(stop.count || 1) * PARCEL_MASS} kg)`, 'good'); }
      else { for (let i = 0; i < (stop.count || 1); i++) run.aboard.push(stop.who || 'Fahrgast'); toast(run, `${stop.who || 'Fahrgast'} steigt ein (+80 kg)`, 'good'); }
      applyCargo(run); advance(run);
    } else if (stop.type === 'deliver') {
      run.aboard.splice(0, stop.count || 1); applyCargo(run);
      toast(run, 'Ausgestiegen (−80 kg)', 'good'); fx(run, 'confetti', b.x, b.altitude); advance(run);
    } else if (stop.type === 'drop') {
      if (run.parcels) { run.parcels--; applyCargo(run); toast(run, 'Von Hand zugestellt', 'good'); advance(run); }
    } else if (stop.type === 'finish') {
      advance(run, 'Ziel!');
    }
  }

  function advance(run, msg) {
    run.splits.push(run.time);
    run.stopIdx++;
    if (msg) toast(run, msg, 'good');
    if (run.stopIdx >= run.def.stops.length) {
      run.phase = 'done';
      run.result = { time: run.time, medal: medalFor(run.def, run.time), bonks: run.bonks, hops: run.hops };
      fx(run, 'confetti', run.state.balloon.x, run.state.balloon.altitude + 10);
    }
  }

  function medalFor(def, t) {
    const m = def.medals;
    if (t <= m[0]) return 'Gold';
    if (t <= m[1]) return 'Silber';
    if (t <= m[2]) return 'Bronze';
    return '';
  }

  function crashNow(run, reason, key, hit) {
    if (run.phase !== 'fly') return;
    run.phase = 'crash';
    run.crashReason = reason; run.crashKey = key;
    run.crash = HB.race.crash.create(run, hit || {});
  }

  function fmt(v) { return v.toFixed(1).replace('.', ','); }
  function pick(list, i) { return list[i % list.length]; }

  /** Für das Cockpit: wann wäre der Ballon schwebend, wie viel Ladung, nächster Halt */
  function info(run) {
    const s = run.state, d = s.derived, b = s.balloon;
    const stop = currentStop(run);
    return {
      stop, dist: stop ? stop.x - b.x : 0, cargoKg: totalCargoMass(run) + run.aboard.length * 80,
      eqTemp: d.equilibriumTemp, innerTemp: b.innerTemp, wind: d.wind,
    };
  }

  HB.race = HB.race || {};
  HB.race.sim = {
    createRun, tick, info, shapes, supportUnder, hullFor, currentStop, inZone, medalFor,
    ENVELOPES, PARCEL_MASS, FRAME, SERVICE_TIME, HARD_LANDING, HOP_LANDING,
  };
})(globalThis.HB = globalThis.HB || {});
