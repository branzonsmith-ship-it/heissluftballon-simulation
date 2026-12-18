// Prototyp A – Spiel-Logik ohne DOM: Ausrüstung, Flug, Kollision, Landung, Prognose.
// Nutzt die gemeinsame Physik aus src/physics/ (HB.physics.balloon.step) unverändert.
(function (A) {
  'use strict';
  const HB = globalThis.HB;
  const C = HB.physics.constants;

  const TIME_SCALE = 4;          // Simulationssekunden pro echter Sekunde
  const SIM_DT = 1 / 60;
  const SAND_KG = 20;
  const BOTTLE_GAS = 3, BOTTLE_TARE = 8; // kg Propan und kg Stahl je Gasflasche (Spielmaß, bewusst klein)
  const PROPANE_J_PER_KG = 46e6; // Heizwert Propan
  const OVERHEAT_LIMIT = 6;      // s (Sim) am Temperaturlimit, dann reißt die Hülle

  const ENVELOPES = {
    S: { label: 'Klein', volume: 2000, mass: 250, note: 'wendig, trägt wenig' },
    M: { label: 'Mittel', volume: 2800, mass: 330, note: 'der Klassiker' },
    L: { label: 'Groß', volume: 4000, mass: 440, note: 'trägt viel, träge, breites Ziel' },
  };
  const BURNERS = {
    single: { label: 'Einfach', power: 1.8e6, mass: 20, note: 'sparsam, langsam' },
    double: { label: 'Doppel', power: 3.0e6, mass: 35, note: 'ausgewogen' },
    jet: { label: 'Rakete', power: 5.5e6, mass: 60, note: 'heizt brutal, säuft Gas' },
  };
  const INSTRUMENTS = {
    waage: { label: 'Waage', mass: 6, note: 'Tragkraft gegen Gewicht' },
    wind: { label: 'Windprofil', mass: 6, note: 'Wind und Hindernisse nach Höhe' },
    prognose: { label: 'Prognose', mass: 18, note: 'zeigt die Bahn der nächsten 30 s' },
  };

  function defaultLoadout() {
    return { envelope: 'M', burner: 'double', bottles: 2, sand: 2, guests: 1, instruments: { waage: true, wind: true, prognose: false } };
  }

  /** Masse ohne Menschen (für params.emptyMass), aufgeschlüsselt für die Waage */
  function massParts(lo, fuel, sand) {
    const env = ENVELOPES[lo.envelope], brn = BURNERS[lo.burner];
    let instr = 0;
    for (const k in INSTRUMENTS) if (lo.instruments[k]) instr += INSTRUMENTS[k].mass;
    return {
      envelope: env.mass, burner: brn.mass, fuel: fuel + lo.bottles * BOTTLE_TARE, sand: sand * SAND_KG, instruments: instr,
      people: (1 + lo.guests) * C.PERSON_MASS,
    };
  }
  function totalMass(lo, fuel, sand) {
    const p = massParts(lo, fuel == null ? lo.bottles * BOTTLE_GAS : fuel, sand == null ? lo.sand : sand);
    return p.envelope + p.burner + p.fuel + p.sand + p.instruments + p.people;
  }

  // ---------- Gelände und Hindernisse ----------
  function groundAt(level, x) {
    const t = level.terrain;
    if (x <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) {
      if (x <= t[i][0]) {
        const [x0, h0] = t[i - 1], [x1, h1] = t[i];
        return h0 + ((h1 - h0) * (x - x0)) / (x1 - x0);
      }
    }
    return t[t.length - 1][1];
  }
  function supportAt(level, x) {
    let g = Math.max(groundAt(level, x - 0.8), groundAt(level, x + 0.8));
    for (const w of level.water || []) if (x >= w.from && x <= w.to) g = Math.max(g, w.level);
    return g;
  }
  function onWater(level, x) { return (level.water || []).some((w) => x >= w.from && x <= w.to); }

  function shapes(level) {
    if (level._shapes) return level._shapes;
    const rects = [], segs = [];
    const base = (o) => (o.onTerrain ? groundAt(level, o.x) : 0);
    for (const o of level.obstacles) {
      if (o.type === 'tree') { const b = base(o); rects.push({ x0: o.x - o.h * 0.28, x1: o.x + o.h * 0.28, y0: b + o.h * 0.25, y1: b + o.h, name: 'einen Baum' }); rects.push({ x0: o.x - 0.5, x1: o.x + 0.5, y0: b, y1: b + o.h * 0.3, name: 'einen Baum' }); }
      if (o.type === 'house') { const b = base(o); rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: b, y1: b + o.h, name: 'ein Haus' }); rects.push({ x0: o.x - o.w / 4, x1: o.x + o.w / 4, y0: b + o.h, y1: b + o.h + o.w * 0.3, name: 'ein Dach' }); }
      if (o.type === 'chimney' || o.type === 'tower') { const b = base(o); rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: b, y1: b + o.h, name: o.name || 'einen Schornstein' }); }
      if (o.type === 'church') {
        const b = base(o);
        rects.push({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: b, y1: b + o.h, name: 'die Kirche' });
        rects.push({ x0: o.x - 2.2, x1: o.x + 2.2, y0: b + o.h, y1: b + o.spire - 8, name: 'den Kirchturm' });
        rects.push({ x0: o.x - 0.8, x1: o.x + 0.8, y0: b + o.spire - 8, y1: b + o.spire, name: 'den Kirchturm' });
      }
      if (o.type === 'powerline') {
        const n = 10, y = (t) => o.h - o.sag * 4 * t * (1 - t);
        for (let i = 0; i < n; i++) {
          const t0 = i / n, t1 = (i + 1) / n;
          segs.push({ ax: o.x1 + (o.x2 - o.x1) * t0, ay: y(t0), bx: o.x1 + (o.x2 - o.x1) * t1, by: y(t1), name: 'die Stromleitung' });
        }
        for (const px of [o.x1, o.x2]) rects.push({ x0: px - 0.7, x1: px + 0.7, y0: 0, y1: o.h + 2, name: 'einen Strommast' });
      }
      if (o.type === 'bridge') rects.push({ x0: o.x1, x1: o.x2, y0: o.deck, y1: o.deck + o.thick, name: 'die Brücke' });
    }
    level._shapes = { rects, segs };
    return level._shapes;
  }

  // Ballon-Umriss relativ zum Korbboden, skaliert mit der Hüllengröße
  function hull(scale) {
    return [
      { dy: 16.5 * scale + 0.8, r: 8.6 * scale, part: 'envelope' },
      { dy: 8.5 * scale + 0.8, r: 4.6 * scale, part: 'envelope' },
      { dy: 0.6, r: 0.8, part: 'basket' },
    ];
  }
  const envScale = (lo) => Math.cbrt(ENVELOPES[lo.envelope].volume / 2800);

  function circleRectDist(cx, cy, R) {
    const nx = Math.max(R.x0, Math.min(cx, R.x1)), ny = Math.max(R.y0, Math.min(cy, R.y1));
    return Math.hypot(cx - nx, cy - ny);
  }
  function circleSegDist(cx, cy, S) {
    const dx = S.bx - S.ax, dy = S.by - S.ay;
    const t = Math.max(0, Math.min(1, ((cx - S.ax) * dx + (cy - S.ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(cx - S.ax - t * dx, cy - S.ay - t * dy);
  }

  /** Kleinster Abstand Ballon–Hindernis. Negativ = Treffer. {d, name, part, cx, cy} */
  function probe(level, scale, x, alt) {
    const { rects, segs } = shapes(level);
    let best = { d: Infinity, name: '', part: '' };
    for (const c of hull(scale)) {
      const cy = alt + c.dy;
      for (const R of rects) {
        if (R.x1 < x - 30 || R.x0 > x + 30) continue;
        const d = circleRectDist(x, cy, R) - c.r;
        if (d < best.d) best = { d, name: R.name, part: c.part, cx: x, cy };
      }
      for (const S of segs) {
        if (Math.max(S.ax, S.bx) < x - 30 || Math.min(S.ax, S.bx) > x + 30) continue;
        const d = circleSegDist(x, cy, S) - c.r;
        if (d < best.d) best = { d, name: S.name, part: c.part, cx: x, cy };
      }
    }
    // Hülle am Hang
    for (const c of hull(scale).slice(0, 2)) {
      for (const dx of [-c.r, -c.r / 2, 0, c.r / 2, c.r]) {
        const d = alt + c.dy - c.r * 0.85 - groundAt(level, x + dx);
        if (d < best.d) best = { d, name: 'den Hang', part: 'envelope', cx: x + dx, cy: alt + c.dy };
      }
    }
    return best;
  }

  // ---------- Ein Lauf ----------
  function createRun(level, lo) {
    const parts = massParts(lo, lo.bottles * BOTTLE_GAS, lo.sand);
    const state = HB.state.createState({
      params: {
        groundTemp: level.groundTemp, windSpeed: 0, windLayers: level.wind,
        volume: ENVELOPES[lo.envelope].volume,
        emptyMass: parts.envelope + parts.burner + parts.fuel + parts.sand + parts.instruments,
        passengers: 1 + lo.guests,
      },
      balloon: { x: level.start || 0, altitude: 0 },
    });
    state.balloon.altitude = supportAt(level, state.balloon.x);
    state.balloon.onGround = true;
    // Vorgeheizt starten (wie beim echten Start): knapp unter der Schwebetemperatur
    HB.physics.balloon.computeDerived(state, state.balloon.altitude);
    const eq = state.derived.equilibriumTemp;
    state.balloon.innerTemp = Math.min(C.MAX_INNER_TEMP - 8, isFinite(eq) ? eq - 4 : C.MAX_INNER_TEMP - 8);
    const run = {
      level, lo, state, scale: envScale(lo),
      fuel: lo.bottles * BOTTLE_GAS, fuelMax: lo.bottles * BOTTLE_GAS, sand: lo.sand, time: 0,
      phase: 'fly',             // fly | crash | landed | fail
      result: null,             // {kind, reason, key, speed, x, alt, part, vx, vy}
      overheat: 0, nearMisses: 0, grazing: false, grazeName: '',
      droppedBags: [],          // {x, y, vy} – fallende Sandsäcke (nur Optik)
      burning: false, clearance: Infinity, leftGround: false,
    };
    HB.physics.balloon.computeDerived(state, state.balloon.altitude);
    return run;
  }

  function refreshMass(run) {
    const p = massParts(run.lo, run.fuel, run.sand);
    run.state.params.emptyMass = p.envelope + p.burner + p.fuel + p.sand + p.instruments;
  }

  function dropSand(run) {
    if (run.sand <= 0 || run.phase !== 'fly') return false;
    run.sand--;
    const b = run.state.balloon;
    run.droppedBags.push({ x: b.x + (run.sand % 2 ? 0.9 : -0.9), y: b.altitude + 0.4, vx: b.vx, vy: b.vy });
    refreshMass(run);
    return true;
  }

  /** Ein physikalischer Teilschritt mit Brennerleistung und Gasverbrauch. Ohne Spielregeln. */
  function physStep(run, state, burner, vent, fuelRef) {
    const brn = BURNERS[run.lo.burner];
    const on = burner && fuelRef.fuel > 0;
    state.controls.burner = on; state.controls.vent = vent;
    if (on) fuelRef.fuel = Math.max(0, fuelRef.fuel - (brn.power / PROPANE_J_PER_KG) * SIM_DT);
    const saved = C.BURNER_POWER;
    C.BURNER_POWER = brn.power;
    state.events.length = 0;
    HB.physics.balloon.step(state, SIM_DT, supportAt(run.level, state.balloon.x));
    C.BURNER_POWER = saved;
    return on;
  }

  /** Echte Zeit dt (s) voranschreiten. input: {burner, vent}. Gibt Ereignisse zurück. */
  function update(run, dt, input) {
    const out = [];
    if (run.phase !== 'fly') return out;
    const st = run.state, b = st.balloon, L = run.level;
    const steps = Math.max(1, Math.round((dt * TIME_SCALE) / SIM_DT));
    for (let i = 0; i < steps && run.phase === 'fly'; i++) {
      const ref = { fuel: run.fuel };
      run.burning = physStep(run, st, input.burner, input.vent, ref);
      if (ref.fuel !== run.fuel) { run.fuel = ref.fuel; refreshMass(run); }
      run.time += SIM_DT / TIME_SCALE;
      if (!b.onGround) run.leftGround = true;

      // Überhitzung: Hülle hält das Limit nicht lange aus
      if (b.innerTemp >= C.MAX_INNER_TEMP - 0.3) run.overheat += SIM_DT; else run.overheat = Math.max(0, run.overheat - SIM_DT * 0.5);
      if (run.overheat > OVERHEAT_LIMIT) { end(run, 'crash', 'overheat', 'Hülle überhitzt – der Stoff reißt.', { part: 'envelope' }); break; }

      const pr = probe(L, run.scale, b.x, b.altitude);
      run.clearance = pr.d;
      if (pr.d < 0) { end(run, 'crash', pr.name, `Erwischt: ${pr.name}.`, { part: pr.part, cx: pr.cx, cy: pr.cy }); break; }
      if (pr.d < 1.8 && !b.onGround) { run.grazing = true; run.grazeName = pr.name; }
      else if (run.grazing) { run.grazing = false; run.nearMisses++; out.push({ type: 'nearmiss', name: run.grazeName }); }

      for (const e of st.events) {
        if (e.type !== 'touchdown') continue;
        const inGoal = b.x >= L.goal.from && b.x <= L.goal.to;
        const v = e.speed;
        if (onWater(L, b.x)) end(run, 'crash', 'water', 'Im Wasser gelandet.', { speed: v });
        else if (v > 3.5) end(run, 'crash', 'hard', `Zu hart aufgesetzt (${fmt(v)} m/s).`, { speed: v });
        else if (inGoal) end(run, 'landed', v > 1.6 ? 'bumpy' : 'soft', v > 1.6 ? 'Gelandet – mit Rumpeln.' : 'Butterweich gelandet.', { speed: v });
        else out.push({ type: 'touchdown', speed: v });
      }
      if (b.x > L.end || b.x < -150) end(run, 'fail', 'drift', b.x > L.end ? 'Am Ziel vorbeigetrieben.' : 'Zurückgetrieben, nach Hause.', {});
    }
    // fallende Sandsäcke (nur Optik)
    for (const s of run.droppedBags) {
      if (s.done) continue;
      s.vy -= 9.81 * dt * 2; s.x += s.vx * dt * TIME_SCALE; s.y += s.vy * dt * 2;
      const g = supportAt(L, s.x);
      if (s.y <= g) { s.y = g; s.done = true; out.push({ type: 'bagland', x: s.x, y: g }); }
    }
    return out;
  }

  function end(run, phase, key, reason, extra) {
    const b = run.state.balloon;
    run.phase = phase;
    run.result = Object.assign({ kind: phase, key, reason, x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy, time: run.time }, extra);
    if (phase === 'landed') run.result.stars = stars(run);
  }

  function stars(run) {
    const r = run.result, L = run.level;
    return {
      landed: true,
      par: run.time <= L.par,
      full: run.lo.guests >= L.guestsForStar && r.key === 'soft',
    };
  }

  /** Bahn der nächsten `secs` Sim-Sekunden bei gleichbleibender Bedienung (Instrument „Prognose“). */
  function predict(run, input, secs) {
    const copy = JSON.parse(JSON.stringify(run.state));
    copy.params.windLayers = run.level.wind;
    const ref = { fuel: run.fuel };
    const pts = [];
    const n = Math.round(secs / SIM_DT);
    let hitAt = null;
    for (let i = 0; i < n; i++) {
      physStep(run, copy, input.burner, input.vent, ref);
      if (i % 15 === 0) {
        pts.push({ x: copy.balloon.x, y: copy.balloon.altitude, t: i * SIM_DT });
        const pr = probe(run.level, run.scale, copy.balloon.x, copy.balloon.altitude);
        if (pr.d < 0) { hitAt = { x: copy.balloon.x, y: copy.balloon.altitude, name: pr.name }; break; }
        if (copy.balloon.onGround && i > 30) break;
      }
    }
    return { pts, hitAt };
  }

  function equilibriumTemp(level, lo, alt) {
    // Temperatur, bei der der Ballon auf Höhe alt schwebt (für die Hangar-Kurve)
    const Atm = HB.physics.atmosphere;
    const p = Atm.pressure(level.groundTemp, alt), tOut = Atm.outsideTemp(level.groundTemp, alt);
    const rhoOut = Atm.density(p, tOut), V = ENVELOPES[lo.envelope].volume;
    const need = rhoOut - totalMass(lo) / V;
    return need > 0 ? p / (C.R_AIR * need) : Infinity;
  }
  /** Tragkraft (kg) der Hülle bei Innentemperatur T am Boden */
  function liftAt(level, lo, T) {
    const Atm = HB.physics.atmosphere;
    const p = Atm.pressure(level.groundTemp, 0);
    return (Atm.density(p, level.groundTemp) - Atm.density(p, T)) * ENVELOPES[lo.envelope].volume;
  }

  const fmt = (v, d = 1) => v.toFixed(d).replace('.', ',');

  A.sim = {
    TIME_SCALE, SIM_DT, SAND_KG, BOTTLE_GAS, BOTTLE_TARE, ENVELOPES, BURNERS, INSTRUMENTS, OVERHEAT_LIMIT,
    defaultLoadout, massParts, totalMass, groundAt, supportAt, onWater, shapes, hull, envScale, probe,
    createRun, update, dropSand, predict, equilibriumTemp, liftAt, fmt,
  };
})(globalThis.HBA = globalThis.HBA || {});
