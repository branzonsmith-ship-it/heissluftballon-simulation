// Läuft im Browser vor allen Spielskripten. Macht einen Lauf wiederholbar und zählbar:
// gesteuerte Uhr, fester Zufall, Fehlerliste, Zähler für Bildschleifen, Listener und Tonknoten.
// Wird von tools/qa/lib/harness.cjs per addInitScript geladen. Ändert kein Spielverhalten außer Zeit und Zufall.
(function (opt) {
  'use strict';
  const qa = window.__qa = { errors: [], warnings: [], frames: 0, rafPerFrame: [], listeners: {}, listenerTotal: 0,
    audio: { contexts: 0, nodes: 0, started: 0, ended: 0 }, requests: [], seed: opt.seed >>> 0 };
  addEventListener('error', e => qa.errors.push(String(e.message || e.error || e)));
  addEventListener('unhandledrejection', e => qa.errors.push('unhandledrejection: ' + String(e.reason && e.reason.message || e.reason)));
  const warn = console.warn; console.warn = (...a) => { qa.warnings.push(a.map(String).join(' ')); warn.apply(console, a); };
  const err = console.error; console.error = (...a) => { qa.errors.push('console.error: ' + a.map(String).join(' ')); err.apply(console, a); };

  // Fester Zufall (mulberry32). Derselbe Startwert ergibt dieselbe Zahlenfolge.
  if (opt.seed != null) {
    let s = opt.seed >>> 0;
    Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // Zähler für Listener: wer immer wieder anmeldet, ohne abzumelden, fällt auf.
  const add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
  const name = t => t === window ? 'window' : t === document ? 'document' : (t && t.id ? '#' + t.id : t && t.tagName ? t.tagName.toLowerCase() : t && t.constructor ? t.constructor.name : '?');
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    const k = name(this) + ':' + type; qa.listeners[k] = (qa.listeners[k] || 0) + 1; qa.listenerTotal++;
    return add.call(this, type, fn, o);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, o) {
    const k = name(this) + ':' + type; if (qa.listeners[k]) { qa.listeners[k]--; qa.listenerTotal--; }
    return remove.call(this, type, fn, o);
  };

  // Tonknoten: erzeugte Knoten und laufende Quellen.
  for (const Ctx of [window.AudioContext, window.webkitAudioContext]) {
    if (!Ctx || Ctx.__qa) continue; Ctx.__qa = true;
    const proto = Ctx.prototype.__proto__ && Ctx.prototype.__proto__.createGain ? Ctx.prototype.__proto__ : Ctx.prototype;
    for (const key of Object.getOwnPropertyNames(proto)) {
      if (!/^create[A-Z]/.test(key) || typeof proto[key] !== 'function') continue;
      const make = proto[key];
      proto[key] = function (...a) {
        const node = make.apply(this, a); qa.audio.nodes++;
        if (node && typeof node.start === 'function') {
          const start = node.start; node.start = function (...b) { qa.audio.started++; add.call(node, 'ended', () => qa.audio.ended++); return start.apply(node, b); /* eigener Listener, nicht mitgezählt */ };
        }
        return node;
      };
    }
  }

  // Gesteuerte Uhr. Ohne sie läuft der Browser in Echtzeit (für Leistungsmessungen).
  if (opt.clock) {
    let now = 1000, id = 0, queue = new Map();
    const realNow = performance.now.bind(performance);
    qa.realNow = realNow;
    performance.now = () => now;
    const D = Date.now; let base = 1767225600000; Date.now = () => base + now; qa.realDate = D;
    window.requestAnimationFrame = fn => { queue.set(++id, fn); return id; };
    window.cancelAnimationFrame = n => { queue.delete(n); };
    // Ein Schritt = ein Bild. Alle angemeldeten Rückrufe laufen genau einmal.
    qa.step = ms => {
      now += ms; const run = queue; queue = new Map(); qa.frames++;
      if (qa.rafPerFrame.length < 2000) qa.rafPerFrame.push(run.size);
      qa.rafMax = Math.max(qa.rafMax || 0, run.size);
      // Wie im Browser: wirft ein Rückruf, ist dieser Fehler unbehandelt und die Schleife meldet sich nicht mehr an.
      for (const fn of run.values()) {
        try { fn(now); } catch (e) { qa.errors.push('Bildschleife abgebrochen: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' ← ').replace(/data:[^)\s]{40,}/g, 'data:…').replace(/file:[^)\s]*\//g, '') : e)); }
      }
      return run.size;
    };
    // Nur das letzte Bild eines Abschnitts wird gezeichnet (qa.paint), Physik und Eingabe laufen in jedem Schritt.
    qa.paint = true;
    qa.advance = (ms, stepMs) => { stepMs = stepMs || 1000 / 60; let n = 0; for (let left = ms; left > 1e-9; left -= stepMs) { qa.paint = !!opt.paintAll || left <= stepMs + 1e-9; qa.step(Math.min(stepMs, left)); n++; } qa.paint = true; return n; };
    qa.pending = () => queue.size;
  }
})(__QA_OPTIONS__);
