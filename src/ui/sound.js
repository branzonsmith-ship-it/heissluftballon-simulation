// Klang, komplett im Browser erzeugt (Web Audio, keine Dateien): Brenner-Fauchen, Ventil-Zischen, Wind,
// Abstands-Piepen wie eine Einparkhilfe, Rums mit Pfeife beim Absturz, Fanfare im Ziel.
// Liest state, schreibt nie hinein. Ton an/aus: Taste M oder Knopf; Einstellung im localStorage (hb-ton).
(function (HB) {
  'use strict';

  function createSound(stage) {
    let ac = null, master, burnerGain, ventGain, windGain, rumble;
    let on = true;
    try { on = localStorage.getItem('hb-ton') !== 'aus'; } catch (e) { /* egal */ }

    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'mute plate-ui';
    stage.appendChild(btn);
    const label = () => { btn.textContent = on ? 'Ton an (M)' : 'Ton aus (M)'; btn.setAttribute('aria-pressed', String(on)); };
    label();
    const toggle = () => {
      on = !on; label();
      try { localStorage.setItem('hb-ton', on ? 'an' : 'aus'); } catch (e) { /* egal */ }
      if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05);
    };
    btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) toggle(); });

    // Browser erlauben Ton erst nach einer Geste
    function start() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ac.destination);
      const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const loop = (filterType, freq, q) => {
        const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
        const f = ac.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
        const g = ac.createGain(); g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(master); src.start();
        return g;
      };
      burnerGain = loop('bandpass', 380, 0.6);
      ventGain = loop('highpass', 3500, 0.7);
      windGain = loop('lowpass', 260, 0.5);
      rumble = ac.createOscillator(); rumble.type = 'sine'; rumble.frequency.value = 55;
      const rg = ac.createGain(); rg.gain.value = 0; rumble.connect(rg); rg.connect(master); rumble.start();
      rumble.g = rg;
    }
    window.addEventListener('pointerdown', start, true);
    window.addEventListener('keydown', start, true);

    // Kurze Töne
    function tone(type, f0, f1, dur, vol, when) {
      if (!ac) return;
      const t = ac.currentTime + (when || 0);
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    }
    function thud(vol) {
      if (!ac) return;
      const t = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      const len = ac.sampleRate * 0.5, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      src.buffer = buf; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(master); src.start(t);
      tone('sine', 90, 35, 0.4, vol);
    }

    let seen = null, crashed = false, won = false, near = 0, ground = true, beepT = 0;
    function update(state, dt) {
      if (!ac) return;
      const t = ac.currentTime, c = state.course, b = state.balloon;
      if (state !== seen) { seen = state; crashed = false; won = false; near = 0; ground = true; }
      const live = !(c && (c.crashed || c.won)) && !state.controls.paused;
      const set = (g, v) => g.gain.setTargetAtTime(v, t, 0.06);
      set(burnerGain, live && state.controls.burner ? 0.55 : 0);
      set(rumble.g, live && state.controls.burner ? 0.25 : 0);
      set(ventGain, live && state.controls.vent ? 0.07 : 0);
      set(windGain, live && !b.onGround ? 0.05 + Math.min(0.1, b.altitude / 2000) : 0.02);

      if (!c) return;
      if (c.crashed && !crashed) { crashed = true; thud(0.9); tone('sine', 1400, 220, 1.1, 0.25, 0.15); }
      if (c.won && !won) { won = true; [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.35, 0.25, i * 0.13)); }
      if (c.nearMisses.length > near) { near = c.nearMisses.length; tone('sine', 600, 1500, 0.25, 0.2); }
      if (b.onGround && !ground && !c.crashed) thud(0.35);
      ground = b.onGround;
      // Einparkhilfe: je näher das Hindernis, desto schneller piept es
      beepT -= dt;
      if (live && c.clearance < 8 && beepT <= 0) {
        tone('triangle', 1100, 1100, 0.06, 0.12);
        beepT = 0.08 + Math.max(0, c.clearance) * 0.07;
      }
    }
    return { update };
  }

  HB.ui.createSound = createSound;
})(globalThis.HB = globalThis.HB || {});
