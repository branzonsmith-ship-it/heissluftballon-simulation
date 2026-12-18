// Spiellogik ohne DOM (läuft in Node: test/sim.test.js). Physik kommt unverändert aus src/physics.
// Phasen: 'scout' (Wind erkunden) → 'fly' → 'done'.
(function (HB) {
  'use strict';
  const PH = HB.physics, T = HB.abq.tune;
  const DT = T.clock.step;             // Physik-Schritt in Spielzeit
  const D = T.world, E = T.feedback;
  const ENVELOPE_TOP = D.envelope;
  const BAND = T.wind.band, BANDS = T.wind.bands;

  // Wind kommt aus dem Wind-Modul (game/wind.js, später das echte aus der Handoff-Datei)
  function windAt(g, x, h) { return g.wind.wind(x, h, g.simT).u; }

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  const COLORS = [
    ['#e94f37', '#f6c445'], ['#2e86ab', '#f4f1de'], ['#6a4c93', '#ffca3a'], ['#1b998b', '#f46036'],
    ['#ff595e', '#1982c4'], ['#8ac926', '#2b2d42'], ['#f7b801', '#7678ed'], ['#d62246', '#fdfffc'],
  ];

  function makeTraffic(L, r) {
    const list = [];
    for (let i = 0; i < D.balloons; i++) {
      const front = false; // nichts verdeckt den eigenen Ballon
      const high = r() < 0.5;
      const alt = high ? 175 + r() * 120 : 25 + r() * 75;
      list.push({
        x: L.world.x0 + r() * (L.world.x1 - L.world.x0), alt, targetAlt: alt, vy: 0,
        z: front ? 1.25 : 0.35 + r() * 0.25, colors: COLORS[(i * 3) % COLORS.length],
        pattern: i % 4, timer: 30 + r() * 90, burn: 0,
      });
    }
    return list;
  }

  function create(L, seed) {
    const st = HB.state.createState({
      params: { groundTemp: L.groundTemp, windLayers: [{ from: -1e9, to: null, speed: 0 }], volume: L.volume,
        emptyMass: L.emptyMass + L.sandbags * L.sandbagKg, passengers: L.passengers },
    });
    PH.balloon.computeDerived(st, 0);
    st.balloon.innerTemp = st.derived.equilibriumTemp - T.start.preheatGap; // aufgerüstet, kurz vor dem Abheben
    PH.balloon.computeDerived(st, 0);
    const r = rng(seed || 7);
    return {
      L, st, r, wind: HB.abq.createWindField(L.windProfile), phase: 'scout', phaseT: 0, simT: 0,
      ctl: { burner: false, vent: false },
      sandbags: L.sandbags, marker: null, key: false, tookOff: false, groundT: 0,
      pibals: [], known: {}, track: [], drops: [], smoke: [], fx: [], events: [], // known: Windleiter (Band à 25 m → Wind), vom Pilotballon erkundet
      traffic: makeTraffic(L, r),
      birds: { x: D.birdX, alt: D.birdAlt, vx: D.birdSpeed, n: D.flock, scatter: 0, near: false },
      plane: { x: L.world.x1 + 600, alt: L.plane.alt, dir: -1, wait: D.aircraftWait },
      result: null, tension: 0, trackT: 0, smokeT: 0,
    };
  }

  // ---------- Aktionen ----------
  function releasePibal(g) {
    if (g.phase !== 'scout' || g.pibals.length >= T.start.probes) return false;
    g.pibals.push({ x: 0, alt: D.pilotBase, trail: [{ x: 0, alt: D.pilotBase }], t: 0 });
    g.events.push({ type: 'pibal' });
    return true;
  }
  function launch(g) {
    if (g.phase !== 'scout') return;
    if (!g.pibals.length) releasePibal(g);
    g.phase = 'fly'; g.phaseT = 0;
    g.events.push({ type: 'launch' });
  }
  function dropSandbag(g) {
    const b = g.st.balloon;
    if (g.phase !== 'fly' || g.sandbags <= 0) return false;
    g.sandbags--;
    g.st.params.emptyMass -= g.L.sandbagKg;
    // Die Kraft springt, Ort und Geschwindigkeit bleiben stetig.
    PH.balloon.computeDerived(g.st, 0);
    g.drops.push({ x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy, spin: 0, time: g.simT });
    g.events.push({ type: 'sandbag' });
    return true;
  }
  function dropMarker(g) {
    const b = g.st.balloon;
    if (g.phase !== 'fly' || g.marker || b.onGround) return false;
    g.marker = { x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy, landed: false, dist: null };
    g.events.push({ type: 'marker' });
    return true;
  }

  // ---------- Welt (läuft in allen Phasen) ----------
  function stepWorld(g, dt) {
    for (const p of g.pibals) {
      if (p.alt > D.pilotTop) continue;
      p.t += dt; p.alt += T.start.probeSpeed * dt; p.x += windAt(g, p.x, p.alt) * dt;
      const band = Math.floor(p.alt / BAND);
      if (band < BANDS && g.known[band] == null) { g.known[band] = windAt(g, p.x, (band + 0.5) * BAND); g.events.push({ type: 'learned', band }); }
      if (p.t > T.start.trailStep) { p.t = 0; p.trail.push({ x: p.x, alt: p.alt }); }
    }
  }

  // Dekoration einmal pro Bild bewegen. Ballon und Abwürfe behalten ihre kleinen Zeitschritte.
  function scenery(g, dt) {
    const L = g.L;
    for (const t of g.traffic) {
      t.timer -= dt;
      if (t.timer < 0) {
        t.timer = 40 + g.r() * 100;
        t.targetAlt = t.alt > 140 ? 25 + g.r() * 70 : 180 + g.r() * 110; // fliegen selbst die Box
      }
      const want = Math.max(-1.2, Math.min(1.2, (t.targetAlt - t.alt) * 0.05));
      t.vy += (want - t.vy) * Math.min(1, dt * 0.1);
      t.burn = t.vy < want - 0.2 ? 1 : Math.max(0, t.burn - dt);
      t.alt += t.vy * dt; t.x += windAt(g, t.x, t.alt) * dt;
      const span = L.world.x1 - L.world.x0 + 400;
      if (t.x < L.world.x0 - 200) t.x += span;
      if (t.x > L.world.x1 + 200) t.x -= span;
    }
    const bd = g.birds;
    bd.x += bd.vx * dt; bd.scatter = Math.max(0, bd.scatter - dt * D.scatterEnd);
    if (bd.x < L.world.x0 - 100) { bd.x = L.world.x1 + 100; bd.alt = 40 + g.r() * 120; }
    const pl = g.plane;
    if (pl.wait > 0) { pl.wait -= dt; if (pl.wait <= 0) { pl.dir = -pl.dir; pl.x = pl.dir > 0 ? L.world.x0 - 300 : L.world.x1 + 300; pl.alt = L.plane.alt + (g.r() - 0.5) * D.aircraftSpread; } }
    else {
      pl.x += pl.dir * D.aircraftSpeed * dt;
      if (pl.x < L.world.x0 - 320 || pl.x > L.world.x1 + 320) pl.wait = L.plane.every * (1 + (2 * g.r() - 1) * D.aircraftJitter);
    }
    g.smokeT += dt;
    if (g.smokeT > D.plumeSpacing) {
      g.smokeT = 0;
      for (const cx of L.chimneys) g.smoke.push({ x: cx + 3, alt: 9, age: 0 });
    }
    for (const s of g.smoke) { s.age += dt; s.alt += D.plumeSpeed * dt; s.x += windAt(g, s.x, s.alt) * dt; }
    g.smoke = g.smoke.filter(s => s.age < D.plumeLife);
  }

  function advanceMarker(m, g, t, dt) {
    const M = g.L.marker;
    m.vy += (-M.terminal - m.vy) * Math.min(1, dt / M.air);
    m.vx += (g.wind.wind(m.x, m.alt, t).u - m.vx) * Math.min(1, dt / M.drift);
    m.alt += m.vy * dt; m.x += m.vx * dt;
  }
  // Ein zweiter, rein rechnerischer Wurf. Das Fadenkreuz folgt dem Wind, keine Zielkorrektur.
  function impact(g) {
    const b = g.st.balloon, dt = g.L.marker.predictionStep;
    const m = { x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy };
    for (let t = g.simT; m.alt > 0; t += dt) advanceMarker(m, g, t, dt);
    return { x: m.x, hit: Math.abs(m.x - g.L.target.x) <= g.L.target.r };
  }
  function falling(g, dt) {
    const L = g.L;
    for (const d of g.drops) {
      if (d.landed) continue;
      d.vy = Math.max(-D.bagTerminal, d.vy - PH.constants.G * dt); d.vx *= (1 - dt * D.bagDrag);
      d.alt += d.vy * dt; d.x += d.vx * dt; d.spin += dt * D.bagSpin;
      if (d.alt <= 0) { d.alt = 0; d.landed = true; g.events.push({ type: 'thud', x: d.x }); }
    }
    const m = g.marker;
    if (m && !m.landed) {
      advanceMarker(m, g, g.simT, dt);
      if (m.alt <= 0) {
        m.alt = 0; m.landed = true; m.dist = Math.abs(m.x - L.target.x);
        g.events.push({ type: 'markerLanded', dist: m.dist, hit: m.dist <= L.target.r });
      }
    }
  }

  // ---------- Ballon ----------
  function finish(g, reason) {
    if (g.phase === 'done') return;
    const L = g.L, b = g.st.balloon;
    const inField = b.x >= L.field.x0 && b.x <= L.field.x1;
    g.phase = 'done'; g.phaseT = 0;
    g.result = {
      reason,
      marker: g.marker && g.marker.landed ? g.marker.dist : null,
      markerHit: !!(g.marker && g.marker.landed && g.marker.dist <= L.target.r),
      key: g.key,
      home: reason === 'landed' && inField,
      soft: reason === 'landed' && (g.lastTouch || 0) < L.soft,
      sandbagsLeft: g.sandbags,
      x: b.x, time: g.simT,
    };
    g.result.speed = g.lastTouch ?? null;
    g.result.stars = (g.result.markerHit ? 1 : 0) + (g.key ? 1 : 0) + (g.result.home ? 1 : 0);
    const r = g.result, scores = E.score;
    const aim = r.markerHit ? scores.marker * (1 - r.marker / L.target.r) : 0;
    const center = r.home ? scores.landing * (1 - Math.abs(b.x) / Math.max(Math.abs(L.field.x0), L.field.x1)) : 0;
    r.points = Math.round(r.stars * scores.objective + aim + center
      + (r.home && r.soft ? scores.soft : 0) + (r.stars === 3 ? r.sandbagsLeft * scores.bag : 0));
    g.ctl.burner = g.ctl.vent = false;
    g.events.push({ type: 'finish', reason });
  }

  function stepBalloon(g, dt) {
    const L = g.L, st = g.st, b = st.balloon;
    st.controls.burner = g.ctl.burner; st.controls.vent = g.ctl.vent;
    // Physik bleibt unverändert: sie bekommt den Wind am Ballonort als eine einzige Schicht
    st.params.windLayers[0].speed = windAt(g, b.x, b.altitude);
    PH.balloon.step(st, dt, 0);
    for (const e of st.events) {
      if (e.type === 'liftoff') { g.tookOff = true; g.events.push({ type: 'liftoff' }); }
      if (e.type === 'touchdown' && g.tookOff) {
        g.lastTouch = e.speed;
        g.events.push({ type: 'touchdown', speed: e.speed });
        if (b.x > L.river.x0 && b.x < L.river.x1) return finish(g, 'river');
      }
    }
    st.events.length = 0;

    if (g.tookOff && b.onGround && !g.ctl.burner) { g.groundT += dt; if (g.groundT > L.settle) return finish(g, 'landed'); }
    else g.groundT = 0;

    for (const w of L.lines) {
      if (b.x > w.x0 - D.cableMargin && b.x < w.x1 + D.cableMargin && w.h > b.altitude - 0.5 && w.h < b.altitude + ENVELOPE_TOP) return finish(g, 'strom');
    }
    const pl = g.plane;
    if (pl.wait <= 0 && Math.abs(pl.x - b.x) < D.aircraftHit && Math.abs(pl.alt - (b.altitude + 14)) < D.aircraftHit) return finish(g, 'flugzeug');
    if (b.x > L.world.x1) return finish(g, 'berge');
    if (b.x < L.world.x0) return finish(g, 'weg');

    if (!g.key && Math.abs(b.x - L.pole.x) <= L.keyReach && b.altitude >= L.pole.h - L.keyDown && b.altitude <= L.pole.h + L.keyUp) {
      g.key = true; g.events.push({ type: 'key' });
    }
    const bd = g.birds;
    const near = Math.abs(bd.x - b.x) < D.scatterX && Math.abs(bd.alt - (b.altitude + 12)) < D.scatterY;
    if (near && !bd.near) { bd.scatter = 1; g.events.push({ type: 'birds' }); }
    bd.near = near;
  }

  function warning(g) {
    const b = g.st.balloon, L = g.L, p = g.plane;
    const ground = b.vy < -E.descent && (b.x > L.field.x1 || b.x < L.field.x0)
      ? 1 - b.altitude / E.danger : 0;
    const wire = L.lines.reduce((a, w) => Math.max(a, 1 - Math.max(
      (w.x0 - b.x) / E.near, (b.x - w.x1) / E.near, Math.abs(w.h - b.altitude) / E.wire)), 0);
    const air = p.wait > 0 ? 0 : 1 - Math.hypot((p.x - b.x) / E.near, (p.alt - b.altitude - 14) / E.air);
    const value = Math.max(0, ground, wire, air);
    if (value > 0 && !g.tension) g.events.push({ type: 'danger' });
    g.tension = value;
  }

  /** Ein Bildschirm-Frame. dtReal in echten Sekunden. */
  function frame(g, dtReal) {
    dtReal = Math.min(dtReal, T.clock.maxFrame);
    g.phaseT += dtReal;
    const L = g.L;
    if (g.phase === 'scout' && !g.pibals.length && g.phaseT >= T.start.probeDelay) releasePibal(g);
    const simDt = dtReal * L.timeScale;
    if (g.phase === 'done') return;
    scenery(g, simDt);
    const n = Math.max(1, Math.round(simDt / DT));
    const h = simDt / n;
    for (let i = 0; i < n && g.phase !== 'done'; i++) {
      stepWorld(g, h);
      falling(g, h);
      if (g.phase === 'fly') {
        g.simT += h;
        stepBalloon(g, h);
        g.trackT += h;
        if (g.trackT > D.trackStep) { g.trackT = 0; g.track.push({ x: g.st.balloon.x, alt: g.st.balloon.altitude }); }
      }
    }
    if (g.phase === 'fly') warning(g);
  }

  // Freie Flugbahn ab jetzt, wenn man beide Ventile schließt. Dieselbe Physik in einer
  // eigenen Kopie. Nur die zeitliche Auflösung der Vorschau ist gröber als im Flug.
  function forecast(g) {
    const F = T.forecast, st = g.st;
    const tmp = { balloon: { ...st.balloon }, controls: { burner: false, vent: false },
      params: { ...st.params, windLayers: [{ ...st.params.windLayers[0] }] }, time: st.time, events: [] };
    const b = tmp.balloon, points = [];
    const span = g.L.timeScale * F.seconds / F.points;
    const steps = Math.ceil(span / F.step), dt = span / steps;
    let t = g.simT;
    for (let i = 0; i < F.points; i++) {
      for (let n = 0; n < steps; n++) {
        tmp.params.windLayers[0].speed = g.wind.wind(b.x, b.altitude, t).u;
        PH.balloon.step(tmp, dt, 0); t += dt;
        if (tmp.events.at(-1)?.type === 'touchdown') break;
      }
      points.push({ x: b.x, alt: b.altitude });
      if (b.onGround) break;
    }
    return points;
  }

  HB.abq.sim = { impact, forecast, create, frame, releasePibal, launch, dropSandbag, dropMarker, windAt, DT, ENVELOPE_TOP, BAND, BANDS };
})(globalThis.HB = globalThis.HB || {});
