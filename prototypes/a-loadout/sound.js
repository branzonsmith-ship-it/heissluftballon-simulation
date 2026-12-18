// Prototyp A – Geräusche mit WebAudio, ohne Dateien: Brenner-Fauchen, Rums, Platsch, Pling.
(function (A) {
  'use strict';
  let ac = null, noise = null, burner = null;

  function init() {
    if (ac) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.7;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(ac.destination); src.start();
    burner = g;
  }

  function setBurner(on) { if (burner) burner.gain.setTargetAtTime(on ? 0.22 : 0, ac.currentTime, 0.05); }

  function burst(freq, dur, vol, type) {
    if (!ac) return;
    const src = ac.createBufferSource(); src.buffer = noise;
    const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(); src.stop(ac.currentTime + dur);
  }
  function tone(freq, dur, vol, slide) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(freq, ac.currentTime); if (slide) o.frequency.exponentialRampToValueAtTime(slide, ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
  }

  const fx = {
    crash() { burst(400, 0.6, 0.8); tone(90, 0.5, 0.6, 40); },
    tear() { burst(2500, 0.35, 0.35, 'highpass'); },
    splash() { burst(1200, 0.8, 0.5, 'bandpass'); },
    snap() { tone(900, 0.06, 0.2, 300); },
    bump() { tone(120, 0.2, 0.4, 60); },
    land() { tone(660, 0.15, 0.2); setTimeout(() => tone(880, 0.25, 0.2), 120); },
    star() { tone(990, 0.12, 0.18); },
    near() { tone(500, 0.25, 0.15, 1400); },
    sand() { tone(200, 0.12, 0.3, 90); },
    yay() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 0.18), i * 90)); },
  };

  A.sound = { init, setBurner, fx };
})(globalThis.HBA = globalThis.HBA || {});
