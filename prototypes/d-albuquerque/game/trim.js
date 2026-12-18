// Optionale Höhenhilfe. Nur Höhe, Steigrate und Zeit gehen in den Regler ein.
// Er benutzt wie die Handsteuerung ausschließlich Brenner und Ventil.
(function (HB) {
  'use strict';
  const T = HB.abq.tune.trim;
  function create({upper=T.upper,approachAt=T.windChange}={}) { return { upper, approachAt, target: T.lower, lastTime: null, pulseUntil: 0, sign: 0 }; }

  function choose(trim, direction, time) {
    if (direction > 0) {
      trim.target = trim.target < 0 ? T.lower : trim.target < trim.upper ? trim.upper : Math.min(T.limit, trim.target + T.extra);
    } else {
      trim.target = trim.target > trim.approachAt ? T.approach : T.land;
    }
    trim.sign = direction;
    trim.pulseUntil = time + T.pulse;
  }

  function control(trim, altitude, vy, now, scale) {
    const elapsed = (now - trim.lastTime) * scale;
    const acc = trim.lastTime == null || elapsed <= 0 ? 0 : (vy - trim.lastVy) / elapsed;
    trim.lastVy = vy; trim.lastTime = now;
    if (now < trim.pulseUntil) return { burner: trim.sign > 0, vent: trim.sign < 0 };
    const want = Math.max(-T.maxSpeed, Math.min(T.maxSpeed, (trim.target - altitude) * T.slope));
    const ahead = vy + acc * T.ahead;
    return {
      burner: trim.target > 0 && ahead < want,
      vent: ahead > want + T.margin || (trim.target <= 0 && altitude < T.final),
    };
  }
  HB.abq.trim = { create, choose, control };
})(globalThis.HB = globalThis.HB || {});
