// Prototyp B "Diagramm-Cockpit" – Spielregeln ohne DOM (läuft auch in Node, siehe test.js).
// Nutzt die gemeinsame Physik (src/physics) und die Parcours-Helfer (src/courses/play.js) unverändert.
(function (HB) {
  'use strict';
  const C = HB.physics.constants, A = HB.physics.atmosphere, P = HB.courses.play;
  const BAG_KG = 40;          // kg je Sandsack
  const FIRE_AFTER = 3;       // s Simulationszeit am Temperatur-Limit, dann brennt die Hülle
  const HARD = 3.5;           // m/s: härter aufsetzen = Bruch
  const REF_V = 2800;         // m³, Hülle, für die P.HULL gilt

  const ENVELOPES = {
    klein: { volume: 2000, label: 'Klein', note: 'flink, trägt wenig' },
    mittel: { volume: 2800, label: 'Mittel', note: 'ausgewogen' },
    gross: { volume: 3600, label: 'Groß', note: 'träge, trägt viel' },
  };

  /** Neue Fahrt. setup = {envelope: 'klein'|'mittel'|'gross', passengers 1–4, bags 0–4} */
  function createRun(level, setup) {
    const env = ENVELOPES[setup.envelope] || ENVELOPES.mittel;
    const s = HB.state.createState({
      params: {
        groundTemp: level.groundTemp, volume: env.volume,
        emptyMass: 350 + setup.bags * BAG_KG, passengers: setup.passengers,
        windLayers: level.wind.map((l) => Object.assign({}, l)),
      },
      balloon: { x: level.start.x, altitude: P.supportAt(level, level.start.x) },
    });
    s.balloon.onGround = true;
    const run = {
      level, setup, state: s, scale: Math.cbrt(env.volume / REF_V),
      bags: setup.bags, vent: 0, ventAcc: 0, burner: false,
      hot: 0, rain: 0, thermal: 0, gustNow: 0,
      over: null,            // null | {type:'crash'|'win', reason, key, time, speed}
      nearMisses: 0, grazing: false, clearance: Infinity,
      dropped: [],           // abgeworfene Sandsäcke {x, alt, vx, vy, landed}
      log: [],               // Ereignisse für Ton/Effekte, die Oberfläche leert sie
    };
    HB.physics.balloon.computeDerived(s, ground(run));
    // vorgeheizt: knapp unter Schwebetemperatur, damit es sofort losgeht
    s.balloon.innerTemp = Math.min(C.MAX_INNER_TEMP - 10, Math.max(s.params.groundTemp, s.derived.equilibriumTemp - 3));
    HB.physics.balloon.computeDerived(s, ground(run));
    return run;
  }

  function ground(run) { return P.supportAt(run.level, run.state.balloon.x); }

  /** Schwebetemperatur auf Höhe h (K) – für die Ziel-Linie im Wärme-Diagramm */
  function equilibriumAt(run, h) {
    const s = run.state, T0 = s.params.groundTemp;
    const p = A.pressure(T0, h), rhoOut = A.density(p, A.outsideTemp(T0, h));
    const need = rhoOut - HB.physics.balloon.totalMass(s.params) / s.params.volume;
    return need > 0 ? p / (C.R_AIR * need) : Infinity;
  }

  // Windschichten wandern und böen (Level-Feld windDrift {amp, period}, gust {amp, period})
  function updateWind(run) {
    const L = run.level, t = run.state.time, layers = run.state.params.windLayers;
    const shift = L.windDrift ? L.windDrift.amp * Math.sin((2 * Math.PI * t) / L.windDrift.period) : 0;
    const g = L.gust ? L.gust.amp * Math.sin((2 * Math.PI * t) / L.gust.period) * Math.sin((2 * Math.PI * t) / (L.gust.period * 2.7)) : 0;
    run.gustNow = g;
    L.wind.forEach((base, i) => {
      const l = layers[i];
      l.from = base.from === 0 ? 0 : base.from + shift;
      l.to = base.to == null ? null : base.to + shift;
      l.speed = base.speed + g;
    });
  }

  // Wetter-Ereignisse nach Strecke: rain (kühlt die Hülle), thermal (hebt), sink (drückt)
  function weather(run, dt) {
    const b = run.state.balloon;
    run.rain = 0; run.thermal = 0;
    for (const e of run.level.events || []) {
      if (b.x < e.x0 || b.x > e.x1) continue;
      if (e.type === 'rain') run.rain = e.cool;
      if (e.type === 'thermal' && b.altitude < (e.top || 1e9)) run.thermal = e.lift;
      if (e.type === 'sink') run.thermal = -e.lift;
    }
    if (run.rain) {
      const d = run.state.derived;
      b.innerTemp = Math.max(d.outsideTemp, b.innerTemp - run.rain * (b.innerTemp - d.outsideTemp) * dt);
    }
    if (run.thermal && !b.onGround) b.vy += run.thermal * dt;
  }

  // Treffer mit an die Hüllengröße angepasstem Umriss
  function hit(run) {
    const { rects, segs } = P.shapes(run.level), b = run.state.balloon, k = run.scale;
    let best = { what: null, d: Infinity };
    for (const c of P.HULL) {
      const cy = b.altitude + c.dy * k, r = c.r * k, cx = b.x;
      for (const R of rects) {
        if (R.x1 < cx - 40 || R.x0 > cx + 40) continue;
        const nx = Math.max(R.x0, Math.min(cx, R.x1)), ny = Math.max(R.y0, Math.min(cy, R.y1));
        const d = Math.hypot(cx - nx, cy - ny) - r;
        if (d < best.d) best = { what: R.name, d, nx, ny };
      }
      for (const S of segs) {
        if (Math.max(S.ax, S.bx) < cx - 40 || Math.min(S.ax, S.bx) > cx + 40) continue;
        const dx = S.bx - S.ax, dy = S.by - S.ay;
        const t = Math.max(0, Math.min(1, ((cx - S.ax) * dx + (cy - S.ay) * dy) / (dx * dx + dy * dy)));
        const px = S.ax + t * dx, py = S.ay + t * dy;
        const d = Math.hypot(cx - px, cy - py) - r;
        if (d < best.d) best = { what: S.name, d, nx: px, ny: py };
      }
    }
    for (const c of P.HULL.slice(0, 2)) {
      for (const dx of [-c.r, 0, c.r]) {
        const gh = P.groundAt(run.level, b.x + dx * k);
        const d = b.altitude + (c.dy - c.r * 0.8) * k - gh;
        if (d < best.d) best = { what: 'den Hang', d, nx: b.x + dx * k, ny: gh };
      }
    }
    return best;
  }

  function end(run, type, reason, key, extra) {
    if (run.over) return;
    run.over = Object.assign({ type, reason, key, time: run.state.time }, extra || {});
    run.log.push({ type: type === 'win' ? 'win' : 'crash', key });
  }

  /** Ein fester Physik-Schritt dt (Simulationszeit). input = {burner, vent 0–1} */
  function step(run, input, dt) {
    if (run.over) { stepDropped(run, dt); return; }
    const s = run.state, b = s.balloon;
    run.burner = !!input.burner; run.vent = input.vent || 0;
    // Ventil stufenlos: Pulsbreite über die Schritte verteilt (Physik kennt nur auf/zu)
    run.ventAcc += run.vent;
    const ventOpen = run.ventAcc >= 1; if (ventOpen) run.ventAcc -= 1;
    s.controls.burner = run.burner; s.controls.vent = ventOpen;
    updateWind(run);
    HB.physics.balloon.step(s, dt, ground(run));
    weather(run, dt);
    stepDropped(run, dt);

    // Überhitzung: die Hülle fängt Feuer
    if (b.innerTemp >= C.MAX_INNER_TEMP - 0.05) { run.hot += dt; if (run.hot > FIRE_AFTER) return end(run, 'crash', 'Die Hülle hat Feuer gefangen.', 'fire'); }
    else run.hot = Math.max(0, run.hot - dt * 2);

    const h = hit(run);
    run.clearance = h.d;
    if (h.d < 0) return end(run, 'crash', `Erwischt: ${h.what}.`, h.what, { at: { x: h.nx, y: h.ny } });
    if (h.d < 2.5 && h.what !== 'den Hang') run.grazing = true;
    else if (run.grazing) { run.grazing = false; run.nearMisses++; run.log.push({ type: 'near' }); }

    for (const e of s.events) {
      if (e.type !== 'touchdown') continue;
      const L = run.level, inGoal = b.x >= L.goal.from && b.x <= L.goal.to;
      const wet = (L.water || []).some((w) => b.x >= w.from && b.x <= w.to);
      const v = e.speed.toFixed(1).replace('.', ',');
      if (wet) end(run, 'crash', 'Im Wasser gelandet.', 'water', { speed: e.speed });
      else if (e.speed > HARD) end(run, 'crash', `Zu hart aufgesetzt (${v} m/s).`, 'hard', { speed: e.speed });
      else if (inGoal && e.speed <= L.goal.maxSpeed) end(run, 'win', `Gelandet mit ${v} m/s.`, 'win', { speed: e.speed });
      else if (inGoal) { bounce(run, e.speed); run.log.push({ type: 'bump', speed: e.speed, msg: `Boing! Zu hart fürs Ziel (${v} m/s).` }); }
      else run.log.push({ type: 'bump', speed: e.speed, msg: 'Aufgesetzt – hier ist nicht das Ziel.' });
    }
    s.events.length = 0;
    if (b.x > run.level.goal.to + 80) end(run, 'crash', 'Am Ziel vorbeigetrieben.', 'drift');
    if (b.x < run.level.start.x - 120) end(run, 'crash', 'Zurückgeweht.', 'back');
  }

  // Zu hart, aber nicht kaputt: der Korb hüpft wieder hoch
  function bounce(run, speed) {
    const b = run.state.balloon;
    b.onGround = false; b.altitude += 0.1; b.vy = speed * 0.45;
  }

  /** Sandsack abwerfen: Ballon wird leichter, der Sack fällt */
  function dropBag(run) {
    if (run.bags <= 0 || run.over) return false;
    const s = run.state, b = s.balloon;
    run.bags--; s.params.emptyMass -= BAG_KG;
    run.dropped.push({ x: b.x + (Math.random() - 0.5) * 1.5, alt: b.altitude, vx: b.vx, vy: b.vy, landed: false, rot: 0 });
    run.log.push({ type: 'drop' });
    return true;
  }

  function stepDropped(run, dt) {
    for (const d of run.dropped) {
      if (d.landed) continue;
      d.vy -= C.G * dt; d.x += d.vx * dt; d.alt += d.vy * dt; d.rot += dt * 4;
      const g = P.groundAt(run.level, d.x);
      if (d.alt <= g) { d.alt = g; d.landed = true; run.log.push({ type: 'plop', x: d.x }); }
    }
  }

  /** Wertung: Zeit gegen Sollzeit, Passagiere zählen mit */
  function score(run) {
    const L = run.level, t = run.over.time;
    const stars = t <= L.par * 0.8 ? 3 : t <= L.par ? 2 : 1;
    const points = Math.round((1000 * L.par) / t * (1 + 0.25 * (run.setup.passengers - 1)) + 150 * run.nearMisses);
    return { stars, points, time: t };
  }

  HB.cockpit = { createRun, step, dropBag, equilibriumAt, score, ground, ENVELOPES, BAG_KG, HARD, FIRE_AFTER };
})(globalThis.HB = globalThis.HB || {});
