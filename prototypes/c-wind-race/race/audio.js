// Prototyp C – Klang aus dem Nichts (WebAudio, keine Dateien): Brenner-Fauchen, Ventil-Zischen, Boing, Bzzzt.
(function (HB) {
  'use strict';
  let ac = null, burnerGain = null, ventGain = null, muted = false;

  function noiseBuffer() {
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function loop(type, freq, q) {
    const src = ac.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
    return g;
  }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    burnerGain = loop('lowpass', 420, 0.8);
    ventGain = loop('highpass', 3000, 0.5);
  }
  function setLoops(burner, vent) {
    if (!ac) return;
    const t = ac.currentTime;
    burnerGain.gain.setTargetAtTime(burner && !muted ? 0.35 : 0, t, 0.04);
    ventGain.gain.setTargetAtTime(vent && !muted ? 0.07 : 0, t, 0.05);
  }
  function tone(f0, f1, dur, type, vol) {
    if (!ac || muted) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function burst(dur, freq, vol) {
    if (!ac || muted) return;
    const src = ac.createBufferSource(); src.buffer = noiseBuffer();
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ac.createGain(), t = ac.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t); src.stop(t + dur);
  }
  const SFX = {
    bonk: () => tone(320, 90, 0.25, 'sine', 0.5),
    hop: () => tone(180, 520, 0.18, 'triangle', 0.35),
    thud: () => burst(0.2, 300, 0.5),
    crash: () => { burst(0.6, 900, 0.7); tone(140, 40, 0.5, 'sawtooth', 0.25); },
    zap: () => { tone(90, 85, 0.8, 'sawtooth', 0.25); burst(0.5, 6000, 0.25); },
    snap: () => tone(1200, 200, 0.12, 'square', 0.2),
    good: () => { tone(660, 660, 0.12, 'triangle', 0.3); setTimeout(() => tone(990, 990, 0.18, 'triangle', 0.3), 110); },
    drop: () => tone(700, 200, 0.35, 'sine', 0.2),
    splat: () => burst(0.25, 500, 0.5),
    win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.25, 'triangle', 0.3), i * 120)),
  };
  function play(name) { if (SFX[name]) SFX[name](); }
  function toggleMute() { muted = !muted; setLoops(false, false); return muted; }

  HB.race = HB.race || {};
  HB.race.audio = { init, setLoops, play, toggleMute };
})(globalThis.HB = globalThis.HB || {});
