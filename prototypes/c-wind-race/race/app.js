// Prototyp C – Verdrahtung: Vorraum (Strecke + Hülle wählen), Spielschleife, Eingabe, Bestzeit-Geist, Medaillen.
(function (HB) {
  'use strict';
  const { sim, view, audio, levels } = HB.race;
  const KEY = 'hb-c-race-v1';
  const $ = (id) => document.getElementById(id);

  let store = load();
  let screen = 'lobby', levelIdx = 0, envKey = 'M';
  let run = null, ui = null, acc = 0, last = 0, crashSoundIdx = 0, fxIdx = 0, toastIdx = 0, prevPhase = '';
  const keys = new Set();
  const touch = { burner: false, vent: false, drop: false };

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* voll oder gesperrt */ } }
  function fmt(t) { return t.toFixed(1).replace('.', ','); }

  // ---------- Vorraum ----------
  function showLobby() {
    screen = 'lobby';
    audio.setLoops(false, false);
    $('lobby').hidden = false; $('overlay').hidden = true;
    renderLobby();
  }

  function renderLobby() {
    const list = $('levels'); list.innerHTML = '';
    levels.forEach((L, i) => {
      const best = store[L.id];
      const el = document.createElement('button');
      el.className = 'lvl' + (i === levelIdx ? ' sel' : '');
      el.innerHTML = `<b>${i + 1}. ${L.title}</b><span>${best ? fmt(best.time) + ' s' : '–'}</span><i class="medal ${best ? best.medal : ''}">${best && best.medal ? best.medal : ''}</i>`;
      el.onclick = () => { levelIdx = i; renderLobby(); };
      el.ondblclick = start;
      list.appendChild(el);
    });
    const L = levels[levelIdx];
    $('lvl-intro').textContent = L.intro;
    $('lvl-medals').textContent = `Gold ${fmt(L.medals[0])} s · Silber ${fmt(L.medals[1])} s · Bronze ${fmt(L.medals[2])} s`;
    $('lvl-stops').innerHTML = L.stops.map((s, i) => `<li>${i + 1}. ${({ pickup: 'Abholen', drop: 'Paket abwerfen', deliver: 'Absetzen', finish: 'Ziel' })[s.type]}: ${s.label}</li>`).join('');
    // Windvorschau mit dem gleichen Diagramm wie im Cockpit
    const cv = $('lobby-wind'), ctx = cv.getContext('2d');
    const d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, cv.clientWidth, cv.clientHeight);
    const preview = sim.createRun(L, { envelope: envKey });
    view.windPanelPreview(ctx, preview, { x: 8, y: 8, w: cv.clientWidth - 16, h: cv.clientHeight - 24 });
    // Hüllen
    const envs = $('envs'); envs.innerHTML = '';
    Object.entries(sim.ENVELOPES).forEach(([k, E], i) => {
      const r = sim.createRun(L, { envelope: k });
      HB.physics.balloon.computeDerived(r.state, 0);
      // Tragreserve bei 100 °C Innentemperatur am Boden
      const s = r.state; const keep = s.balloon.innerTemp; s.balloon.innerTemp = 373.15; HB.physics.balloon.computeDerived(s, 0);
      const reserve = s.derived.liftKg - HB.physics.balloon.totalMass(Object.assign({}, s.params, { emptyMass: E.emptyMass, passengers: 1 }));
      s.balloon.innerTemp = keep;
      const heat = (HB.physics.constants.BURNER_POWER / (s.derived.innerAirMass * HB.physics.constants.CP_AIR)) * (L.timeScale || 4);
      const b = document.createElement('button');
      b.className = 'env' + (k === envKey ? ' sel' : '');
      b.innerHTML = `<b>${i + 1} · ${E.label}</b><small>${E.volume} m³ · ${E.note}</small>
        <div class="bar"><span style="width:${Math.min(100, reserve / 6)}%"></span></div><small>Tragreserve bei 100 °C: ${reserve.toFixed(0)} kg</small>
        <div class="bar heat"><span style="width:${Math.min(100, heat * 18)}%"></span></div><small>Aufheizen: ${heat.toFixed(1).replace('.', ',')} °C pro Sekunde Brenner</small>`;
      b.onclick = () => { envKey = k; renderLobby(); };
      envs.appendChild(b);
    });
  }

  // ---------- Spiel ----------
  function start() {
    audio.init();
    screen = 'play';
    $('lobby').hidden = true; $('overlay').hidden = true;
    const L = levels[levelIdx];
    run = sim.createRun(L, { envelope: envKey });
    const best = store[L.id];
    ui = { t: 0, levelNo: levelIdx + 1, ghost: best ? best.ghost : null, best, split: null, heatTrend: 0, shake: 0, _lastT: run.state.balloon.innerTemp };
    crashSoundIdx = 0; fxIdx = 0; toastIdx = 0; prevPhase = 'fly';
    view.reset();
    for (const k of ['burner', 'vent', 'drop']) touch[k] = false;
  }

  function input() {
    return {
      burner: keys.has(' ') || keys.has('ArrowUp') || keys.has('w') || touch.burner,
      vent: keys.has('ArrowDown') || keys.has('s') || keys.has('v') || touch.vent,
      drop: keys.has('f') || keys.has('e') || touch.drop,
    };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
    if (screen !== 'play' || !run) return;
    acc += dt;
    while (acc >= sim.FRAME) {
      acc -= sim.FRAME;
      const inp = input();
      sim.tick(run, inp);
      ui.t += sim.FRAME;
      // Wärme-Trend (K pro echter Sekunde), geglättet
      const T = run.state.balloon.innerTemp;
      ui.heatTrend += ((T - ui._lastT) / sim.FRAME - ui.heatTrend) * 0.1; ui._lastT = T;
      ui.shake *= 0.85;
    }
    const playing = run.phase === 'fly' && run.started;
    audio.setLoops(playing && run.state.controls.burner, playing && run.state.controls.vent);
    sounds();
    view.draw($('cv').getContext('2d'), run, ui);
    if (run.phase !== prevPhase) { onPhase(); prevPhase = run.phase; }
  }

  function sounds() {
    while (fxIdx < run.fx.length) {
      const f = run.fx[fxIdx++];
      if (f.kind === 'bonk') { audio.play('bonk'); ui.shake = 1; }
      if (f.kind === 'hop') { audio.play('hop'); ui.shake = 0.6; }
      if (f.kind === 'splat') audio.play('splat');
    }
    while (toastIdx < run.toasts.length) {
      const t = run.toasts[toastIdx++];
      if (t.kind === 'good') audio.play('good');
      if (t.text === 'Paket ab!') audio.play('drop');
    }
    // Zwischenzeit zum Geist an jedem Halt
    if (ui.best && ui.best.splits && run.splits.length && (!ui.split || ui.split.n !== run.splits.length)) {
      const i = run.splits.length - 1;
      if (ui.best.splits[i] != null) ui.split = { n: run.splits.length, d: run.splits[i] - ui.best.splits[i] };
    }
    if (run.crash) {
      if (crashSoundIdx === 0) { audio.play(run.crash.pin ? 'zap' : 'crash'); crashSoundIdx = -1; }
      const snd = run.crash.sound;
      while (snd.length) audio.play(snd.shift());
    }
  }

  const QUIPS = {
    'die Stromleitung': ['Bzzzt. Das Dorf ist jetzt dunkel.', 'Die Leitung war schneller.', 'Gratis-Dauerwelle.'],
    'ein Dach': ['Die Ziegel wurden gezählt.', 'Unangemeldeter Besuch.'],
    'ein Hochhaus': ['Büro im dritten Stock winkt.', 'Fensterputzer erschrocken.'],
    'einen Baum': ['Der Baum hat Vorfahrt.', 'Eichhörnchen 1, Ballon 0.'],
    'einen Schornstein': ['Ruß im Gesicht.', 'Der Schornsteinfeger lacht.'],
    'den Fabrikschlot': ['Volle Ladung Rauch.'],
    'einen Kran': ['Haken dran.', 'Der Kranführer schüttelt den Kopf.'],
    water: ['Platsch.', 'Die Enten sind beeindruckt.'],
    hard: ['Die Fahrgäste küssen den Boden. Unfreiwillig.', 'Rums.'],
    drift: ['Tschüss, Karte.', 'Der Wind hatte andere Pläne.'],
    missed: ['Das Paket ist jetzt flach.', 'Zustellung: kreativ.'],
  };

  function onPhase() {
    const ov = $('overlay');
    if (run.phase === 'crash') {
      const q = QUIPS[run.crashKey] || ['Autsch.'];
      ov.innerHTML = `<h2>Autsch!</h2><p>${run.crashReason}</p><p class="quip">${q[(Math.random() * q.length) | 0]}</p><p class="keys"><b>R</b> nochmal · <b>Esc</b> Vorraum</p>`;
      setTimeout(() => { if (run && run.phase === 'crash') ov.hidden = false; }, 1500);
    } else if (run.phase === 'done') {
      audio.play('win');
      const L = run.def, r = run.result, prev = store[L.id];
      const isBest = !prev || r.time < prev.time;
      if (isBest) { store[L.id] = { time: r.time, medal: r.medal, ghost: run.ghost, splits: run.splits, env: run.envelopeKey }; save(); }
      const next = L.medals.find((m) => r.time > m);
      ov.innerHTML = `<h2>${r.medal ? r.medal + '!' : 'Geschafft'}</h2><p class="big">${fmt(r.time)} s</p>
        <p>${isBest ? (prev ? `Neue Bestzeit (vorher ${fmt(prev.time)} s). Dein Geist fliegt ab jetzt mit.` : 'Erste Bestzeit. Dein Geist fliegt ab jetzt mit.') : `Bestzeit bleibt ${fmt(prev.time)} s.`}</p>
        ${next ? `<p>Nächste Medaille unter ${fmt(next)} s.</p>` : ''}
        <p class="small">Abpraller: ${r.bonks} · Hopser: ${r.hops} · Hülle: ${run.env.label}</p>
        <p class="keys"><b>R</b> nochmal · <b>N</b> nächste Strecke · <b>Esc</b> Vorraum</p>`;
      ov.hidden = false;
    }
  }

  // ---------- Eingabe ----------
  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    if (e.repeat && keys.has(k)) return;
    keys.add(k);
    audio.init();
    if (k === 'm') audio.toggleMute();
    if (screen === 'lobby') {
      if (k === 'ArrowRight' || k === 'ArrowDown') { levelIdx = (levelIdx + 1) % levels.length; renderLobby(); }
      if (k === 'ArrowLeft' || k === 'ArrowUp') { levelIdx = (levelIdx + levels.length - 1) % levels.length; renderLobby(); }
      if (k === '1' || k === '2' || k === '3') { envKey = ['S', 'M', 'L'][+k - 1]; renderLobby(); }
      if (k === 'Enter' || k === ' ') start();
      return;
    }
    if (k === 'r') start();
    if (k === 'Escape') showLobby();
    if (k === 'n' && run && run.phase === 'done') { levelIdx = (levelIdx + 1) % levels.length; start(); }
    if (k === ' ' && run && run.phase === 'crash' && run.crash.t > 0.9) start();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
  window.addEventListener('blur', () => keys.clear());

  function bindHold(id, name) {
    const el = $(id);
    const on = (e) => { e.preventDefault(); audio.init(); touch[name] = true; };
    const off = () => { touch[name] = false; };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
  }

  window.addEventListener('DOMContentLoaded', () => {
    const cv = $('cv');
    const fit = () => { view.resize(cv); if (screen === 'lobby') renderLobby(); };
    window.addEventListener('resize', fit); fit();
    bindHold('t-burner', 'burner'); bindHold('t-vent', 'vent'); bindHold('t-drop', 'drop');
    $('t-restart').onclick = () => start();
    $('t-lobby').onclick = () => showLobby();
    $('go').onclick = start;
    const m = location.hash.match(/^#(\d)/);
    if (m) { levelIdx = Math.min(levels.length - 1, +m[1] - 1); start(); } else showLobby();
    requestAnimationFrame(frame);
  });

  // Für Tests/Screenshots
  HB.race.app = { get run() { return run; }, start, showLobby, keys, select(i, e) { levelIdx = i; if (e) envKey = e; } };
})(globalThis.HB = globalThis.HB || {});
