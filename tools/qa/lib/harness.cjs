// Gemeinsame Werkzeuge für alle Browserprüfungen: Browser starten, Seite mit Messfühlern öffnen,
// Spielzustand lesen. Die Prüfungen laufen gegen die gebauten Dateien in dist/qa/build, nie gegen den Quelltext.
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const ROOT = path.resolve(__dirname, '../../..');
const BUILD = process.env.QA_BUILD || path.join(ROOT, 'dist/qa/build');
const OUT = process.env.QA_OUT || path.join(ROOT, 'dist/qa/report');
const inject = fs.readFileSync(path.join(__dirname, 'inject.js'), 'utf8');

const ENGINE = process.env.QA_BROWSER || 'chromium';
async function launch(engine = ENGINE) {
  const pw = require('playwright');
  const opt = {};
  if (engine === 'chromium') { opt.args = ['--mute-audio', '--autoplay-policy=no-user-gesture-required']; if (process.env.CHROME) opt.executablePath = process.env.CHROME; }
  return pw[engine].launch(opt);
}

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  laptop: { viewport: { width: 960, height: 540 } },
  wide: { viewport: { width: 1590, height: 630 } },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: ENGINE !== 'firefox', deviceScaleFactor: 2 },
  phoneLandscape: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: ENGINE !== 'firefox', deviceScaleFactor: 2 },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true, deviceScaleFactor: 1 },
};

/** Öffnet eine gebaute Datei. opt: {layout, seed, clock, offline, context} */
async function open(browser, file, opt = {}) {
  const layout = VIEWPORTS[opt.layout || 'laptop'];
  const context = await browser.newContext({ ...layout, offline: opt.offline !== false, ...(opt.context || {}) });
  const page = await context.newPage();
  const log = { pageErrors: [], network: [], failed: [] };
  page.on('pageerror', e => log.pageErrors.push(e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) log.network.push(r.url()); });
  page.on('requestfailed', r => log.failed.push(r.url().slice(0, 120)));
  await page.addInitScript(inject.replace('__QA_OPTIONS__', JSON.stringify({ seed: opt.seed ?? 20261219, clock: opt.clock !== false, paintAll: !!(opt.paintAll || process.env.QA_PAINT_ALL) })));
  const url = /^(https?|file):/.test(file) ? file : pathToFileURL(path.resolve(BUILD, file)).href;
  await page.goto(url + (opt.query || ''));
  return { page, context, log, close: () => context.close() };
}

