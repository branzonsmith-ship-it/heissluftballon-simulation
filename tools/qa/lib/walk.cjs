// Zufällige, wiederholbare Bedienfolgen und ihre Prüfung.
// Eine Folge ist eine Liste einfacher Schritte (Taste, Halten, Klick, Warten, Fenstergröße, Fokusverlust,
// langer Bildaussetzer). Derselbe Startwert und dieselbe Liste ergeben denselben Lauf, weil Uhr und Zufall
// des Spiels von außen gesteuert werden (lib/inject.js). So lässt sich ein Fehler abspielen und verkürzen.
const { open, adapters, controls, advance, qa, VIEWPORTS } = require('./harness.cjs');

const prng = seed => { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const pick = (r, list) => list[Math.floor(r() * list.length)];
const SIZES = [[960, 540], [1590, 630], [390, 844], [844, 390], [320, 480], [2560, 1080], [600, 600]];

/** Ein Schritt im Browser. Unbekannte oder gerade unsichtbare Ziele sind erlaubt und bewirken nichts. */
async function perform(page, step, touch, frame) {
  const [kind, a, b] = step.split(':');
  if (kind === 'key') await page.keyboard.press(a);
  else if (kind === 'hold') { await page.keyboard.down(a); await advance(page, +b, frame); await page.keyboard.up(a); }
  else if (kind === 'chord') { const ks = a.split('+'); for (const k of ks) await page.keyboard.down(k); await advance(page, +b, frame); for (const k of ks.reverse()) await page.keyboard.up(k); }
  else if (kind === 'mash') { for (let i = 0; i < +b; i++) await page.keyboard.press(a); }
  else if (kind === 'click') {
    const c = (await page.evaluate(controls)).find(c => c.id === a);
    if (c) { const x = c.x + c.w / 2, y = c.y + c.h / 2; if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); }
  } else if (kind === 'tap') {
    const v = page.viewportSize(), x = +a * v.width, y = +b * v.height;
    if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  } else if (kind === 'drag') {
    const v = page.viewportSize(), [x0, y0, x1, y1] = a.split(',').map(Number);
    await page.mouse.move(x0 * v.width, y0 * v.height); await page.mouse.down(); await page.mouse.move(x1 * v.width, y1 * v.height, { steps: 4 }); await page.mouse.up();
  } else if (kind === 'wait') await advance(page, +a, +a >= 5000 ? 50 : frame); // lange Pausen mit 20 Bildern/s, sonst dauert der Prüflauf zu lang
  else if (kind === 'stall') await page.evaluate(ms => __qa.step(ms), +a);
  else if (kind === 'resize') { const [w, h] = a.split('x').map(Number); await page.setViewportSize({ width: w, height: h }); }
  else if (kind === 'blur') await page.evaluate(() => { window.dispatchEvent(new Event('blur')); });
  else if (kind === 'focus') await page.evaluate(() => { window.dispatchEvent(new Event('focus')); });
  else if (kind === 'hide') await page.evaluate(on => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => on === 'an' }); document.dispatchEvent(new Event('visibilitychange')); }, a);
  else throw Error('Unbekannter Schritt ' + step);
}

/** Nächster Zufallsschritt. Bevorzugt, was im aktuellen Zustand noch nie probiert wurde. */
function invent(r, adapter, visible, untried) {
  if (untried.length && r() < .6) return pick(r, untried);
  const x = r();
  if (x < .34) return 'key:' + pick(r, adapter.keys);
  if (x < .50 && visible.length) return 'click:' + pick(r, visible).id;
  if (x < .60) return 'hold:' + pick(r, adapter.keys) + ':' + Math.round(50 + r() * 3000);
  if (x < .66) return 'chord:' + pick(r, adapter.keys) + '+' + pick(r, adapter.keys) + ':' + Math.round(20 + r() * 1500);
  if (x < .71) return 'mash:' + pick(r, adapter.keys) + ':' + (2 + Math.floor(r() * 12));
  if (x < .78) return 'tap:' + r().toFixed(3) + ':' + r().toFixed(3);
  if (x < .81) return 'drag:' + [r(), r(), r(), r()].map(n => n.toFixed(2)).join(',');
  if (x < .90) return 'wait:' + Math.round(100 + r() * r() * 12000);
  if (x < .93) return 'stall:' + Math.round(200 + r() * 60000);
  if (x < .96) { const s = pick(r, SIZES); return 'resize:' + s[0] + 'x' + s[1]; }
  if (x < .98) return pick(r, ['blur', 'focus']);
  return pick(r, ['hide:an', 'hide:aus']);
}

const finite = s => !s || ['x', 'alt', 'vx', 'vy', 'temp', 't'].every(k => s[k] === undefined || Number.isFinite(s[k]));

/**
 * Spielt eine Folge. opt: {adapter, entry, seed, layout, steps, trace, hz, recover}
 * trace gegeben → genau diese Schritte. Sonst steps Zufallsschritte aus seed.
 * Liefert {trace, findings, visited}. findings: [{kind, detail, step}]
 */
