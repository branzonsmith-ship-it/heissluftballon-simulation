// Klang mit WebAudio, ohne Dateien. Brenner = gefiltertes Rauschen.
(function (HB) {
  'use strict';
  const T = HB.abq.tuning.sound;
  let rumble, burning = false, ac = null, master, noise, burnGain, ventGain, planeOsc, planeGain;
  function noiseBuffer() {
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function loopNoise(filterType, freq, q) {
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q || 0.7;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(master); src.start();
    return g;
  }
  const A = {
    start() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      ac = new C(); master = ac.createGain(); master.gain.value = T.volume; master.connect(ac.destination);
      noise = noiseBuffer();
      burnGain = loopNoise('lowpass', T.burnerHz, 1.2);
      rumble = loopNoise('bandpass', T.lowHz, 0.8);
      ventGain = loopNoise('highpass', T.ventHz, 0.5);
      planeOsc = ac.createOscillator(); planeOsc.type = 'sawtooth'; planeOsc.frequency.value = 85;
      const pf = ac.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 400;
      planeGain = ac.createGain(); planeGain.gain.value = 0;
      planeOsc.connect(pf).connect(planeGain).connect(master); planeOsc.start();
    },
    loops(burn, vent, plane) {
      if (!ac) return;
      const t = ac.currentTime;
      if (burn && !burning) A.blip('fire');
      burning = burn;
      const ramp = burn ? T.attack : T.release;
      burnGain.gain.setTargetAtTime(burn ? T.roar*(0.95+0.05*Math.sin(t*21)) : 0, t, ramp);
      rumble.gain.setTargetAtTime(burn ? T.low : 0, t, ramp);
      ventGain.gain.setTargetAtTime(vent ? T.hiss : 0, t, ramp);
      planeGain.gain.setTargetAtTime(plane*T.air, t, 0.2);
      planeOsc.frequency.setTargetAtTime(80 + plane * 20, t, 0.2);
    },
    blip(kind) {
      if (!ac) return;
      const t = ac.currentTime;
      const tone = (f0, f1, dur, type, vol, delay) => {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine';
        o.frequency.setValueAtTime(f0, t + (delay || 0)); o.frequency.exponentialRampToValueAtTime(f1, t + (delay || 0) + dur);
        g.gain.setValueAtTime(vol || 0.2, t + (delay || 0)); g.gain.exponentialRampToValueAtTime(0.001, t + (delay || 0) + dur);
        o.connect(g).connect(master); o.start(t + (delay || 0)); o.stop(t + (delay || 0) + dur + 0.05);
      };
      const burst = (freq, dur, vol, type) => {
        const s = ac.createBufferSource(); s.buffer = noise;
        const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
        const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
      };
      if (kind === 'north' || kind === 'south') {
        const notes = kind === 'north' ? [392,587] : [587,392];
        notes.forEach((f,i)=>tone(f,f,0.5,'sine',T.shift,i*0.17));
      }
      if (kind === 'cue') {
        tone(784,784,0.2,'sine',T.cue);
        tone(1047,1047,0.32,'sine',T.cue,0.1);
      }
      if (kind === 'fire') {
        burst(1200,T.ignitionTime,T.ignition);
        tone(155,54,T.ignitionTime,'sine',T.ignition);
      }
      if (kind === 'pibal') tone(300, 900, 0.25, 'sine', 0.15);
      if (kind === 'sandbag') { burst(1100,0.12,0.36); tone(670,108,0.42,'triangle',0.15); }
      if (kind === 'thud') burst(200, 0.25, 0.5);
      if (kind === 'marker') tone(1400, 600, 0.6, 'triangle', 0.08);
      if (kind === 'hit') { tone(523, 523, 0.15, 'square', 0.08); tone(659, 659, 0.15, 'square', 0.08, 0.12); tone(784, 784, 0.4, 'square', 0.08, 0.24); }
      if (kind === 'miss') tone(300, 180, 0.4, 'triangle', 0.15);
      if (kind === 'key') { tone(1568, 1568, 0.12, 'sine', 0.15); tone(2093, 2093, 0.3, 'sine', 0.15, 0.1); }
      if (kind === 'zap') { burst(4000, 0.6, 0.4, 'highpass'); tone(120, 60, 0.6, 'sawtooth', 0.2); }
      if (kind === 'splash') burst(900, 0.9, 0.6);
      if (kind === 'bump') burst(300, 0.2, 0.35);
      if (kind === 'birds') { for (let i = 0; i < 5; i++) tone(2400 + Math.random() * 800, 3000, 0.08, 'sine', 0.06, i * 0.07); }
      if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.12)); }
      if (kind === 'launch') burst(500, 0.8, 0.25);
      if (kind === 'crash') { burst(150, 0.8, 0.6); tone(400, 80, 0.8, 'sawtooth', 0.12); }
    },
  };
  HB.abq.audio = A;
})(globalThis.HB = globalThis.HB || {});