// ---------- Anschluss an die einzelnen Fassungen ----------
// Jede Fassung beschreibt: wann sie bereit ist, wie ihr Zustand aussieht und welche Tasten sie kennt.
const adapters = {
  flight: {
    keys: ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Backspace', 'KeyR', 'KeyF', 'KeyK', 'KeyN', 'KeyP', 'KeyG', 'KeyT',
      'KeyI', 'KeyH', 'KeyQ', 'KeyA', 'KeyL', 'KeyM', 'KeyS', 'KeyV', 'KeyB', 'KeyW', 'KeyE', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Minus', 'Equal'],
    async ready(page) {
      await page.waitForFunction(() => window.HB && HB.abq && HB.abq.sim && window.__qa, null, { timeout: 15000 });
      await page.evaluate(() => {
        const S = HB.abq.sim, create = S.create, frame = S.frame;
        S.create = (...a) => { const g = create(...a); __qa.game = g; __qa.games = (__qa.games || 0) + 1; __qa.simSeed = a[1]; return g; };
        S.frame = (g, dt) => { __qa.game = g; __qa.simFrames = (__qa.simFrames || 0) + 1; return frame(g, dt); };
        // Kein Überspringen von V.draw: Lessons.draw und HUD lesen die Projektion, die erst das Zeichnen setzt.
        // Ein früherer Versuch, Zwischenbilder auszulassen, erzeugte einen Absturz, den es im Spiel nicht gibt.
      });
      // Start: in der Einzeldatei ruft das Modul HB.abq.start, sonst ein Zeitgeber.
      await page.waitForFunction(() => __qa.game || (__qa.pending && __qa.pending() > 0), null, { timeout: 15000 });
      await page.evaluate(() => __qa.advance && __qa.advance(50));
      await page.waitForFunction(() => !!__qa.game, null, { timeout: 15000 });
    },
    state: () => {
      const g = __qa.game, b = g && g.st.balloon, vis = id => { const e = document.getElementById(id); return !!e && !e.hidden && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0; };
      return g ? {
        phase: g.phase, place: g.L.id || (g.L.lesson ? 'lesson-' + g.L.lesson : 'box'), lesson: g.L.lesson || null, free: !!g.L.free, morning: g.L.morning || 0,
        x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy, temp: b.innerTemp, onGround: b.onGround, tookOff: g.tookOff, bags: g.sandbags, marker: !!g.marker,
        result: g.result ? g.result.reason : null, t: g.simT, phaseT: g.phaseT,
        menu: vis('flights'), hangar: vis('hangar'), chart: document.body.classList.contains('planning'), playback: vis('playback'),
        resultShown: vis('result'), quiet: document.body.classList.contains('quiet'), exercise: vis('exercise'), caption: document.getElementById('caption').textContent,
      } : null;
    },
    // Objektive Bildprüfung: jede Bildplatte des Spiels muss geladen sein und mehr als einen Bildpunkt haben.
    assets: () => Object.entries((window.HB && HB.abq && HB.abq.images) || {}).filter(([, img]) => img instanceof HTMLImageElement && (!img.complete || img.naturalWidth <= 1 || img.naturalHeight <= 1)).map(([name]) => 'Bildplatte fehlt oder ist leer: ' + name),
    signature: s => s && [s.phase, s.place, s.morning, s.menu ? 'menu' : '', s.hangar ? 'hangar' : '', s.chart ? 'chart' : '', s.playback ? 'playback' : '',
      s.resultShown ? 'result' : '', s.quiet ? 'quiet' : '', s.exercise ? 'exercise' : '', /Vorführung/.test(s.caption) ? 'demo' : '', s.onGround ? 'ground' : 'air'].filter(Boolean).join('·'),
  },
  opening: {
    keys: ['Space', 'KeyR', 'KeyH', 'KeyM', 'KeyP', 'KeyS', 'Escape', 'ArrowLeft', 'ArrowRight', 'Enter', 'Digit1', 'Digit2', 'Home', 'End'],
    async ready(page) {
      // Manche Fassungen setzen ihren ersten Zustand erst im ersten Bild. Deshalb Bilder liefern, bis er da ist.
      for (let i = 0; i < 100; i++) {
        if (await page.evaluate(() => { const m = document.querySelector('main'); if (window.__qa.advance) __qa.advance(50); return !!(m && m.dataset.shot && m.dataset.shot !== 'loading'); })) return;
        await page.waitForTimeout(100);
      }
      throw Error('Kein Anfangszustand (main[data-shot]) nach 10 s');
    },
    state: () => {
      const m = document.querySelector('main');
      return { shot: m.dataset.shot, mode: m.dataset.mode || '', clean: document.body.classList.contains('clean'),
        info: !!document.getElementById('info') && !document.getElementById('info').hidden, note: (document.getElementById('note') || document.getElementById('label') || {}).textContent || '',
        verb: (document.getElementById('verb') || {}).textContent || '' };
    },
    signature: s => [s.mode, s.shot, s.clean ? 'clean' : '', s.info ? 'info' : ''].filter(Boolean).join('·'),
  },
  lessons: {
    keys: ['Space', 'KeyV', 'KeyR', 'KeyP', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape'],
    async ready(page) { await page.waitForFunction(() => window.HB && HB.lessons && document.querySelector('canvas'), null, { timeout: 15000 }); await page.evaluate(() => __qa.advance && __qa.advance(100)); },
    state: () => ({ hash: location.hash, title: (document.querySelector('h1,h2,.plate-title') || {}).textContent || '', text: document.body.innerText.slice(0, 300) }),
    signature: s => s.hash + '·' + s.title,
  },
};

/** Alle sichtbaren, bedienbaren Elemente mit Lage. */
const controls = () => [...document.querySelectorAll('button,input,select,summary,[role=button],a[href]')].filter(e => {
  if (e.disabled || e.hidden) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && c.pointerEvents !== 'none';
}).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.dataset.tab || e.textContent.trim().slice(0, 20), tag: e.tagName, type: e.type || '', text: e.textContent.trim().slice(0, 40), x: r.x, y: r.y, w: r.width, h: r.height }; });

const advance = (page, ms, stepMs) => page.evaluate(([a, b]) => __qa.advance(a, b), [ms, stepMs || 1000 / 60]);
const qa = page => page.evaluate(() => ({ errors: __qa.errors, warnings: __qa.warnings, frames: __qa.frames, rafMax: __qa.rafMax || 0, listenerTotal: __qa.listenerTotal,
  listeners: __qa.listeners, audio: __qa.audio, games: __qa.games || 0, simSeed: __qa.simSeed }));

module.exports = { ROOT, BUILD, OUT, ENGINE, VIEWPORTS, launch, open, adapters, controls, advance, qa };