async function play(browser, opt) {
  const adapter = adapters[opt.adapter], layout = opt.layout || 'laptop', touch = !!VIEWPORTS[layout].hasTouch;
  const s = await open(browser, opt.entry, { layout, seed: opt.seed, clock: true, query: opt.query });
  const page = s.page, r = prng((opt.seed ?? 1) ^ 0x9E3779B9), findings = [], trace = [], visited = new Map();
  const frame = 1000 / (opt.hz || 60);
  const note = (kind, detail, step) => { if (!findings.some(f => f.kind === kind)) findings.push({ kind, detail: String(detail).slice(0, 400), step }); };
  try {
    await adapter.ready(page);
    let errors = 0, snap = async () => { const st = await page.evaluate(adapter.state); return { st, sig: adapter.signature(st) }; };
    let cur = await snap(); const home = cur.sig;
    const n = opt.trace ? opt.trace.length : opt.steps;
    for (let i = 0; i < n; i++) {
      const visible = await page.evaluate(controls);
      const node = visited.get(cur.sig) || { tried: new Set(), moved: false, visits: 0, all: null };
      visited.set(cur.sig, node); node.visits++;
      const all = [...adapter.keys.map(k => 'key:' + k), ...visible.map(c => 'click:' + c.id), 'tap:0.500:0.400', 'wait:30000'];
      const untried = all.filter(a => !node.tried.has(a));
      const step = opt.trace ? opt.trace[i] : invent(r, adapter, visible, untried);
      trace.push(step);
      // Nach jedem Schritt 50 ms Spielzeit, unabhängig von der Bildrate. Sonst verschiebt die Bildrate selbst den Zeitplan.
      try { await perform(page, step, touch, frame); await advance(page, 50, frame); }
      catch (e) { note('harness', step + ' · ' + e.message.split('\n')[0], i); break; }
      const info = await qa(page), next = await snap();
      node.tried.add(step.startsWith('hold:') || step.startsWith('mash:') ? 'key:' + step.split(':')[1] : step);
      if (next.sig !== cur.sig) node.moved = true;
      if (info.errors.length + s.log.pageErrors.length > errors) { errors = info.errors.length + s.log.pageErrors.length; note('fehler', [...info.errors, ...s.log.pageErrors].pop(), i); }
      if (!finite(next.st)) note('nan', JSON.stringify(next.st), i);
      if (next.st && next.st.alt < -0.5) note('unter-dem-boden', 'Höhe ' + next.st.alt, i);
      if (opt.adapter === 'flight') {
        const pending = await page.evaluate(() => __qa.pending());
        if (pending === 0) note('schleife-tot', 'Keine Bildschleife mehr angemeldet nach ' + step, i);
        if (pending > 1 || info.rafMax > 1) note('schleife-mehrfach', pending + ' Bildschleifen nach ' + step, i);
      }
      if (s.log.network.length) note('netz', s.log.network[0], i);
      if (!node.moved && untried.length <= 1 && all.every(a => node.tried.has(a))) note('sackgasse', 'Zustand ' + cur.sig + ': keine von ' + all.length + ' Handlungen ändert etwas', i);
      cur = next;
      if (opt.stopOnFirst && findings.length) break;
    }
    // Rückweg: aus jedem Endzustand muss man mit wenigen dokumentierten Tasten wieder an den Anfang kommen.
    if (opt.recover && !findings.some(f => f.kind === 'harness')) {
      for (const k of opt.recover) { await page.keyboard.press(k); await advance(page, 70, frame); }
      const end = await snap();
      if (opt.recovered ? !opt.recovered(end.st) : end.sig !== home) note('kein-rueckweg', 'Nach ' + opt.recover.join(', ') + ' in ' + end.sig + ' statt ' + home, n);
    }
    const info = await qa(page);
    return { trace, findings, visited: [...visited.entries()].map(([sig, v]) => ({ sig, visits: v.visits, moved: v.moved })), info, final: cur };
  } finally { await s.close(); }
}

/** Verkürzt eine fehlerhafte Folge (ddmin): so wenige Schritte wie möglich, die denselben Befund auslösen. */
async function shrink(browser, opt, trace, kind, budget = 60) {
  const fails = async t => { budget--; const r = await play(browser, { ...opt, trace: t, steps: undefined }); return r.findings.some(f => f.kind === kind); };
  let cur = trace.slice(), chunk = Math.ceil(cur.length / 2);
  while (chunk >= 1 && budget > 0) {
    let cut = false;
    for (let i = 0; i < cur.length && budget > 0; i += chunk) {
      const t = [...cur.slice(0, i), ...cur.slice(i + chunk)];
      if (t.length && await fails(t)) { cur = t; cut = true; i -= chunk; }
    }
    if (!cut) { if (chunk === 1) break; chunk = Math.ceil(chunk / 2); }
  }
  return cur;
}

module.exports = { play, shrink, perform, prng };
