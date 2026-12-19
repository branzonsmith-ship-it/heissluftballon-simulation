// Blick von der Seite, +x nach rechts. Längen in m, Geschwindigkeiten in m/s.
(function () {
  'use strict';
  const car = { speed: 18, stop: 6, braking: 4 };
  const morning = { hour: 7.2, rate: 8.5 };
  const pilot = { base: 3, climb: 7, step: 1 / 60, life: 185, top: 900 };

  function seconds(t) {
    if (!Number.isFinite(t)) throw new TypeError('Zeit in Sekunden erwartet.');
    return Math.max(0, t);
  }

  function create(createWindField, profile) {
    const field = createWindField(profile);
    const start = morning.hour * 3600;
    const { stop, braking } = car;

    // Die Ortskurve ist das Integral der Geschwindigkeit. Die Luft behält ihre
    // Richtung, obwohl das Band in der Bremsphase die Seite wechselt.
    function at(t) {
      const dt = seconds(t) - stop;
      const s = Math.min(1, Math.max(0, -dt / braking));
      const speed = s === 0 ? 0 : -car.speed * s * s * (3 - 2 * s);
      const x = car.speed * (Math.max(0, -dt - braking) + braking * s ** 3 * (1 - s / 2));
      const time = start + (dt <= 0 ? dt : dt * morning.rate);
      const wind = field.wind(x, pilot.base, time).u;
      return { x, speed, wind, relative: wind - speed };
    }

    // Die Sonde folgt dem örtlichen Wind, mit eigener Steigrate relativ zur Luft.
    // Feste Schritte und ein kurzer Restschritt für beliebige Schnittpositionen.
    const path = [{ x: 0, h: pilot.base }];
    function advance(p, elapsed, dt) {
      const { x, h } = p, time = start + elapsed;
      const a = field.wind(x, h, time);
      const b = field.wind(x + a.u * dt / 2, h + (pilot.climb + a.w) * dt / 2, time + dt / 2);
      return { x: x + b.u * dt, h: h + (pilot.climb + b.w) * dt };
    }

    function probe(t) {
      const elapsed = Math.min(seconds(t) * morning.rate, pilot.life);
      const index = Math.floor(elapsed / pilot.step);
      while (path.length <= index) {
        const last = path[path.length - 1];
        if (last.h >= pilot.top || last.h <= 0) break;
        path.push(advance(last, (path.length - 1) * pilot.step, pilot.step));
      }
      const i = Math.min(index, path.length - 1);
      const p = path[i], time = i * pilot.step;
      const moving = p.h < pilot.top && p.h > 0;
      const { x, h } = moving && elapsed > time ? advance(p, time, elapsed - time) : p;
      return { x, h, wind: field.wind(x, h, start + (moving ? elapsed : time)).u };
    }
    return { at, probe, stop };
  }

  globalThis.WindStudy = { create };
})();
