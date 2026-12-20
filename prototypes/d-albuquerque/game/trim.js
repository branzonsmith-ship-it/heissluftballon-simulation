// Optionale Höhenhilfe. Nur Höhe, Steigrate und Zeit gehen in den Regler ein.
// Er benutzt wie die Handsteuerung ausschließlich Brenner und Ventil.
(function (HB) {
  'use strict';
  const T = HB.abq.tune.trim;
  function create(L) {return {target:L?.initialHeight??T.lower,ceiling:L?.ceiling??T.limit,lastTime:null,pulseUntil:0,sign:0};}
  function set(trim,height,time,pulse=true) {
    const next=height<=T.groundSnap?T.land:Math.min(trim.ceiling??T.limit,height);
    if(next===trim.target)return;
    trim.sign=Math.sign(next-trim.target);
    trim.target=next;
    trim.pulseUntil=pulse?time+T.pulse:0;
  }
  function choose(trim,direction,time) {
    const stops=[T.land,T.approach,T.lower,...T.steps];
    if(trim.ceiling>500)stops.push(435,565,675);
    if(trim.ceiling>T.limit)stops.push(trim.ceiling);
    const next=direction>0?stops.find(h=>h>trim.target):stops.findLast(h=>h<trim.target);
    if(next!=null)set(trim,next,time);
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
  HB.abq.trim = { create, choose, set, control };
})(globalThis.HB = globalThis.HB || {});
