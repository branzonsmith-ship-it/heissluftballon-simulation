// Prototyp C – Autopilot: fliegt die Halte einer Strecke ab (für Tests, Medaillenzeiten und Vorführung).
// Er macht genau das, was der Mensch tun soll: Windschicht wählen, Abdrift beim Sinken vorhersagen. Kein DOM.
(function (HB) {
  'use strict';
  const A = HB.physics.atmosphere;

  /** {burner, vent}, um mit Zielsteiggeschwindigkeit vyDes zu fliegen */
  function holdVy(run, vyDes) {
    const s = run.state, b = s.balloon, d = s.derived;
    const liftPerK = (s.params.volume * d.rhoIn) / b.innerTemp;
    const dragKg = (0.5 * d.rhoOut * 0.5 * d.area * vyDes * Math.abs(vyDes)) / 9.81;
    const tDes = d.equilibriumTemp + dragKg / liftPerK + (vyDes - b.vy) * 6;
    return { burner: b.innerTemp < tDes - 0.2, vent: b.innerTemp > tDes + 2.5, drop: false };
  }
  const LAG = 9; // s (Sim), grobe Zeitkonstante, bis eine neue Sinkrate erreicht ist
  function descentVy(h) { return h > 30 ? -2.2 : h > 8 ? -1.2 : -0.6; }
  function control(run, target, land) {
    const b = run.state.balloon;
    if (land) return holdVy(run, descentVy(b.altitude - HB.race.sim.supportUnder(run.def, b.x, b.altitude)));
    return holdVy(run, Math.max(-2.4, Math.min(2.4, (target - b.altitude) * 0.1)));
  }

  // Wo setzt der Korb auf, wenn ich jetzt zu sinken beginne? Echte Physik auf einer Kopie vorausrechnen.
  function predictLanding(run) {
    const def = run.def;
    const ghost = { def, state: JSON.parse(JSON.stringify(run.state)) };
    const s = ghost.state, b = s.balloon, dt = 1 / 15;
    for (let i = 0; i < 15 * 120; i++) {
      const g = HB.race.sim.supportUnder(def, b.x, b.altitude);
      const c = control(ghost, 0, true);
      s.controls.burner = c.burner; s.controls.vent = c.vent;
      s.events.length = 0;
      HB.physics.balloon.step(s, dt, g);
      if (b.onGround) break;
    }
    return b.x;
  }
  function predictParcel(run) {
    const def = run.def, b = run.state.balloon;
    let x = b.x, y = b.altitude, vx = b.vx, vy = b.vy - 0.5;
    const dt = 1 / 60;
    for (let i = 0; i < 6000 && y > HB.race.sim.supportUnder(def, x, y); i++) {
      vx += (A.windAt(0, y, def.wind) - vx) * Math.min(1, dt * 0.8);
      vy = Math.max(vy - 9.81 * dt, -22);
      x += vx * dt; y += vy * dt;
    }
    return x;
  }

  // höchstes Hindernis zwischen a und b (+ Sicherheitsabstand, Hüllenhöhe)
  function clearAlt(def, a, z) {
    const lo = Math.min(a, z) - 30, hi = Math.max(a, z) + 30;
    let top = 0;
    const { rects, segs } = HB.race.sim.shapes(def);
    for (const R of rects) if (R.x1 > lo && R.x0 < hi) top = Math.max(top, R.y1);
    for (const S of segs) if (Math.max(S.ax, S.bx) > lo && Math.min(S.ax, S.bx) < hi) top = Math.max(top, S.ay, S.by);
    for (let x = lo; x < hi; x += 10) top = Math.max(top, HB.courses.play.groundAt(def, x));
    return top + 6;
  }

  function cruiseAlt(run, dir, floor) {
    let best = null;
    for (const L of run.def.wind) {
      if (Math.sign(L.speed) !== dir) continue;
      const lo = Math.max(L.from + 8, floor), hi = L.to == null ? lo + 60 : L.to - 8;
      if (hi < lo) continue;
      const mid = Math.min(hi, Math.max(lo, (L.from + (L.to == null ? L.from + 60 : L.to)) / 2));
      const score = Math.abs(mid - run.state.balloon.altitude) - Math.abs(L.speed) * 15;
      if (!best || score < best.score) best = { alt: mid, score };
    }
    return best ? best.alt : floor + 20;
  }

  /** Ein Frame Autopilot: {burner, vent, drop}. mem = beliebiges Objekt, das zwischen Frames bleibt. */
  function fly(run, mem) {
    const sim = HB.race.sim, def = run.def, b = run.state.balloon;
    const stop = sim.currentStop(run);
    if (!stop) return { burner: false, vent: false, drop: false };
    if (mem.stopIdx !== run.stopIdx) { mem.stopIdx = run.stopIdx; mem.mode = 'cruise'; }
    const wantDrop = stop.type === 'drop' && run.parcels > 0;
    if (wantDrop) {
      const px = predictParcel(run);
      const dir = Math.sign(stop.x - px) || 1;
      const floor = clearAlt(def, b.x, stop.x) + 10;
      const inp = control(run, cruiseAlt(run, dir, floor), false);
      if (Math.abs(px - stop.x) < stop.w * 0.3 && !b.onGround) inp.drop = true;
      return inp;
    }
    // Landen im Feld
    if (!mem.n || mem.n++ % 10 === 0) { mem.land = predictLanding(run); mem.n = mem.n || 1; }
    const land = mem.land;
    const err = stop.x - land;
    if (b.onGround && sim.inZone(stop, b.x)) return { burner: false, vent: true, drop: false };
    if (b.onGround) mem.mode = 'cruise';
    if (mem.mode === 'descend') {
      if (Math.abs(err) > stop.w * 0.9) { mem.mode = 'cruise'; mem.lastErr = null; }
      else return control(run, 0, true);
    }
    const crossed = mem.lastErr != null && Math.sign(err) !== Math.sign(mem.lastErr) && Math.abs(err) < stop.w;
    mem.lastErr = err;
    if ((Math.abs(err) < stop.w * 0.25 || crossed) && !b.onGround) { mem.mode = 'descend'; return control(run, 0, true); }
    const dir = Math.sign(err) || 1;
    const floor = clearAlt(def, b.x, stop.x);
    return control(run, cruiseAlt(run, dir, floor), false);
  }

  HB.race = HB.race || {};
  HB.race.autopilot = { control, fly, predictLanding, predictParcel };
})(globalThis.HB = globalThis.HB || {});
