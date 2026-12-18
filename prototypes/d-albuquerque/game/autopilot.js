// Autopilot: beweist, dass das Level lösbar ist (test/sim.test.js), und dient als Demo.
// Er nutzt nur, was ein Mensch auch hat: Brenner, Ventil, Sandsack, Marker – und Vorausdenken.
(function (HB) {
  'use strict';
  function create() { return { stage: 'marker', target: 60 }; }

  function control(ap, g) {
    const L = g.L, b = g.st.balloon, S = HB.abq.sim;
    if (g.phase === 'scout') { // erst erkunden: Pilotballon steigen lassen, bis die Windleiter voll ist
      if (!g.pibals.length) S.releasePibal(g);
      if (Object.keys(g.known).length >= S.BANDS) S.launch(g);
      return;
    }
    if (g.phase !== 'fly') return;
    if (ap.stage === 'marker') {
      ap.target = 55;
      const fallT = b.altitude / 6.5;
      if (b.altitude > 30 && b.x + b.vx * fallT <= L.target.x + 2) { S.dropMarker(g); ap.stage = 'climb'; }
    } else if (ap.stage === 'climb') {
      ap.target = 200;
      if (b.x > L.pole.x + (ap.turnAt || 150)) ap.stage = 'down';
    } else if (ap.stage === 'down') {
      ap.target = b.x > L.pole.x + 220 ? 40 : L.pole.h + 0.8;
      if (g.key) ap.stage = 'home';
    } else if (ap.stage === 'home') {
      ap.target = b.x > L.field.x1 - 20 ? 12 : -5;
    }
    // gewünschte Steigrate, dann mit geschätzter Beschleunigung 12 s vorausschauen (Trägheit!)
    const acc = ap.lastVy == null ? 0 : (b.vy - ap.lastVy) / Math.max(1e-6, g.simT - ap.lastT);
    ap.lastVy = b.vy; ap.lastT = g.simT;
    const want = Math.max(-2, Math.min(2, (ap.target - b.altitude) * 0.05));
    const vyAhead = b.vy + acc * 12;
    g.ctl.burner = ap.target > 0 && vyAhead < want;
    g.ctl.vent = vyAhead > want + 1.2 || (ap.target < 0 && b.altitude < 25);
  }
  HB.abq.autopilot = { create, control };
})(globalThis.HB = globalThis.HB || {});
