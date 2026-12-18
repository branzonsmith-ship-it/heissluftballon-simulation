// Klang mit WebAudio, ohne Dateien. Brenner = gefiltertes Rauschen.
(function (HB) {
  'use strict';
  const T = HB.abq.tune.sound;
  let firing = false, venting = false;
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
  const A = {
    start() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      ac = new C(); master = ac.createGain(); master.gain.value = T.master; master.connect(ac.destination);
      noise = noiseBuffer();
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
