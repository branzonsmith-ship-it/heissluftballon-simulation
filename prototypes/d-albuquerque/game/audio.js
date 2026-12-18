// Klang mit WebAudio, ohne Dateien. Brenner = gefiltertes Rauschen.
(function (HB) {
  'use strict';
  const T = HB.abq.tune.sound;
  let firing = false, venting = false, muted = false, audible = true;
  let nextNote = 0, phrase = 0, high, airGain, dangerGain, bed;
  let ac = null, master, noise, burnGain, ventGain, planeOsc, planeGain;
  function noiseBuffer() {
    const b = ac.createBuffer(1, ac.sampleRate * T.buffer, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function loopNoise(filterType, freq, q) {
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(master); src.start();
    return g;
  }
  // Tonhöhen wechseln mit der Windrichtung. Unterschiedliche Pausen und Schwebungen
  // lassen die Akkorde ineinanderlaufen. Alle Zeiten folgen der Audio-Uhr.
  function bloom(t, hz, duration, pan) {
    const M = T.air, port = ac.createStereoPanner?.();
    if (port) { port.pan.value = pan; port.connect(bed); }
    for (const [ratio, weight] of [[1,1],[1+M.detune,M.swell],[2,M.partial]]) {
      const o = ac.createOscillator(), envelope = ac.createGain();
      const peak = M.level * weight, end = t + duration;
      o.frequency.value = hz * ratio;
      envelope.gain.setValueAtTime(0,t);
      envelope.gain.linearRampToValueAtTime(peak,t + duration*M.sustain);
      envelope.gain.exponentialRampToValueAtTime(T.floor,end);
      envelope.gain.linearRampToValueAtTime(0,end+T.tail);
      o.connect(envelope).connect(port || bed);
      o.start(t); o.stop(end+T.tail);
    }
  }
  function volume() {
    if (ac) master.gain.setTargetAtTime(muted || !audible ? 0 : T.master, ac.currentTime, T.tail);
  }
  const A = {
    mute() { muted = !muted; volume(); return muted; },
    focus(yes) { audible = yes; volume(); },
    sky(g) {
      if (!ac || !audible || muted) return;
      const M = T.air, b = g.st.balloon, now = ac.currentTime;
      const inAir = g.phase === 'fly';
      const u = HB.abq.sim.windAt(g,b.x,b.altitude);
      const above = Math.abs(u) < HB.abq.tune.wind.calm ? high : u > 0;
      const stopped = g.phase === 'done';
      if (inAir && high !== undefined && above !== high) nextNote = now;
      high = above;
      bed.gain.setTargetAtTime(stopped?0:1,now,stopped?M.fade:M.swell);
      const drift = Math.min(1,Math.abs(u)/HB.abq.tune.wind.fullArrow);
      airGain.gain.setTargetAtTime(stopped?0:M.breath*drift,now,M.swell);
      dangerGain.gain.setTargetAtTime(inAir?M.danger*g.tension:0,now,M.soft);
      if (stopped || now < nextNote) return;
      const pitches = high ? M.high : M.low;
      const interval = M.intervals[phrase%M.intervals.length];
      bloom(now,pitches[phrase%pitches.length],interval+M.lift,Math.sign(u)*M.spread);
      nextNote = now + interval;
      phrase++;
    },
    start() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      ac = new C(); master = ac.createGain(); master.gain.value = muted || !audible ? 0 : T.master; master.connect(ac.destination);
      noise = noiseBuffer();
      bed = ac.createGain(); bed.connect(master);
      nextNote = ac.currentTime + T.air.first;
      airGain = loopNoise('bandpass', T.air.rumbleHz, T.fire.q);
      dangerGain = ac.createGain(); dangerGain.gain.value = 0;
      const pressure = ac.createOscillator(); pressure.frequency.value = T.air.swellHz;
      pressure.connect(dangerGain).connect(master); pressure.start();
      burnGain = loopNoise('lowpass', T.fire.hz, T.fire.q);
      ventGain = loopNoise('highpass', T.gas.hz, T.gas.q);
      planeOsc = ac.createOscillator(); planeOsc.type = 'sawtooth'; planeOsc.frequency.value = T.plane.minHz;
      const pf = ac.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = T.plane.cutoff;
      planeGain = ac.createGain(); planeGain.gain.value = 0;
      planeOsc.connect(pf).connect(planeGain).connect(master); planeOsc.start();
    },
    loops(burn, vent, plane) {
      if (!ac) return;
      const t = ac.currentTime;
      if (burn && !firing) A.blip('spark');
      if (vent && !venting) A.blip('release');
      firing = burn; venting = vent;
      const { fire, gas, plane: air } = T;
      burnGain.gain.setTargetAtTime(burn ? fire.gain + Math.random() * fire.flutter : 0, t, burn ? fire.on : fire.off);
      ventGain.gain.setTargetAtTime(vent ? gas.gain : 0, t, vent ? gas.on : gas.off);
      planeGain.gain.setTargetAtTime(plane * air.gain, t, air.slew);
      planeOsc.frequency.setTargetAtTime(air.minHz + plane * air.sweep, t, air.slew);
    },
    blip(kind) {
      if (!ac) return;
      const t = ac.currentTime;
      const tone = (f0, f1, dur, type, vol, delay) => {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine';
        o.frequency.setValueAtTime(f0, t + (delay || 0)); o.frequency.exponentialRampToValueAtTime(f1, t + (delay || 0) + dur);
        g.gain.setValueAtTime(vol, t + (delay || 0)); g.gain.exponentialRampToValueAtTime(T.floor, t + (delay || 0) + dur);
        o.connect(g).connect(master); o.start(t + (delay || 0)); o.stop(t + (delay || 0) + dur + T.tail);
      };
      const burst = (freq, dur, vol, type) => {
        const s = ac.createBufferSource(); s.buffer = noise;
        const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
        const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(T.floor, t + dur);
        s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + T.tail);
      };
      for (const note of T.tones[kind] || []) tone(...note);
      if (T.noise[kind]) burst(...T.noise[kind]);
    },
  };
  HB.abq.audio = A;
})(globalThis.HB = globalThis.HB || {});
