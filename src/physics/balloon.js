// Ballonphysik. Vertrag: step() schreibt nur state.time, state.balloon, state.derived, state.events.
// Kein DOM – läuft auch in Node (tests/physics.test.js).
(function (HB) {
  'use strict';
  const C = HB.physics.constants;
  const A = HB.physics.atmosphere;

  function totalMass(params) {
    return params.emptyMass + params.passengers * C.PERSON_MASS;
  }

  /**
   * Berechnet alle Kräfte und Hilfsgrößen für den aktuellen Zustand (schreibt state.derived).
   * groundHeight: Höhe des Bodens unter dem Ballon in m (Parcours mit Hügeln), sonst 0.
   */
  function computeDerived(state, groundHeight) {
    const g0 = groundHeight || 0;
    const b = state.balloon, P = state.params;
    const V = P.volume;
    const tOut = A.outsideTemp(P.groundTemp, b.altitude);
    const p = A.pressure(P.groundTemp, b.altitude);
    const rhoOut = A.density(p, tOut);
    const rhoIn = A.density(p, b.innerTemp);
    const mass = totalMass(P);

    const radius = Math.cbrt((3 * V) / (4 * Math.PI));
    const area = Math.PI * radius * radius;
    const wind = A.windAt(P.windSpeed, b.altitude, P.windLayers);

    // Kräfte in N (+ = nach oben bzw. in Windrichtung)
    const buoyancy = rhoOut * V * C.G;          // Gewicht der verdrängten Außenluft
    const innerAirWeight = -rhoIn * V * C.G;    // Gewicht der warmen Luft in der Hülle
    const weight = -mass * C.G;                 // Ballon, Korb, Personen
    const dragY = -0.5 * rhoOut * C.CD_VERTICAL * area * b.vy * Math.abs(b.vy);
    const relVx = b.vx - wind;
    const dragX = -0.5 * rhoOut * C.CD_HORIZONTAL * area * relVx * Math.abs(relVx);

    let sumY = buoyancy + innerAirWeight + weight + dragY;
    let ground = 0;
    if (b.altitude <= g0 && sumY < 0) { ground = -sumY; sumY = 0; }

    // Temperatur, bei der der Ballon auf dieser Höhe genau schwebt
    const rhoInNeeded = rhoOut - mass / V;
    const equilibriumTemp = rhoInNeeded > 0 ? p / (C.R_AIR * rhoInNeeded) : Infinity;

    state.derived = {
      outsideTemp: tOut, pressure: p, rhoOut, rhoIn, mass, wind, radius, area,
      innerAirMass: rhoIn * V,
      displacedAirMass: rhoOut * V,
      liftKg: (rhoOut - rhoIn) * V,               // was die Hülle "tragen" kann
      netKg: (rhoOut - rhoIn) * V - mass,          // Überschuss (+) oder Fehlbetrag (−)
      equilibriumTemp,
      overheated: b.innerTemp >= C.MAX_INNER_TEMP - 0.01,
      forces: { buoyancy, innerAirWeight, weight, dragY, dragX, ground, netY: sumY, netX: b.onGround ? 0 : dragX },
    };
    return state.derived;
  }

  /** Ein Zeitschritt dt (s), semi-implizites Euler-Verfahren. groundHeight wie bei computeDerived. */
  function step(state, dt, groundHeight) {
    const g0 = groundHeight || 0;
    const b = state.balloon, P = state.params, ctl = state.controls;
    const d = computeDerived(state, g0);

    // Wärmehaushalt
    const heating = ctl.burner ? C.BURNER_POWER / (d.innerAirMass * C.CP_AIR) : 0; // K/s
    const lossCoeff = C.ENVELOPE_LOSS + (ctl.vent ? C.VENT_LOSS : 0);
    const dT = heating - lossCoeff * (b.innerTemp - d.outsideTemp);
    b.innerTemp = Math.min(C.MAX_INNER_TEMP, Math.max(d.outsideTemp, b.innerTemp + dT * dt));

    // Bewegung (Trägheit: Ballon + Innenluft + mitbewegte Außenluft)
    const inertia = d.mass + d.innerAirMass + C.ADDED_MASS * d.displacedAirMass;
    const wasOnGround = b.onGround;
    b.vy += (d.forces.netY / inertia) * dt;
    if (wasOnGround) {
      b.vx = 0; // Bodenhaftung
      if (b.vy < 0) b.vy = 0;
    } else {
      b.vx += (d.forces.dragX / inertia) * dt;
    }

    b.altitude += b.vy * dt;
    b.x += b.vx * dt;

    if (b.altitude <= g0) {
      if (!wasOnGround) state.events.push({ type: 'touchdown', time: state.time, speed: -b.vy, x: b.x });
      b.altitude = g0;
      b.vy = 0;
      b.onGround = true;
    } else if (wasOnGround && b.altitude > g0 + 0.05) {
      b.onGround = false;
      state.events.push({ type: 'liftoff', time: state.time, innerTemp: b.innerTemp });
    }
    if (b.altitude > b.maxAltitude) b.maxAltitude = b.altitude;

    state.time += dt;
    computeDerived(state, g0);
  }

  HB.physics.balloon = { step, computeDerived, totalMass };
})(globalThis.HB = globalThis.HB || {});
