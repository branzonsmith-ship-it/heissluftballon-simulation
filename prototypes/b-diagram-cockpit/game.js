// Prototyp B "Diagramm-Cockpit": Die Diagramme SIND der Steuerknüppel.
// Bildschirm = vier große Diagramme + ein kleines Fenster nach draußen. Alles auf einem Canvas.
(function (HB) {
  'use strict';
  const K = HB.cockpit, W = HB.cockpitWreck, P = HB.courses.play, A = HB.physics.atmosphere, C = HB.physics.constants;
  const LEVELS = HB.cockpitLevels;
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const toC = (k) => k - 273.15;
  const fmt = (v, d) => v.toFixed(d == null ? 0 : d).replace('.', ',');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const COL = {
    bg: '#f4f1ea', panel: '#fffdf8', ink: '#22262e', faint: '#8a8f99', grid: '#e7e2d6',
    hot: '#e4572e', hotSoft: 'rgba(228,87,46,0.16)', cold: '#2e86de', coldSoft: 'rgba(46,134,222,0.14)',
    good: '#2a9d5c', warn: '#f2a541', danger: '#c0262d', sky1: '#9fd3f5', sky2: '#e6f4fb', grass: '#8cc265', dirt: '#6d8f45',
  };

  // ---------- Spielzustand ----------
  let save = { unlocked: 1, best: {} };
  try { save = JSON.parse(localStorage.getItem('hb-cockpit')) || save; } catch (e) { /* ohne Speicher spielen */ }
  const G = {
    mode: 'hangar', levelIdx: 0, setup: { envelope: 'mittel', passengers: 2, bags: 0 },
    run: null, wreck: null, hist: [], histT: 0, target: null, predict: null, predictT: 0,
    input: { burnerPointer: false, burnerKey: false, ventDrag: 0, ventKey: false },
    drag: null, slow: 1, crashT: 0, portholeGrow: 0, shake: 0, panelShake: {}, toasts: [], confetti: [], realTime: 0,
    sandHover: -1, windSeed: [], particles: { out: [], in: [] }, flash: 0,
  };
  for (let i = 0; i < 60; i++) G.windSeed.push({ x: Math.random(), y: Math.random(), l: 0.4 + Math.random() * 0.6 });
  for (const k of ['out', 'in']) for (let i = 0; i < 90; i++) G.particles[k].push({ x: Math.random(), y: Math.random(), vx: Math.random() - 0.5, vy: Math.random() - 0.5 });

  function persist() { try { localStorage.setItem('hb-cockpit', JSON.stringify(save)); } catch (e) { /* egal */ } }
  const level = () => LEVELS[G.levelIdx];
  const unlockedCtl = (what) => {
    const i = G.levelIdx;
    return what === 'vent' ? i >= 1 : what === 'bags' ? i >= 2 : true;
  };

  // ---------- Layout ----------
  let Wd = 0, Ht = 0, DPR = 1, L = {};
  function layout() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    Wd = window.innerWidth; Ht = window.innerHeight;
    cv.width = Wd * DPR; cv.height = Ht * DPR; cv.style.width = Wd + 'px'; cv.style.height = Ht + 'px';
    const g = 10, top = 46;
    const colA = Math.round(Wd * 0.34);
    const h = Ht - top - g;
    L = {
      porthole: { x: g, y: top, w: colA - g, h: Math.round(h * 0.40) },
      radar: { x: g, y: top + Math.round(h * 0.40) + g, w: colA - g, h: h - Math.round(h * 0.40) - g },
      heat: { x: colA + g, y: top, w: Wd - colA - 2 * g, h: Math.round(h * 0.52) },
    };
    const y2 = top + Math.round(h * 0.52) + g, h2 = Ht - y2 - g, w2 = Wd - colA - 2 * g;
    L.density = { x: colA + g, y: y2, w: Math.round(w2 * 0.48), h: h2 };
    L.balance = { x: colA + g + Math.round(w2 * 0.48) + g, y: y2, w: w2 - Math.round(w2 * 0.48) - g, h: h2 };
  }
  window.addEventListener('resize', layout);
  layout();

  // ---------- Ton (WebAudio, alles synthetisch) ----------
  const S = { ac: null, burner: null, burnerGain: null };
  function audio() {
    if (S.ac) return S.ac;
    try {
      S.ac = new (window.AudioContext || window.webkitAudioContext)();
      const len = S.ac.sampleRate * 2, buf = S.ac.createBuffer(1, len, S.ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      S.noise = buf;
      const src = S.ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = S.ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7;
      S.burnerGain = S.ac.createGain(); S.burnerGain.gain.value = 0;
      src.connect(f); f.connect(S.burnerGain); S.burnerGain.connect(S.ac.destination); src.start();
    } catch (e) { S.ac = null; }
    return S.ac;
  }
  function blip(freq, dur, type, vol, slide) {
    const ac = S.ac; if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  function thud(vol, dur, freq) {
    const ac = S.ac; if (!ac || !S.noise) return;
    const src = ac.createBufferSource(); src.buffer = S.noise;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 300;
    const g = ac.createGain(), t = ac.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t, Math.random()); src.stop(t + dur);
  }

  // ---------- Fahrt starten ----------
  function startRun() {
    audio();
    G.run = K.createRun(level(), G.setup);
    G.wreck = null; G.cam = null; G.radarTop = 0; G.hist = []; G.histT = 0; G.target = null; G.predict = null;
    G.slow = 1; G.crashT = 0; G.portholeGrow = 0; G.shake = 0; G.toasts = []; G.confetti = []; G.realTime = 0; G.flash = 0;
    G.mode = 'fly'; G.eventsSeen = {};
    $('hangar').hidden = true; $('result').hidden = true;
    toast(level().title, 1.8, 'big');
    toast(level().blurb, 4.5);
  }

  function toast(text, dur, kind) { G.toasts.push({ text, t: 0, dur: dur || 2, kind }); }
  function shakePanel(name, amt) { G.panelShake[name] = Math.max(G.panelShake[name] || 0, amt); }

  // ---------- Eingabe ----------
  const inRect = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  cv.addEventListener('pointerdown', (e) => {
    audio(); if (S.ac && S.ac.state === 'suspended') S.ac.resume();
    if (G.mode !== 'fly') return;
    const x = e.clientX, y = e.clientY;
    cv.setPointerCapture(e.pointerId);
    if (inRect(L.heat, x, y)) { G.input.burnerPointer = true; G.drag = { kind: 'burner', id: e.pointerId }; return; }
    if (inRect(L.density, x, y) && unlockedCtl('vent')) { G.drag = { kind: 'vent', y0: y, id: e.pointerId }; return; }
    if (inRect(L.balance, x, y)) {
      const i = bagAt(x, y);
      if (i >= 0 && unlockedCtl('bags') && K.dropBag(G.run)) { shakePanel('balance', 6); }
      return;
    }
    if (inRect(L.radar, x, y)) { G.drag = { kind: 'target', id: e.pointerId }; setTarget(y); }
  });
  cv.addEventListener('pointermove', (e) => {
    G.mouse = { x: e.clientX, y: e.clientY };
    if (!G.drag) return;
    if (G.drag.kind === 'vent') G.input.ventDrag = clamp((e.clientY - G.drag.y0) / Math.max(60, L.density.h * 0.45), 0, 1);
    if (G.drag.kind === 'target') setTarget(e.clientY);
  });
  const release = () => {
    if (G.drag && G.drag.kind === 'burner') G.input.burnerPointer = false;
    if (G.drag && G.drag.kind === 'vent') G.input.ventDrag = 0;
    G.drag = null;
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('dblclick', (e) => { if (inRect(L.radar, e.clientX, e.clientY)) G.target = null; });

  function setTarget(py) {
    const r = radarGeom();
    G.target = clamp(r.altAt(py), 0, r.top);
  }

  window.addEventListener('keydown', (e) => {
    audio();
    if (e.code === 'Space') { G.input.burnerKey = true; e.preventDefault(); }
    if (e.code === 'KeyV' || e.code === 'ArrowDown') { G.input.ventKey = true; e.preventDefault(); }
    if (e.code === 'KeyB' && G.mode === 'fly' && unlockedCtl('bags')) K.dropBag(G.run);
    if (e.code === 'KeyR' && (G.mode === 'fly' || G.mode === 'result')) startRun();
    if ((e.code === 'KeyH' || e.code === 'Escape') && G.mode !== 'hangar') openHangar();
    if (e.code === 'Enter') {
      if (G.mode === 'hangar') startRun();
      else if (G.mode === 'result') nextOrRetry();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') G.input.burnerKey = false;
    if (e.code === 'KeyV' || e.code === 'ArrowDown') G.input.ventKey = false;
  });

  // ---------- Hauptschleife ----------
  let last = performance.now(), acc = 0;
  const DT = 1 / 60;
  function frame(now) {
    const realDt = Math.min(0.05, (now - last) / 1000); last = now;
    G.realTime += realDt;
    if (G.mode === 'fly' || G.mode === 'result') update(realDt);
    draw(realDt);
    requestAnimationFrame(frame);
  }

  function update(realDt) {
    const run = G.run;
    const burner = G.input.burnerPointer || G.input.burnerKey;
    const vent = unlockedCtl('vent') ? Math.max(G.input.ventDrag, G.input.ventKey ? 1 : 0) : 0;
    if (!run.over) {
      acc += realDt * level().timeScale;
      let n = 0;
      while (acc >= DT && n < 20) { K.step(run, { burner, vent }, DT); acc -= DT; n++; }
      G.histT += realDt;
      if (G.histT > 0.05) {
        G.histT = 0;
        G.hist.push({ t: G.realTime, T: run.state.balloon.innerTemp, Teq: run.state.derived.equilibriumTemp, burner, vent });
        if (G.hist.length > 400) G.hist.shift();
      }
      G.predictT -= realDt;
      if (G.predictT <= 0) { G.predictT = 0.12; G.predict = predict(run); }
      weatherToasts(run);
    } else {
      if (!G.wreck && run.over.type === 'crash') {
        G.wreck = W.create(run, run.over.at); G.crashT = 0; G.slow = 0.25; G.shake = 1; G.flash = 1;
        thud(0.9, 0.7, 220); blip(140, 0.5, 'sawtooth', 0.2, 40);
        for (const k of ['heat', 'density', 'balance', 'radar']) shakePanel(k, 14);
      }
      for (let i = 0; i < 2; i++) K.step(run, {}, DT * realDt * 30); // Sandsäcke fallen weiter
      if (G.wreck) {
        G.crashT += realDt;
        G.slow = lerp(G.slow, G.crashT > 0.9 ? 1 : 0.25, 0.05);
        W.step(G.wreck, realDt * G.slow);
        for (const im of G.wreck.impacts) if (im.v > 3) { thud(Math.min(0.5, im.v / 25), 0.18, 160 + Math.random() * 200); G.shake = Math.max(G.shake, Math.min(0.6, im.v / 30)); }
        G.wreck.impacts.length = 0;
        G.portholeGrow = clamp(G.portholeGrow + realDt * 1.6, 0, 1);
        if (G.crashT > 3.6 && G.mode === 'fly') showResult();
      } else if (G.mode === 'fly') {
        G.crashT += realDt;
        if (G.crashT > 1.2) showResult();
      }
    }
    // Ereignisse aus der Simulation → Ton & Effekte
    for (const e of run.log) {
      if (e.type === 'drop') { blip(500, 0.12, 'square', 0.08, 200); toast('Sandsack raus!', 1); }
      if (e.type === 'plop') thud(0.25, 0.2, 400);
      if (e.type === 'near') { blip(880, 0.1, 'triangle', 0.15); blip(1320, 0.15, 'triangle', 0.12); toast('Knapp vorbei! +150', 1.2, 'good'); }
      if (e.type === 'bump') { thud(0.4, 0.25, 260); G.shake = 0.3; toast(e.msg, 1.6); }
      if (e.type === 'win') { winFx(); }
    }
    run.log.length = 0;
    // Brennergeräusch
    if (S.burnerGain) S.burnerGain.gain.setTargetAtTime(burner && !run.over ? 0.22 : 0, S.ac.currentTime, 0.04);
    if (run.hot > 0 && !run.over && Math.floor(G.realTime * 4) !== Math.floor((G.realTime - realDt) * 4)) blip(1200, 0.06, 'square', 0.06);
    G.shake = Math.max(0, G.shake - realDt * 1.8);
    for (const k in G.panelShake) G.panelShake[k] = Math.max(0, G.panelShake[k] - realDt * 25);
    G.flash = Math.max(0, G.flash - realDt * 3);
    for (const t of G.toasts) t.t += realDt;
    G.toasts = G.toasts.filter((t) => t.t < t.dur);
    for (const c of G.confetti) { c.vy += 400 * realDt; c.x += c.vx * realDt; c.y += c.vy * realDt; c.r += c.vr * realDt; }
  }

  function weatherToasts(run) {
    const b = run.state.balloon;
    for (const [i, e] of (level().events || []).entries()) {
      if (G.eventsSeen[i] || b.x < e.x0 - 5) continue;
      G.eventsSeen[i] = true;
      if (e.type === 'rain') { toast('Regen! Die Hülle kühlt ab.', 2.2, 'cold'); shakePanel('heat', 8); }
      if (e.type === 'thermal') { toast('Thermik: warme Luft schiebt von unten.', 2.2, 'hot'); shakePanel('balance', 8); }
      if (e.type === 'sink') { toast('Fallwind! Es drückt nach unten.', 2.2, 'cold'); shakePanel('balance', 8); }
    }
  }

  // Vorschau: wohin fliegt der Ballon in den nächsten Sekunden – mit und ohne Brenner?
  function predict(run) {
    const out = {};
    for (const mode of ['on', 'off']) {
      const s = run.state;
      const ghost = {
        state: {
          time: s.time, params: JSON.parse(JSON.stringify(s.params)), balloon: Object.assign({}, s.balloon),
          controls: { burner: mode === 'on', vent: false }, derived: {}, events: [],
        },
      };
      const pts = [];
      const g = (x) => P.supportAt(run.level, x);
      for (let i = 0; i < 90; i++) {
        HB.physics.balloon.step(ghost.state, 0.25, g(ghost.state.balloon.x));
        ghost.state.events.length = 0;
        if (i % 3 === 2) pts.push({ x: ghost.state.balloon.x, h: ghost.state.balloon.altitude });
      }
      out[mode] = pts;
    }
    return out;
  }

  function showResult() {
    G.mode = 'result';
    const run = G.run, o = run.over, box = $('result');
    box.hidden = false;
    if (o.type === 'win') {
      const sc = K.score(run);
      const prev = save.best[level().id] || { stars: 0, points: 0 };
      save.best[level().id] = { stars: Math.max(prev.stars, sc.stars), points: Math.max(prev.points, sc.points) };
      save.unlocked = Math.max(save.unlocked, G.levelIdx + 2);
      persist();
      box.className = 'card win';
      box.innerHTML = `<div class="stars">${'★'.repeat(sc.stars)}<span>${'★'.repeat(3 - sc.stars)}</span></div>
        <h2>Gelandet!</h2>
        <p>${o.reason} Fahrzeit ${fmt(sc.time / level().timeScale, 1)} s · ${run.nearMisses} × knapp vorbei · ${run.setup.passengers} an Bord</p>
        <p class="pts">${sc.points} Punkte${prev.points && sc.points > prev.points ? ' – neuer Rekord!' : ''}</p>
        <div class="row">${G.levelIdx < LEVELS.length - 1 ? '<button id="b-next" class="primary">Nächstes Level ⏎</button>' : '<button id="b-next" class="primary">Alle geschafft – Hangar ⏎</button>'}
        <button id="b-retry">Nochmal (R)</button><button id="b-hangar">Hangar (H)</button></div>`;
    } else {
      box.className = 'card crash';
      const q = o.key === 'fire' ? 'Wer zu heiß fährt, fährt nicht lange.' : o.key === 'back' ? 'Rückwärts ist auch eine Richtung.' : P.quip(o.key, (Math.random() * 3) | 0);
      box.innerHTML = `<h2>${q}</h2><p>${o.reason}</p>${hintFor(o)}
        <div class="row"><button id="b-retry" class="primary">Nochmal (R)</button><button id="b-hangar">Hangar (H)</button></div>`;
    }
    const bind = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
    bind('b-next', nextOrRetry); bind('b-retry', startRun); bind('b-hangar', openHangar);
  }

  function hintFor(o) {
    const tips = {
      hard: 'Tipp: Kurz vor dem Boden die rote Kurve wieder an die gestrichelte Linie heranführen.',
      fire: 'Tipp: Über 110 °C wird es kritisch. Ein Blick auf das Wärme-Diagramm genügt.',
      drift: 'Tipp: Der Abstieg dauert. Früher mit dem Ventil anfangen.',
      water: 'Tipp: Über dem Wasser nicht absinken lassen.',
      back: 'Tipp: Im Wind-Diagramm zeigen rote Pfeile rückwärts. Dort nicht verweilen.',
    };
    const t = tips[o.key] || 'Tipp: Die gepunkteten Linien im Vorschau-Diagramm zeigen, wo du landest – mit und ohne Brenner.';
    return `<p class="tip">${t}</p>`;
  }

  function nextOrRetry() {
    if (G.run && G.run.over && G.run.over.type === 'win') {
      if (G.levelIdx < LEVELS.length - 1) { G.levelIdx++; openHangar(); } else openHangar();
    } else startRun();
  }

  function winFx() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.15), i * 110));
    for (let i = 0; i < 120; i++) G.confetti.push({ x: Wd / 2, y: Ht * 0.4, vx: (Math.random() - 0.5) * 900, vy: -300 - Math.random() * 500, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, c: ['#e4572e', '#2e86de', '#f2a541', '#2a9d5c', '#9b5de5'][i % 5] });
    setTimeout(() => { if (G.mode === 'fly') showResult(); }, 1100);
  }

  // ---------- Hangar (Vorraum) ----------
  function openHangar() {
    G.mode = 'hangar';
    $('result').hidden = true;
    const h = $('hangar'); h.hidden = false;
    if (S.burnerGain) S.burnerGain.gain.value = 0;
    if (!unlockedCtl('bags')) G.setup.bags = 0;
    renderHangar();
  }

  function renderHangar() {
    const h = $('hangar'), Lv = level();
    const levels = LEVELS.map((l, i) => {
      const locked = i >= save.unlocked && !location.hash.includes('alle');
      const b = save.best[l.id];
      return `<button class="lv ${i === G.levelIdx ? 'sel' : ''}" data-i="${i}" ${locked ? 'disabled' : ''}>${l.title}<small>${locked ? 'gesperrt' : b ? '★'.repeat(b.stars) + ' ' + b.points : '–'}</small></button>`;
    }).join('');
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, lab, sub, dis]) => `<button data-k="${key}" data-v="${v}" class="${G.setup[key] == v ? 'on' : ''}" ${dis ? 'disabled' : ''}>${lab}${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>`;
    // Vorschau aus der echten Physik
    const probe = K.createRun(Lv, G.setup);
    const eq = toC(probe.state.derived.equilibriumTemp);
    const reserve = 120 - eq;
    const heatRate = C.BURNER_POWER / (probe.state.derived.innerAirMass * C.CP_AIR) * Lv.timeScale;
    let verdict = reserve < 12 ? `<b class="bad">Zu schwer: Schweben erst bei ${fmt(eq)} °C. Kaum Reserve bis 120 °C.</b>` : reserve < 30 ? `<b class="mid">Knapp: Schweben bei ${fmt(eq)} °C, ${fmt(reserve)} °C Reserve.</b>` : `<b class="ok">Schweben bei ${fmt(eq)} °C, ${fmt(reserve)} °C Reserve.</b>`;
    if (!isFinite(eq)) verdict = '<b class="bad">Viel zu schwer – dieser Ballon hebt nie ab.</b>';
    const bagsOk = unlockedCtl('bags');
    h.innerHTML = `
      <h1>Hangar</h1>
      <div class="levels">${levels}</div>
      <div class="brief"><h2>${Lv.title}</h2><p>${Lv.blurb}</p>
        <p class="meta">Bodentemperatur ${fmt(toC(Lv.groundTemp))} °C · Wind ${Lv.wind.map((w) => fmt(w.speed, 1)).join(' / ')} m/s${Lv.gust ? ' · böig' : ''}${Lv.windDrift ? ' · Schichten wandern' : ''}</p></div>
      <div class="choices">
        <label>Hülle</label>${seg('envelope', Object.entries(K.ENVELOPES).map(([k, e]) => [k, e.label, `${e.volume} m³ · ${e.note}`]))}
        <label>An Bord</label>${seg('passengers', [1, 2, 3, 4].map((n) => [n, n + (n === 1 ? ' Person' : ' Personen'), `Punkte ×${fmt(1 + 0.25 * (n - 1), 2)}`]))}
        <label>Sandsäcke</label>${seg('bags', [0, 1, 2, 3, 4].map((n) => [n, String(n), n ? `+${n * K.BAG_KG} kg` : 'keine', !bagsOk && n > 0]))}
        ${bagsOk ? '' : '<p class="note">Sandsäcke gibt es ab Level 3.</p>'}
      </div>
      <div class="verdict">${verdict}<br><span>Brenner heizt ${fmt(heatRate, 1)} °C pro Sekunde.</span></div>
      <button id="go" class="primary big">Abheben ⏎</button>
      <p class="keys">Wärme-Diagramm gedrückt halten (oder Leertaste) = Brenner · Ventil-Griff nach unten ziehen (oder V) · Sandsack anklicken (oder B) · Vorschau anklicken = Zielhöhe · R = neu · H = Hangar</p>`;
    h.querySelectorAll('.lv').forEach((b) => (b.onclick = () => { G.levelIdx = +b.dataset.i; if (!unlockedCtl('bags')) G.setup.bags = 0; renderHangar(); }));
    h.querySelectorAll('.seg button').forEach((b) => (b.onclick = () => { const k = b.dataset.k; G.setup[k] = k === 'envelope' ? b.dataset.v : +b.dataset.v; renderHangar(); }));
    $('go').onclick = startRun;
  }

  // ---------- Zeichnen ----------
  function draw(realDt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, Wd, Ht);
    if (!G.run) { drawIdle(); return; }
    const sh = G.shake * 10;
    ctx.save();
    if (sh) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    drawTopBar();
    panel('heat', 'I · Wärme', 'gedrückt halten = Brenner', drawHeat);
    panel('density', 'II · Dichte', unlockedCtl('vent') ? 'Griff ziehen = Ventil' : 'Ventil ab Level 2', drawDensity);
    panel('balance', 'III · Waage', unlockedCtl('bags') ? 'Sandsack klicken = abwerfen' : 'Sandsäcke ab Level 3', drawBalance);
    panel('radar', 'IV · Wind & Vorschau', 'klicken = Zielhöhe', drawRadar);
    drawPorthole();
    ctx.restore();
    drawToasts();
    if (G.flash) { ctx.fillStyle = `rgba(255,255,255,${G.flash * 0.7})`; ctx.fillRect(0, 0, Wd, Ht); }
    for (const c of G.confetti) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-4, -2, 8, 4); ctx.restore(); }
  }

  function drawIdle() {
    ctx.fillStyle = COL.faint; ctx.font = '16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Diagramm-Cockpit', Wd / 2, Ht / 2);
  }

  function drawTopBar() {
    const run = G.run, b = run.state.balloon, Lv = level();
    ctx.fillStyle = COL.ink; ctx.font = '600 16px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(Lv.title, 12, 23);
    ctx.font = '14px system-ui'; ctx.fillStyle = COL.faint;
    const tReal = run.state.time / Lv.timeScale, par = Lv.par / Lv.timeScale;
    const dist = Math.max(0, Lv.goal.from - b.x);
    ctx.fillText(`Zeit ${fmt(tReal, 1)} s (Soll ${fmt(par)} s)   ·   bis zum Zielfeld ${fmt(dist)} m   ·   knapp vorbei ${run.nearMisses}   ·   Sandsäcke ${run.bags}`, 240, 23);
    ctx.textAlign = 'right';
    ctx.fillText('R neu · H Hangar', Wd - 12, 23);
    // Fortschrittsbalken
    const p = clamp((b.x - Lv.start.x) / (Lv.goal.to - Lv.start.x), 0, 1);
    ctx.fillStyle = COL.grid; ctx.fillRect(12, 40, Wd - 24, 3);
    ctx.fillStyle = COL.good; ctx.fillRect(12 + (Wd - 24) * ((Lv.goal.from - Lv.start.x) / (Lv.goal.to - Lv.start.x)), 40, (Wd - 24) * ((Lv.goal.to - Lv.goal.from) / (Lv.goal.to - Lv.start.x)), 3);
    ctx.fillStyle = COL.ink; ctx.fillRect(12 + (Wd - 24) * p - 2, 37, 4, 9);
  }

  function panel(name, title, hint, fn) {
    const r = L[name], s = G.panelShake[name] || 0;
    ctx.save();
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    ctx.fillStyle = COL.panel; ctx.strokeStyle = '#ddd6c6'; ctx.lineWidth = 1;
    roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill(); ctx.stroke();
    ctx.save(); roundRect(r.x, r.y, r.w, r.h, 10); ctx.clip();
    fn(r);
    // Störung beim Absturz
    if (G.run.over && G.run.over.type === 'crash') {
      const a = clamp(G.crashT * 0.8, 0, 0.75);
      ctx.fillStyle = `rgba(40,40,40,${a * 0.35})`; ctx.fillRect(r.x, r.y, r.w, r.h);
      for (let i = 0; i < 14 * a; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; ctx.fillRect(r.x, r.y + Math.random() * r.h, r.w, 1 + Math.random() * 3); }
    }
    ctx.restore();
    ctx.fillStyle = COL.ink; ctx.font = '600 13px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(title, r.x + 12, r.y + 9);
    ctx.fillStyle = COL.faint; ctx.font = '12px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(hint, r.x + r.w - 12, r.y + 10);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---- I. Wärme: Temperatur über Zeit, Schwebelinie, Vorhersage-Fächer ----
  function drawHeat(r) {
    const run = G.run, s = run.state, b = s.balloon, d = s.derived, Lv = level();
    const pad = { l: 46, r: 16, t: 34, b: 28 };
    const x0 = r.x + pad.l, x1 = r.x + r.w - pad.r, y0 = r.y + pad.t, y1 = r.y + r.h - pad.b;
    const xNow = lerp(x0, x1, 0.72);
    const span = 10; // s Echtzeit Rückblick
    const fut = span * (0.28 / 0.72);
    const Tmin = Math.floor(toC(Lv.groundTemp) / 10) * 10, Tmax = 125;
    const ty = (k) => lerp(y1, y0, (toC(k) - Tmin) / (Tmax - Tmin));
    const tx = (t) => xNow + ((t - G.realTime) / span) * (xNow - x0);
    // Raster
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.fillStyle = COL.faint; ctx.font = '11px system-ui'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let T = Tmin; T <= Tmax; T += 10) { const y = ty(T + 273.15); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.fillText(T + ' °C', x0 - 6, y); }
    // Gefahrenzone
    ctx.fillStyle = 'rgba(192,38,45,0.10)'; ctx.fillRect(x0, ty(393.15), x1 - x0, ty(383.15) - ty(393.15));
    ctx.fillStyle = COL.danger; ctx.textAlign = 'left'; ctx.fillText('Hülle hält nur bis 120 °C', x0 + 6, ty(388));
    ctx.fillRect(x0, ty(393.15), x1 - x0, 2);
    // Zukunft schattieren
    ctx.fillStyle = 'rgba(0,0,0,0.025)'; ctx.fillRect(xNow, y0, x1 - xNow, y1 - y0);
    ctx.strokeStyle = '#c9c2b2'; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(xNow, y0); ctx.lineTo(xNow, y1); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COL.faint; ctx.textAlign = 'center'; ctx.fillText('jetzt', xNow, y1 + 12); ctx.fillText('in 4 s', x1 - 20, y1 + 12);
    // Brennerstreifen unten
    const H = G.hist.filter((p) => p.t > G.realTime - span);
    for (const p of H) if (p.burner) { ctx.fillStyle = 'rgba(242,165,65,0.55)'; ctx.fillRect(tx(p.t), y1 - 6, 4, 6); }
    for (const p of H) if (p.vent) { ctx.fillStyle = 'rgba(46,134,222,0.55)'; ctx.fillRect(tx(p.t), y1 - 12, 4, 5); }
    if (H.length > 1) {
      // Fläche zwischen Kurve und Schwebelinie: rot = steigt, blau = sinkt
      for (let i = 1; i < H.length; i++) {
        const a = H[i - 1], c = H[i];
        const up = c.T > c.Teq;
        ctx.fillStyle = up ? COL.hotSoft : COL.coldSoft;
        ctx.beginPath(); ctx.moveTo(tx(a.t), ty(a.T)); ctx.lineTo(tx(c.t), ty(c.T)); ctx.lineTo(tx(c.t), ty(Math.min(c.Teq, 400))); ctx.lineTo(tx(a.t), ty(Math.min(a.Teq, 400))); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.beginPath();
      H.forEach((p, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, tx(p.t), ty(Math.min(p.Teq, 400)))); ctx.lineTo(x1, ty(Math.min(d.equilibriumTemp, 400))); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = COL.hot; ctx.lineWidth = 3.5; ctx.beginPath();
      H.forEach((p, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, tx(p.t), ty(p.T))); ctx.stroke();
    }
    // Vorhersage-Fächer: Brenner an / aus
    const heating = C.BURNER_POWER / (d.innerAirMass * C.CP_AIR);
    const loss = C.ENVELOPE_LOSS;
    const fan = (on) => {
      ctx.beginPath(); let T = b.innerTemp;
      for (let i = 0; i <= 20; i++) {
        const tt = (i / 20) * fut;
        ctx[i ? 'lineTo' : 'moveTo'](tx(G.realTime + tt), ty(Math.min(T, 393.15)));
        const dts = (fut / 20) * Lv.timeScale;
        T += ((on ? heating : 0) - loss * (T - d.outsideTemp) - run.rain * (T - d.outsideTemp)) * dts;
      }
      ctx.stroke();
    };
    ctx.lineWidth = 2; ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(242,165,65,0.9)'; fan(true);
    ctx.strokeStyle = 'rgba(46,134,222,0.8)'; fan(false);
    ctx.setLineDash([]);
    // Ziel-Linie aus der Zielhöhe
    if (G.target != null) {
      const Tt = K.equilibriumAt(run, G.target);
      if (isFinite(Tt)) {
        ctx.strokeStyle = '#9b5de5'; ctx.lineWidth = 2; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(x0, ty(Tt)); ctx.lineTo(x1, ty(Tt)); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#9b5de5'; ctx.textAlign = 'right'; ctx.font = '600 12px system-ui';
        ctx.fillText(`Schweben auf ${fmt(G.target)} m: ${fmt(toC(Tt))} °C`, x1 - 6, ty(Tt) - 9);
      }
    }
    // Kopf der Kurve
    const hy = ty(b.innerTemp);
    ctx.fillStyle = COL.hot; ctx.beginPath(); ctx.arc(xNow, hy, 6, 0, 7); ctx.fill();
    if (G.input.burnerPointer || G.input.burnerKey) drawFlame(xNow, hy - 8, 1 + Math.random() * 0.4);
    // Werte
    const up = b.innerTemp > d.equilibriumTemp;
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    const ry = y1 - 16;
    ctx.font = '700 34px system-ui'; ctx.fillStyle = COL.hot;
    ctx.fillText(`${fmt(toC(b.innerTemp))} °C`, x0 + 10, ry - 40);
    ctx.font = '13px system-ui'; ctx.fillStyle = COL.ink;
    ctx.fillText(`innen · schweben bei ${isFinite(d.equilibriumTemp) ? fmt(toC(d.equilibriumTemp)) + ' °C' : '–'} (gestrichelt) · außen ${fmt(toC(d.outsideTemp))} °C`, x0 + 12, ry - 20);
    ctx.font = '700 15px system-ui'; ctx.fillStyle = b.onGround && !up ? COL.faint : up ? COL.hot : COL.cold;
    ctx.fillText(b.onGround && !up ? '■ zu kalt zum Abheben – heizen!' : up ? '▲ wärmer als nötig → steigt' : '▼ kälter als nötig → sinkt', x0 + 12, ry);
    if (run.hot > 0) {
      const f = run.hot / K.FIRE_AFTER;
      ctx.fillStyle = COL.danger; ctx.font = '700 18px system-ui'; ctx.textAlign = 'center';
      if (Math.sin(G.realTime * 20) > 0) ctx.fillText('HÜLLE GLÜHT – LOSLASSEN!', (x0 + x1) / 2, y0 + 50);
      ctx.fillRect((x0 + x1) / 2 - 80, y0 + 66, 160 * f, 6);
    }
    if (run.rain) { ctx.fillStyle = COL.cold; ctx.font = '600 13px system-ui'; ctx.textAlign = 'right'; ctx.fillText('Regen kühlt!', x1 - 4, y0 + 4); drawRain(r); }
  }

  function drawFlame(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#f2a541'; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-6, -14, 0, -24); ctx.quadraticCurveTo(6, -14, 7, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.quadraticCurveTo(-2, -8, 0, -13); ctx.quadraticCurveTo(2, -8, 3, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawRain(r) {
    ctx.strokeStyle = 'rgba(46,134,222,0.25)'; ctx.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const x = r.x + ((i * 97 + G.realTime * 300) % r.w), y = r.y + ((i * 53 + G.realTime * 600) % r.h);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 10); ctx.stroke();
    }
  }

  // ---- II. Dichte: Teilchen in zwei Kästen, Ventil-Griff ----
  function drawDensity(r) {
    const run = G.run, d = run.state.derived, b = run.state.balloon;
    const top = r.y + 38, bot = r.y + r.h - 54;
    const bw = Math.min(r.w * 0.3, 140), gap = r.w * 0.08;
    const bx1 = r.x + r.w / 2 - gap / 2 - bw, bx2 = r.x + r.w / 2 + gap / 2;
    const box = (x, label, rho, T, list, col, soft) => {
      ctx.fillStyle = soft; ctx.fillRect(x, top, bw, bot - top);
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(x, top, bw, bot - top);
      const n = Math.round(clamp((rho - 0.55) * 120, 4, list.length));
      const speed = Math.sqrt(T / 288) * 0.25;
      ctx.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const p = list[i];
        p.x += p.vx * speed * 0.02; p.y += p.vy * speed * 0.02;
        if (p.x < 0 || p.x > 1) p.vx *= -1; if (p.y < 0 || p.y > 1) p.vy *= -1;
        p.x = clamp(p.x, 0, 1); p.y = clamp(p.y, 0, 1);
        ctx.beginPath(); ctx.arc(x + 5 + p.x * (bw - 10), top + 5 + p.y * (bot - top - 10), 3, 0, 7); ctx.fill();
      }
      ctx.fillStyle = COL.ink; ctx.font = '600 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(label, x + bw / 2, bot + 6);
      ctx.font = '12px system-ui'; ctx.fillStyle = COL.faint;
      ctx.fillText(`${fmt(rho * 1000)} g pro m³`, x + bw / 2, bot + 22);
    };
    box(bx1, `Außenluft ${fmt(toC(d.outsideTemp))} °C`, d.rhoOut, d.outsideTemp, G.particles.out, COL.cold, COL.coldSoft);
    box(bx2, `In der Hülle ${fmt(toC(b.innerTemp))} °C`, d.rhoIn, b.innerTemp, G.particles.in, COL.hot, COL.hotSoft);
    // Unterschied
    const diff = (d.rhoOut - d.rhoIn) * 1000;
    ctx.fillStyle = COL.ink; ctx.font = '600 12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('−' + fmt(diff), r.x + r.w / 2, (top + bot) / 2 - 8);
    ctx.font = '11px system-ui'; ctx.fillStyle = COL.faint; ctx.fillText('g/m³', r.x + r.w / 2, (top + bot) / 2 + 8);
    // Ventil-Griff am inneren Kasten
    const vent = Math.max(G.input.ventDrag, G.input.ventKey ? 1 : 0);
    const enabled = unlockedCtl('vent');
    const gx = bx2 + bw + Math.min(26, (r.x + r.w - bx2 - bw) / 2), gy0 = top - 6, gy = top + 30 + vent * (bot - top - 50);
    ctx.strokeStyle = enabled ? COL.ink : '#ccc'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(bx2 + bw - 10, top); ctx.lineTo(gx, gy0); ctx.lineTo(gx, gy); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = enabled ? (vent > 0 ? COL.cold : '#fff') : '#eee'; ctx.strokeStyle = enabled ? COL.cold : '#ccc'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gx, gy + 10, 11, 0, 7); ctx.fill(); ctx.stroke();
    if (vent > 0) {
      ctx.fillStyle = COL.cold; ctx.font = '700 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(`Ventil ${fmt(vent * 100)} %`, bx2 + bw / 2, top - 12);
      // warme Luft entweicht oben
      for (let i = 0; i < 5; i++) { const t = (G.realTime * 2 + i / 5) % 1; ctx.fillStyle = `rgba(228,87,46,${1 - t})`; ctx.beginPath(); ctx.arc(bx2 + bw * (0.3 + 0.1 * i), top - t * 24, 3, 0, 7); ctx.fill(); }
    } else if (enabled && G.realTime % 4 < 2 && G.levelIdx === 1) {
      ctx.fillStyle = COL.cold; ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('↓ ziehen', gx, gy + 34);
    }
  }

  // ---- III. Waage: Auftrieb gegen Last, Sandsäcke, Steiggeschwindigkeit ----
  function bagRects() {
    const r = L.balance, g = balanceGeom();
    const out = [];
    for (let i = 0; i < G.run.bags; i++) out.push({ x: g.rx - 34 + (i % 2) * 24 + 26, y: g.ry - 18 - Math.floor(i / 2) * 18 - 30, w: 22, h: 16 });
    return out;
  }
  function balanceGeom() {
    const r = L.balance, run = G.run, d = run.state.derived;
    const cx = r.x + r.w / 2, cy = r.y + 60 + (r.h - 140) * 0.35;
    const arm = Math.min(r.w * 0.36, 160);
    const ang = clamp(-d.netKg / 120, -1, 1) * 0.35; // + = rechts (Last) unten
    const rx = cx + Math.cos(ang) * arm, ry = cy + Math.sin(ang) * arm + 46;
    const lx = cx - Math.cos(ang) * arm, ly = cy - Math.sin(ang) * arm + 46;
    return { cx, cy, arm, ang, rx, ry, lx, ly };
  }
  function bagAt(x, y) { return bagRects().findIndex((q) => x >= q.x - 4 && x <= q.x + q.w + 4 && y >= q.y - 4 && y <= q.y + q.h + 4); }

  function drawBalance(r) {
    const run = G.run, d = run.state.derived, b = run.state.balloon;
    const g = balanceGeom();
    // Ständer
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(g.cx, g.cy); ctx.lineTo(g.cx, g.cy + 70); ctx.moveTo(g.cx - 30, g.cy + 70); ctx.lineTo(g.cx + 30, g.cy + 70); ctx.stroke();
    // Balken
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(g.lx, g.ly - 46); ctx.lineTo(g.rx, g.ry - 46); ctx.stroke();
    ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(g.cx, g.cy, 5, 0, 7); ctx.fill();
    const pan = (x, y, col) => {
      ctx.strokeStyle = COL.faint; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y - 46); ctx.lineTo(x - 30, y); ctx.moveTo(x, y - 46); ctx.lineTo(x + 30, y); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 34, y); ctx.quadraticCurveTo(x, y + 12, x + 34, y); ctx.stroke();
    };
    pan(g.lx, g.ly, COL.hot); pan(g.rx, g.ry, COL.ink);
    // Links: was die Hülle trägt (Pfeil nach oben, Größe ∝ kg)
    ctx.fillStyle = COL.hot; ctx.font = '700 15px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(`${fmt(d.liftKg)} kg`, g.lx, g.ly - 4);
    ctx.font = '12px system-ui'; ctx.textBaseline = 'top'; ctx.fillText('Hülle trägt', g.lx, g.ly + 10);
    // Rechts: Last mit Personen und Sandsäcken
    ctx.fillStyle = COL.ink; ctx.font = '700 15px system-ui'; ctx.textBaseline = 'top';
    ctx.fillText(`${fmt(d.mass)} kg`, g.rx, g.ry + 10);
    ctx.font = '12px system-ui'; ctx.fillText('Last', g.rx, g.ry + 28);
    for (let i = 0; i < run.setup.passengers; i++) stick(g.rx - 22 + i * 14, g.ry - 2, 0.7, ['#d1495b', '#00798c', '#edae49', '#66a182'][i]);
    const bags = bagRects(), hover = G.mouse ? bagAt(G.mouse.x, G.mouse.y) : -1;
    bags.forEach((q, i) => {
      ctx.fillStyle = i === hover && unlockedCtl('bags') ? '#e3c27a' : '#c9a35a'; ctx.strokeStyle = '#7a5a20'; ctx.lineWidth = 1.5;
      roundRect(q.x, q.y, q.w, q.h, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a5a20'; ctx.font = '9px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('40', q.x + q.w / 2, q.y + q.h / 2);
    });
    // Ergebnis
    const net = d.netKg;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = '700 14px system-ui';
    ctx.fillStyle = net > 0 ? COL.hot : COL.cold;
    ctx.fillText(b.onGround && net <= 0 ? 'steht am Boden' : net > 0 ? `${fmt(net)} kg zu leicht → Auftrieb` : `${fmt(-net)} kg zu schwer → zieht runter`, g.cx, g.cy + 76);
    // Steigmesser
    const vy = b.vy, mx0 = r.x + 24, mx1 = r.x + r.w - 24, my = r.y + r.h - 26;
    const mxz = (v) => lerp(mx0, mx1, (clamp(v, -4, 4) + 4) / 8);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx0, my); ctx.lineTo(mx1, my); ctx.stroke();
    ctx.strokeStyle = 'rgba(192,38,45,0.35)'; ctx.beginPath(); ctx.moveTo(mx0, my); ctx.lineTo(mxz(-K.HARD), my); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.strokeStyle = vy > 0 ? COL.hot : COL.cold; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(mxz(0), my); ctx.lineTo(mxz(vy), my); ctx.stroke();
    ctx.fillStyle = COL.ink; ctx.fillRect(mxz(0) - 1, my - 9, 2, 18);
    ctx.font = '12px system-ui'; ctx.textBaseline = 'bottom'; ctx.textAlign = 'center';
    ctx.fillText(`${vy >= 0 ? 'steigt' : 'sinkt'} ${fmt(Math.abs(vy), 1)} m/s`, mxz(vy), my - 8);
    ctx.fillStyle = COL.danger; ctx.textAlign = 'left'; ctx.fillText('Bruchlandung', mx0, my - 8);
  }
  function stick(x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -30, 5, 0, 7); ctx.moveTo(0, -25); ctx.lineTo(0, -12); ctx.lineTo(-5, 0); ctx.moveTo(0, -12); ctx.lineTo(5, 0); ctx.moveTo(-7, -20); ctx.lineTo(7, -20); ctx.stroke();
    ctx.restore();
  }

  // ---- IV. Wind über Höhe + Vorschau der Strecke ----
  function radarGeom() {
    const r = L.radar, Lv = level();
    const y0 = r.y + 34, y1 = r.y + r.h - 22;
    const windW = r.w * 0.30;
    const ax = r.x + 34, mapX0 = ax + windW + 10, mapX1 = r.x + r.w - 10;
    const alt = G.run ? G.run.state.balloon.altitude + 40 : 0;
    G.radarTop = Math.max(Lv.viewTop, alt, (G.radarTop || 0) * 0.995);
    const top = Math.ceil(G.radarTop / 20) * 20;
    const yh = (h) => lerp(y1, y0, h / top);
    const altAt = (py) => ((y1 - py) / (y1 - y0)) * top;
    return { r, y0, y1, ax, windW, mapX0, mapX1, yh, altAt, top };
  }
  function drawRadar() {
    const run = G.run, s = run.state, b = s.balloon, Lv = level(), g = radarGeom();
    const { y0, y1, ax, windW, mapX0, mapX1, yh, top } = g;
    // Höhenachse
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.fillStyle = COL.faint; ctx.font = '11px system-ui'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let h = 0; h <= top; h += 20) { const y = yh(h); ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(mapX1, y); ctx.stroke(); ctx.fillText(h + ' m', ax - 4, y); }
    // Windprofil
    const midW = ax + windW / 2;
    ctx.strokeStyle = '#c9c2b2'; ctx.beginPath(); ctx.moveTo(midW, y0); ctx.lineTo(midW, y1); ctx.stroke();
    const maxS = 9;
    for (let h = 4; h < top; h += 8) {
      const w = A.windAt(0, h, s.params.windLayers), y = yh(h);
      const len = (w / maxS) * (windW / 2 - 6);
      ctx.strokeStyle = w >= 0 ? COL.good : COL.danger; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(midW, y); ctx.lineTo(midW + len, y); ctx.stroke();
      const dir = Math.sign(len) || 1;
      ctx.beginPath(); ctx.moveTo(midW + len, y); ctx.lineTo(midW + len - dir * 5, y - 3); ctx.lineTo(midW + len - dir * 5, y + 3); ctx.closePath(); ctx.fillStyle = ctx.strokeStyle; ctx.fill();
    }
    ctx.fillStyle = COL.faint; ctx.textAlign = 'center'; ctx.font = '11px system-ui'; ctx.fillText('Wind', midW, y1 + 12);
    // Karte voraus
    const xs0 = b.x - 40, xs1 = b.x + 280;
    const mx = (x) => lerp(mapX0, mapX1, (x - xs0) / (xs1 - xs0));
    ctx.save(); ctx.beginPath(); ctx.rect(mapX0, y0, mapX1 - mapX0, y1 - y0); ctx.clip();
    // Ziel
    ctx.fillStyle = 'rgba(42,157,92,0.18)'; ctx.fillRect(mx(Lv.goal.from), y0, mx(Lv.goal.to) - mx(Lv.goal.from), y1 - y0);
    // Boden
    ctx.fillStyle = '#b8c99a'; ctx.beginPath(); ctx.moveTo(mapX0, y1);
    for (let x = xs0; x <= xs1; x += 4) ctx.lineTo(mx(x), yh(P.groundAt(Lv, x)));
    ctx.lineTo(mapX1, y1); ctx.closePath(); ctx.fill();
    for (const w of Lv.water || []) { ctx.fillStyle = '#7fb8e6'; ctx.fillRect(mx(w.from), yh(w.level) - 3, mx(w.to) - mx(w.from), 4); }
    // Hindernisse als Silhouetten
    const { rects, segs } = P.shapes(Lv);
    ctx.fillStyle = '#4a4f5a';
    for (const R of rects) if (R.x1 > xs0 && R.x0 < xs1) ctx.fillRect(mx(R.x0), yh(R.y1), Math.max(2, mx(R.x1) - mx(R.x0)), yh(R.y0) - yh(R.y1));
    ctx.strokeStyle = '#4a4f5a'; ctx.lineWidth = 2;
    for (const S2 of segs) { ctx.beginPath(); ctx.moveTo(mx(S2.ax), yh(S2.ay)); ctx.lineTo(mx(S2.bx), yh(S2.by)); ctx.stroke(); }
    // Vorschau-Linien
    if (G.predict && !run.over) {
      const line = (pts, col) => {
        ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([2, 5]); ctx.beginPath();
        ctx.moveTo(mx(b.x), yh(b.altitude + 13 * run.scale));
        for (const p of pts) ctx.lineTo(mx(p.x), yh(p.h + 13 * run.scale));
        ctx.stroke(); ctx.setLineDash([]);
      };
      line(G.predict.off, 'rgba(46,134,222,0.9)');
      line(G.predict.on, 'rgba(242,165,65,0.95)');
    }
    // Ballon (maßstäblich)
    const k = run.scale, bx = mx(b.x), sc = (mapX1 - mapX0) / (xs1 - xs0);
    ctx.fillStyle = COL.hot; ctx.beginPath(); ctx.ellipse(bx, yh(b.altitude + 16.5 * k), 8.6 * k * sc, 9.5 * k * (y1 - y0) / top, 0, 0, 7); ctx.fill();
    ctx.fillStyle = COL.ink; ctx.fillRect(bx - 2, yh(b.altitude) - 4, 4, 4);
    ctx.restore();
    // Zielhöhe
    if (G.target != null) {
      ctx.strokeStyle = '#9b5de5'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(ax, yh(G.target)); ctx.lineTo(mapX1, yh(G.target)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#9b5de5'; ctx.font = '600 11px system-ui'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      ctx.fillText(`Zielhöhe ${fmt(G.target)} m`, mapX1 - 4, yh(G.target) - 2);
    }
    // Höhenmarke am Windprofil
    ctx.fillStyle = COL.ink; ctx.beginPath(); const ya = yh(b.altitude + 13 * run.scale);
    ctx.moveTo(ax - 2, ya); ctx.lineTo(ax + 8, ya - 5); ctx.lineTo(ax + 8, ya + 5); ctx.closePath(); ctx.fill();
    ctx.font = '600 12px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${fmt(b.altitude)} m`, ax + 10, ya);
    ctx.fillStyle = COL.faint; ctx.font = '11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('voraus  ·  orange = mit Brenner, blau = ohne', (mapX0 + mapX1) / 2, y1 + 4);
  }

  // ---- Fenster nach draußen (klein; beim Absturz groß) ----
  function drawPorthole() {
    const run = G.run, Lv = level();
    const small = L.porthole, big = { x: 10, y: 46, w: Wd - 20, h: Ht - 56 };
    const e = easeOut(G.portholeGrow);
    const r = { x: lerp(small.x, big.x, e), y: lerp(small.y, big.y, e), w: lerp(small.w, big.w, e), h: lerp(small.h, big.h, e) };
    ctx.save();
    roundRect(r.x, r.y, r.w, r.h, 12); ctx.clip();
    const b = run.state.balloon;
    let cxw = b.x, cyw = b.altitude + 13, scale = r.h / 95;
    if (G.wreck) {
      const bb = W.bounds(G.wreck), gc = P.groundAt(Lv, bb.x);
      const want = clamp(Math.min(r.h / (Math.max(bb.h, bb.y - gc) + 24), r.w / (bb.w + 30)), r.h / 140, r.h / 45);
      G.cam = G.cam || { x: b.x, y: b.altitude + 13, s: scale };
      G.cam.x = lerp(G.cam.x, bb.x, 0.08); G.cam.y = lerp(G.cam.y, Math.min(bb.y, gc + 0.42 * r.h / want), 0.08); G.cam.s = lerp(G.cam.s, want, 0.05);
      cxw = lerp(b.x, G.cam.x, e); cyw = lerp(b.altitude + 13, G.cam.y, e); scale = lerp(r.h / 95, G.cam.s, e);
    }
    const wx = (x) => r.x + r.w / 2 + (x - cxw) * scale;
    const wy = (y) => r.y + r.h * 0.55 - (y - cyw) * scale;
    // Himmel
    const sky = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    sky.addColorStop(0, run.rain ? '#8aa0b5' : COL.sky1); sky.addColorStop(1, COL.sky2);
    ctx.fillStyle = sky; ctx.fillRect(r.x, r.y, r.w, r.h);
    // ferne Hügel (Parallaxe)
    ctx.fillStyle = '#c4dcc0';
    ctx.beginPath(); ctx.moveTo(r.x, r.y + r.h);
    for (let px = 0; px <= r.w; px += 8) { const X = cxw * 0.3 + (px - r.w / 2) / scale; ctx.lineTo(r.x + px, wy(cyw * 0.6 - 20 + 18 * Math.sin(X / 37) + 9 * Math.sin(X / 13)) ); }
    ctx.lineTo(r.x + r.w, r.y + r.h); ctx.closePath(); ctx.fill();
    // Windschlieren
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    for (const q of G.windSeed) {
      const h = cyw + (q.y - 0.5) * (r.h / scale);
      const w = A.windAt(0, h, run.state.params.windLayers);
      const X = ((q.x * r.w + G.realTime * w * scale * Lv.timeScale * 0.5) % r.w + r.w) % r.w;
      ctx.beginPath(); ctx.moveTo(r.x + X, wy(h)); ctx.lineTo(r.x + X - Math.sign(w || 1) * (6 + Math.abs(w) * 3) * q.l, wy(h)); ctx.stroke();
    }
    // Zielfeld
    const gy = wy(P.groundAt(Lv, Lv.goal.from));
    ctx.fillStyle = 'rgba(42,157,92,0.35)'; ctx.fillRect(wx(Lv.goal.from), gy - 4, wx(Lv.goal.to) - wx(Lv.goal.from), 6);
    flag(wx(Lv.goal.from), gy, scale); flag(wx(Lv.goal.to), gy, scale);
    // Boden
    ctx.fillStyle = COL.grass; ctx.beginPath(); ctx.moveTo(r.x, r.y + r.h);
    for (let px = 0; px <= r.w; px += 3) { const X = cxw + (px - r.w / 2) / scale; ctx.lineTo(r.x + px, wy(P.groundAt(Lv, X))); }
    ctx.lineTo(r.x + r.w, r.y + r.h); ctx.closePath(); ctx.fill();
    for (const w of Lv.water || []) { ctx.fillStyle = '#5fa8e0'; ctx.fillRect(wx(w.from), wy(w.level + 0.5), wx(w.to) - wx(w.from), r.y + r.h - wy(w.level + 0.5)); }
    // Hindernisse
    for (const o of Lv.obstacles) drawObstacle(o, wx, wy, scale);
    // Sandsäcke
    for (const d of run.dropped) { ctx.save(); ctx.translate(wx(d.x), wy(d.alt + 0.4)); ctx.rotate(d.rot); ctx.fillStyle = '#c9a35a'; ctx.fillRect(-0.5 * scale, -0.4 * scale, scale, 0.8 * scale); ctx.restore(); }
    // Ballon oder Wrack
    if (G.wreck) drawWreck(G.wreck, wx, wy, scale);
    else drawBalloon(run, wx, wy, scale);
    if (run.rain) drawRain(r);
    ctx.restore();
    ctx.strokeStyle = '#ddd6c6'; ctx.lineWidth = 1; roundRect(r.x, r.y, r.w, r.h, 12); ctx.stroke();
    if (e < 0.1) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '600 12px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('Fenster', r.x + 10, r.y + 8); }
  }
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function flag(x, y, s) {
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 8 * s); ctx.stroke();
    ctx.fillStyle = COL.good; ctx.beginPath(); ctx.moveTo(x, y - 8 * s); ctx.lineTo(x + 4 * s, y - 7 * s); ctx.lineTo(x, y - 6 * s); ctx.fill();
  }

  function drawObstacle(o, wx, wy, s) {
    const Lv = level();
    if (o.type === 'tree') {
      const b = o.onTerrain ? P.groundAt(Lv, o.x) : 0;
      ctx.fillStyle = '#6b4f2a'; ctx.fillRect(wx(o.x) - 0.6 * s, wy(b + o.h * 0.4), 1.2 * s, o.h * 0.4 * s);
      ctx.fillStyle = '#3f7d3a'; ctx.beginPath(); ctx.ellipse(wx(o.x), wy(b + o.h * 0.65), o.h * 0.3 * s, o.h * 0.35 * s, 0, 0, 7); ctx.fill();
    } else if (o.type === 'house') {
      ctx.fillStyle = '#e8d9b5'; ctx.fillRect(wx(o.x - o.w / 2), wy(o.h), o.w * s, o.h * s);
      ctx.fillStyle = '#b5523b'; ctx.beginPath(); ctx.moveTo(wx(o.x - o.w / 2 - 1), wy(o.h)); ctx.lineTo(wx(o.x), wy(o.h + o.w * 0.35)); ctx.lineTo(wx(o.x + o.w / 2 + 1), wy(o.h)); ctx.fill();
    } else if (o.type === 'chimney') {
      ctx.fillStyle = '#a0522d'; ctx.fillRect(wx(o.x - o.w / 2), wy(o.h), o.w * s, o.h * s);
      ctx.fillStyle = 'rgba(120,120,120,0.35)';
      for (let i = 0; i < 4; i++) { const t = (G.realTime * 0.4 + i / 4) % 1; ctx.beginPath(); ctx.arc(wx(o.x + t * 25), wy(o.h + 3 + t * 14), (2 + t * 5) * s, 0, 7); ctx.fill(); }
    } else if (o.type === 'church') {
      ctx.fillStyle = '#ddd'; ctx.fillRect(wx(o.x - o.w / 2), wy(o.h), o.w * s, o.h * s);
      ctx.fillStyle = '#5b6770'; ctx.beginPath(); ctx.moveTo(wx(o.x - 2.5), wy(o.h)); ctx.lineTo(wx(o.x), wy(o.spire)); ctx.lineTo(wx(o.x + 2.5), wy(o.h)); ctx.fill();
    } else if (o.type === 'powerline') {
      ctx.strokeStyle = '#555'; ctx.lineWidth = Math.max(2, 0.8 * s);
      for (const px of [o.x1, o.x2]) { ctx.beginPath(); ctx.moveTo(wx(px), wy(0)); ctx.lineTo(wx(px), wy(o.h + 2)); ctx.stroke(); }
      ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const t = i / 20; ctx[i ? 'lineTo' : 'moveTo'](wx(o.x1 + (o.x2 - o.x1) * t), wy(o.h - o.sag * 4 * t * (1 - t))); }
      ctx.stroke();
    } else if (o.type === 'tower') {
      ctx.fillStyle = '#7d8a99'; ctx.fillRect(wx(o.x - o.w / 2), wy(o.h), o.w * s, o.h * s);
      ctx.fillStyle = '#cfe3f3';
      for (let y = 4; y < o.h - 2; y += 4) for (let x = -o.w / 2 + 2; x < o.w / 2 - 2; x += 4) ctx.fillRect(wx(o.x + x), wy(y + 2), 2 * s, 2 * s);
    } else if (o.type === 'crane') {
      ctx.strokeStyle = '#e0a526'; ctx.lineWidth = Math.max(2, 1.2 * s);
      ctx.beginPath(); ctx.moveTo(wx(o.x), wy(0)); ctx.lineTo(wx(o.x), wy(o.h + 4)); ctx.moveTo(wx(o.x - o.back), wy(o.h + 1)); ctx.lineTo(wx(o.x + o.reach), wy(o.h + 1)); ctx.stroke();
      const hx = o.x + o.reach * 0.75; ctx.strokeStyle = '#333'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(wx(hx), wy(o.h)); ctx.lineTo(wx(hx), wy(o.h - o.hook)); ctx.stroke();
      ctx.fillStyle = '#333'; ctx.fillRect(wx(hx) - 3, wy(o.h - o.hook), 6, 4);
    } else if (o.type === 'viaduct') {
      ctx.fillStyle = 'rgba(120,110,100,0.3)';
      for (let px = o.x1; px <= o.x2; px += 25) ctx.fillRect(wx(px - 2), wy(o.deck), 4 * s, o.deck * s);
      ctx.fillStyle = '#8a7f72'; ctx.fillRect(wx(o.x1 - o.pierW / 2), wy(o.deck + o.thickness), (o.x2 - o.x1 + o.pierW) * s, o.thickness * s);
    }
  }

  function drawBalloon(run, wx, wy, s) {
    const b = run.state.balloon, k = run.scale;
    const X = wx(b.x), Y = (dy) => wy(b.altitude + dy * k);
    const sway = Math.sin(G.realTime * 1.3) * 0.03 + clamp(b.vx - run.state.derived.wind, -2, 2) * 0.02;
    ctx.save(); ctx.translate(X, Y(0)); ctx.rotate(sway); ctx.translate(-X, -Y(0));
    // Seile
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X - 0.8 * s, Y(1.1)); ctx.lineTo(X - 4 * k * s, Y(7.5)); ctx.moveTo(X + 0.8 * s, Y(1.1)); ctx.lineTo(X + 4 * k * s, Y(7.5)); ctx.stroke();
    // Hülle mit Streifen
    const R = 8.8 * k * s;
    ctx.save();
    ctx.beginPath(); ctx.arc(X, Y(16.5), R, Math.PI * 0.82, Math.PI * 2.18); ctx.lineTo(X + 4 * k * s, Y(7.3)); ctx.lineTo(X - 4 * k * s, Y(7.3)); ctx.closePath();
    const heat = clamp((b.innerTemp - 300) / 90, 0, 1);
    ctx.fillStyle = `rgb(${Math.round(lerp(90, 230, heat))},${Math.round(lerp(130, 80, heat))},${Math.round(lerp(220, 50, heat))})`; ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = -2; i <= 2; i += 2) ctx.fillRect(X + i * R * 0.3 - R * 0.1, Y(26), R * 0.2, 20 * k * s);
    ctx.restore();
    // Ventil oben
    const vent = Math.max(G.input.ventDrag, G.input.ventKey ? 1 : 0);
    if (vent > 0 && unlockedCtl('vent')) { ctx.fillStyle = COL.sky1; ctx.beginPath(); ctx.ellipse(X, Y(25.2), R * 0.35 * vent, 2 + 3 * vent, 0, 0, 7); ctx.fill(); }
    // Korb
    ctx.fillStyle = '#8b5a2b'; ctx.fillRect(X - 0.85 * s, Y(1.1), 1.7 * s, 1.1 * s);
    for (let i = 0; i < run.setup.passengers; i++) { ctx.fillStyle = ['#d1495b', '#00798c', '#edae49', '#66a182'][i]; ctx.beginPath(); ctx.arc(X - 0.5 * s + i * 0.35 * s, Y(1.45), 0.22 * s, 0, 7); ctx.fill(); }
    if (G.input.burnerPointer || G.input.burnerKey) drawFlame(X, Y(3.2), s * 0.12 * (1 + Math.random() * 0.4));
    ctx.restore();
  }

  function drawWreck(w, wx, wy, s) {
    const p = w.pts;
    // Hülle als Fläche
    ctx.beginPath();
    w.ring.forEach((i, j) => (j ? ctx.lineTo : ctx.moveTo).call(ctx, wx(p[i].x), wy(p[i].y)));
    ctx.closePath();
    ctx.fillStyle = w.fire ? '#5a3a30' : '#d8643f'; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#7a2f1a'; ctx.lineWidth = 1.5; ctx.stroke();
    for (const c of w.cons) {
      if (c.kind !== 'rope') continue;
      ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx(p[c.a].x), wy(p[c.a].y)); ctx.lineTo(wx(p[c.b].x), wy(p[c.b].y)); ctx.stroke();
    }
    // Korb
    ctx.fillStyle = '#8b5a2b'; ctx.beginPath();
    w.basket.forEach((i, j) => (j ? ctx.lineTo : ctx.moveTo).call(ctx, wx(p[i].x), wy(p[i].y))); ctx.closePath(); ctx.fill();
    // Leute
    for (const [mi, m] of w.people.entries()) {
      ctx.strokeStyle = m.color; ctx.lineWidth = Math.max(3, 0.3 * s); ctx.lineCap = 'round';
      const L2 = (a, b) => { ctx.beginPath(); ctx.moveTo(wx(p[a].x), wy(p[a].y)); ctx.lineTo(wx(p[b].x), wy(p[b].y)); ctx.stroke(); };
      L2(m.neck, m.hip); L2(m.neck, m.hl); L2(m.neck, m.hr); L2(m.hip, m.fl); L2(m.hip, m.fr);
      ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(wx(p[m.head].x), wy(p[m.head].y), Math.max(4, 0.42 * s), 0, 7); ctx.fill();
      if (w.t < 2.2) { ctx.fillStyle = COL.ink; ctx.font = `700 ${Math.round(clamp(s * 0.9, 11, 22))}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(m.shout, wx(p[m.head].x) + (mi % 2 ? 30 : -30), wy(p[m.head].y) - 14 - mi * 15); }
    }
    ctx.lineCap = 'butt';
    for (const q of w.puffs) {
      const a = 1 - q.t / 1.2;
      ctx.fillStyle = q.kind === 'fire' ? `rgba(255,${Math.round(120 + 100 * a)},40,${a})` : `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(wx(q.x), wy(q.y + q.t * 5), (0.25 + q.t * 0.6) * s, 0, 7); ctx.fill();
    }
  }

  function drawToasts() {
    let y = Ht * 0.16;
    for (const t of G.toasts) {
      const a = Math.min(1, t.t * 5, (t.dur - t.t) * 3);
      ctx.globalAlpha = a;
      ctx.font = t.kind === 'big' ? '700 30px system-ui' : '600 16px system-ui';
      const w = ctx.measureText(t.text).width + 28, h = t.kind === 'big' ? 48 : 34;
      ctx.fillStyle = t.kind === 'good' ? COL.good : t.kind === 'cold' ? COL.cold : t.kind === 'hot' ? COL.hot : 'rgba(34,38,46,0.88)';
      roundRect(Wd / 2 - w / 2, y, w, h, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t.text, Wd / 2, y + h / 2);
      ctx.globalAlpha = 1;
      y += h + 8;
    }
  }

  // ---------- Start ----------
  const m = location.hash.match(/level=(\d)/);
  if (m) G.levelIdx = clamp(+m[1] - 1, 0, LEVELS.length - 1);
  if (location.hash.includes('alle')) save.unlocked = LEVELS.length;
  openHangar();
  requestAnimationFrame(frame);
  HB.cockpitGame = G; // für Tests/Debug
})(globalThis.HB = globalThis.HB || {});
