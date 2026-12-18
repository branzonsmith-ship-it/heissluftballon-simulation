// Prototyp C – Autopilot: hält eine Zielhöhe (für Tests und als "Demo"-Geist). Kein DOM.
(function (HB) {
  'use strict';
  /** Liefert {burner, vent} um die Höhe target (m über Grund-Null) zu erreichen. land=true: sanft aufsetzen. */
  function control(run, target, land) {
    const s = run.state, b = s.balloon, d = s.derived;
    const g = HB.race.sim.supportUnder(run.def, b.x, b.altitude);
    let vyDes;
    if (land) {
      const h = b.altitude - g;
      vyDes = h > 30 ? -2.2 : h > 8 ? -1.2 : -0.6;
    } else {
      const err = target - b.altitude;
      vyDes = Math.max(-2.4, Math.min(2.4, err * 0.1));
    }
    const V = s.params.volume, rhoIn = d.rhoIn;
    const liftPerK = (V * rhoIn) / b.innerTemp;              // kg Auftrieb je Kelvin
    const dragKg = (0.5 * d.rhoOut * 0.5 * d.area * vyDes * Math.abs(vyDes)) / 9.81;
    const tDes = d.equilibriumTemp + dragKg / liftPerK + (vyDes - b.vy) * 6;
    return { burner: b.innerTemp < tDes - 0.2, vent: b.innerTemp > tDes + 2.5, drop: false };
  }
  HB.race = HB.race || {};
  HB.race.autopilot = { control };
})(globalThis.HB = globalThis.HB || {});
