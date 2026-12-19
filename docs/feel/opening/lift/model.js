// Vom aufgerichteten Ballon bis zur ersten Landung. Alle Zeiten in Modellsekunden.
(function (HB) {
  'use strict';
  const { level, tune } = HB.abq;
  const { balloon, constants } = HB.physics;
  const zero = 273.15, duration = 60, hz = 10;
  const steps = Math.round(1 / (hz * tune.clock.step));

  function run({ bags = 3, celsius = 59, burn = 0 } = {}) {
    if (!Number.isInteger(bags) || bags < 1 || bags > level.sandbags)
      throw new RangeError('Ungültige Anzahl Sandsäcke');
    if (!Number.isFinite(celsius) || celsius + zero < level.groundTemp ||
        celsius + zero > constants.MAX_INNER_TEMP)
      throw new RangeError('Starttemperatur außerhalb des Modellbereichs');
    if (!Number.isFinite(burn) || burn < 0 || burn > duration)
      throw new RangeError('Ungültige Brenndauer');

    // Jeder Vergleich beginnt in Ruhe. Keine vom Gewicht abhängige Vorwärmung.
    const state = HB.state.createState({
      params: {
        volume: level.volume, groundTemp: level.groundTemp, passengers: level.passengers,
        emptyMass: level.emptyMass + bags * level.sandbagKg, windLayers: level.windProfile.layers,
      },
      balloon: { innerTemp: celsius + zero },
    });
    const b = state.balloon, samples = [];
    const { mass, equilibriumTemp } = balloon.computeDerived(state, 0);
    function record(t) {
      const d = state.derived;
      samples.push({ t, h: b.altitude, vy: b.vy, celsius: b.innerTemp - zero,
        ground: d.forces.ground / constants.G, lift: d.liftKg });
    }
    let airborne = false, landing = null;
    function advance(dt, fire, end) {
      state.controls.burner = fire;
      balloon.step(state, dt, 0);
      if (!b.onGround) airborne = true;
      else if (airborne) landing = end;
    }

    record(0);
    const rate = steps * hz;
    for (let i = 0; i < duration * rate; i++) {
      const from = i / rate, to = (i + 1) / rate;
      // Eine Flamme darf auch zwischen zwei Integrationsschritten erlöschen.
      if (from < burn && burn < to) {
        advance(burn - from, true, burn);
        if (landing === null) advance(to - burn, false, to);
      } else {
        advance(1 / rate, from < burn, to);
      }
      if (landing !== null || (i + 1) % steps === 0) record(landing ?? to);
      if (landing !== null) break;
    }
    return { samples, mass, peak: b.maxAltitude, airborne, hover: equilibriumTemp - zero, landing };
  }
  globalThis.LiftStudy = { run };
})(globalThis.HB);
