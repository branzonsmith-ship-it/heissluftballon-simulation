// Lokaler Fehlerbericht. tools/qa/build.cjs bettet diese Datei in jede gebaute Fassung ein.
// Strg+Alt+B (oder #fehlerbericht an die Adresse hängen) speichert eine JSON-Datei auf dem eigenen Gerät.
// Inhalt: Version, Startwerte der Simulation, Fenster und Einstellungen, die letzten Eingaben, sichtbarer Zustand,
// Fehlermeldungen und eine lesbare Schrittfolge. Es wird nichts übertragen. Keine Namen, keine Ordnerpfade,
// keine Inhalte von Eingabefeldern, keine Namen geladener Dateien.
// ?seed=123 in der Adresse startet jedes Spiel mit genau diesem Startwert (zum Nachstellen eines Berichts).
(function () {
  'use strict';
  if (window.HBBugReport) return;
  var MAX = 300, t0 = performance.now(), inputs = [], errors = [], games = [], lastGame = null;
  var meta = function (n) { var m = document.querySelector('meta[name="' + n + '"]'); return m ? m.content : null; };
  var ms = function () { return Math.round(performance.now() - t0); };
  var forced = (function () { var v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d{1,10}$/.test(v) ? Number(v) : null; })();
  var keep = function (e) { inputs.push(e); if (inputs.length > MAX) inputs.shift(); };
  var where = function (el) { return el && el.id ? '#' + el.id : el && el.tagName ? el.tagName.toLowerCase() : ''; };
  var field = function (el) { return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || ''); };

  // Startwert jedes Spiels mitlesen. Das Spiel legt HB.abq.sim an, sobald sein Skript läuft.
  var HB = window.HB = window.HB || {}, abq = HB.abq = HB.abq || {}, sim;
  try {
    Object.defineProperty(abq, 'sim', { configurable: true, enumerable: true, get: function () { return sim; }, set: function (v) {
      sim = v;
      if (v && typeof v.create === 'function' && !v.create.__report) {
        var create = v.create;
        v.create = function (level, seed) {
          var used = forced !== null ? forced : seed;
          var g = create.call(this, level, used); lastGame = g;
          games.push({ t: ms(), seed: used, place: level && (level.id || level.lesson) || null, morning: level && level.morning || 0 });
          if (games.length > 12) games.shift();
          return g;
        };
        v.create.__report = true;
      }
    } });
  } catch (e) { /* ohne Startwert weiter */ }

  var opts = { capture: true, passive: true };
  addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.altKey && e.code === 'KeyB') { e.preventDefault(); e.stopImmediatePropagation(); save(); return; }
    if (!e.repeat) keep({ t: ms(), type: 'keydown', code: field(e.target) ? '(Feld)' : e.code, mod: (e.ctrlKey ? 'C' : '') + (e.altKey ? 'A' : '') + (e.metaKey ? 'M' : '') + (e.shiftKey ? 'S' : '') || undefined });
  }, true);
  addEventListener('keyup', function (e) { keep({ t: ms(), type: 'keyup', code: field(e.target) ? '(Feld)' : e.code }); }, opts);
  ['pointerdown', 'pointerup'].forEach(function (type) {
    addEventListener(type, function (e) { keep({ t: ms(), type: type, x: +(e.clientX / innerWidth).toFixed(3), y: +(e.clientY / innerHeight).toFixed(3), on: where(e.target), pointer: e.pointerType }); }, opts);
  });
  addEventListener('resize', function () { keep({ t: ms(), type: 'resize', w: innerWidth, h: innerHeight }); }, opts);
  addEventListener('blur', function () { keep({ t: ms(), type: 'blur' }); }, opts);
  addEventListener('focus', function () { keep({ t: ms(), type: 'focus' }); }, opts);
  document.addEventListener('visibilitychange', function () { keep({ t: ms(), type: document.hidden ? 'hidden' : 'visible' }); }, opts);
  var clean = function (s) { return String(s).replace(/(file|https?):\/\/[^\s)]*\//g, '').replace(/data:[^\s)]{30,}/g, 'data:…').slice(0, 300); };
  addEventListener('error', function (e) { errors.push({ t: ms(), message: clean(e.message), at: clean((e.filename || '').split('/').pop() + ':' + e.lineno) }); if (errors.length > 20) errors.shift(); });
  addEventListener('unhandledrejection', function (e) { errors.push({ t: ms(), message: clean(e.reason && e.reason.message || e.reason) }); if (errors.length > 20) errors.shift(); });
  addEventListener('hashchange', function () { if (location.hash === '#fehlerbericht') save(); });

  function state() {
    var main = document.querySelector('main'), out = { title: document.title, bodyClass: document.body.className || '', hash: location.hash === '#fehlerbericht' ? '' : location.hash };
    if (main) out.main = Object.assign({}, main.dataset);
    out.status = [].slice.call(document.querySelectorAll('[role=status],[aria-live]')).map(function (e) { return (e.id ? '#' + e.id + ': ' : '') + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 200); }).filter(function (s) { return /: ?\S|^\S/.test(s) && !/: $/.test(s); });
    out.controls = [].slice.call(document.querySelectorAll('button')).filter(function (e) { return !e.hidden && !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'; }).map(function (e) { return e.id || e.textContent.trim().slice(0, 20); });
    var g = lastGame;
    if (g && g.st) {
      var b = g.st.balloon, r = function (n) { return typeof n === 'number' ? +n.toFixed(3) : n; };
      out.flight = { phase: g.phase, place: g.L && (g.L.id || g.L.lesson) || null, morning: g.L && g.L.morning || 0, simT: r(g.simT), phaseT: r(g.phaseT), x: r(b.x), altitude: r(b.altitude), vx: r(b.vx), vy: r(b.vy),
        innerTemp: r(b.innerTemp), onGround: b.onGround, sandbags: g.sandbags, tookOff: g.tookOff, marker: g.marker ? { x: r(g.marker.x), landed: !!g.marker.landed } : null,
        burner: g.ctl.burner, vent: g.ctl.vent, requested: r(g.requested), result: g.result ? { reason: g.result.reason, x: r(g.result.x), speed: r(g.result.speed) } : null };
    }
    return out;
  }
  function steps() {
    var out = [], held = {};
    inputs.forEach(function (e) {
      var at = (e.t / 1000).toFixed(1).replace('.', ',') + ' s';
      if (e.type === 'keydown') { held[e.code] = e.t; out.push(at + ' · Taste ' + (e.mod ? e.mod + '+' : '') + e.code); }
      else if (e.type === 'keyup' && held[e.code] != null) { var d = e.t - held[e.code]; delete held[e.code]; if (d > 400) out.push(at + ' · ' + e.code + ' nach ' + (d / 1000).toFixed(1).replace('.', ',') + ' s losgelassen'); }
      else if (e.type === 'pointerdown') out.push(at + ' · ' + (e.pointer === 'touch' ? 'Tippen' : 'Klick') + ' auf ' + (e.on || 'Fläche') + ' bei ' + Math.round(e.x * 100) + ' % / ' + Math.round(e.y * 100) + ' %');
      else if (e.type === 'resize') out.push(at + ' · Fenster ' + e.w + ' × ' + e.h);
      else if (e.type === 'blur' || e.type === 'hidden') out.push(at + ' · Fenster verlassen');
    });
    return out;
  }
  function collect() {
    return {
      kind: 'heissluftballon-fehlerbericht', format: 1,
      build: { version: meta('hb-build'), target: meta('hb-target') },
      page: { file: decodeURIComponent(location.pathname.split('/').pop() || ''), query: location.search },
      seeds: games.slice(), reproduce: games.length ? '?seed=' + games[games.length - 1].seed : null,
      settings: { width: innerWidth, height: innerHeight, pixelRatio: window.devicePixelRatio || 1, touch: navigator.maxTouchPoints > 0,
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, language: navigator.language, browser: navigator.userAgent, online: navigator.onLine },
      secondsOpen: +(ms() / 1000).toFixed(1), state: state(), errors: errors.slice(), inputs: inputs.slice(), steps: steps(),
    };
  }
  function save() {
    var report = collect(), text = JSON.stringify(report, null, 1);
    try {
      var a = document.createElement('a'), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'fehlerbericht-' + (report.build.version || 'ohne-version') + '-' + stamp + '.json';
      a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      notice('Fehlerbericht gespeichert · ' + a.download);
    } catch (e) { notice('Fehlerbericht ließ sich nicht speichern'); }
    return report;
  }
  function notice(text) {
    var n = document.createElement('div');
    n.textContent = text; n.setAttribute('role', 'status');
    n.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:2147483647;padding:6px 12px;border-radius:4px;background:#111c;color:#fff;font:13px/1.3 system-ui,sans-serif;pointer-events:none;max-width:92vw';
    document.body.appendChild(n); setTimeout(function () { n.remove(); }, 3500);
  }
  window.HBBugReport = { collect: collect, save: save };
})();
