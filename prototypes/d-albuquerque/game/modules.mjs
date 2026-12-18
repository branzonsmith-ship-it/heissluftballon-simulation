// Setzt die echten Module aus Handoff D ein (wind/, parallax/, Kulisse aus sandbox/), wenn sie laden.
// Klappt das nicht (z. B. per Doppelklick über file://), bleiben die Platzhalter wind.js/scene.js – das Spiel läuft trotzdem.
// Der Szenenaufbau (Reihen, Nebel, Tageszeit) ist aus sandbox/main.js übernommen: setLocation() und applyTime().
const HB = globalThis.HB;
const ROOT = new URL(globalThis.HB_ROOT || '../../', location.href).href; // relativ zur Seite, nicht zu dieser Datei
// Die Einzeldatei liefert dieselben Module und Daten ohne Netzverbindung.
const pack = globalThis.HB_PACKAGE;
const source = path => pack ? pack[path] : ROOT + path;
const {art, wind} = HB.abq.tune;
const HOUR = wind.hour; // Fiesta-Morgen

async function json(path) {
  if (pack) return pack[path];
  const r = await fetch(source(path));
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}

try {
  const [W, P] = await Promise.all([import(source('wind/index.js')), import(source('parallax/index.js'))]);
  const G = P.geometry;
  const [profile, sceneDef, plates] = await Promise.all([
    json('wind/profiles/albuquerque.json'), json('sandbox/scenes/albuquerque.json'), json('sandbox/assets/plates/index.json').catch(() => ({})),
  ]);

  // ---------- Wind: echtes Feld, Spielzeit läuft ab 7:12 Uhr ----------
  HB.abq.createWindField = function () {
    const f = W.createWindField(profile);
    return { wind: (x, h, t) => f.wind(x, h, HOUR * 3600 + (t || 0)), layers: () => f.layers(HOUR * 3600), real: true };
  };

  // ---------- Kulisse: echtes Parallaxe-Modul mit den Bildplatten ----------
  HB.abq.createScene = function (canvas) {
    const def = structuredClone(sceneDef);
    def.style.grain = art.grain;
    def.layers.find(l => l.id === 'ground').color = art.ground;
    const field = def.layers.find(l => l.id === 'field');
    field.shape.w = HB.abq.level.field.x1 - HB.abq.level.field.x0;
    // Vordergrund-Pflanzen verdecken Kreuz und Pfahl am Boden – im Spiel aus
    def.layers = def.layers.filter((l) => l.id !== 'plants-front');
    const zoom0 = def.view?.zoom ?? 1, anchor = def.view?.anchorY ?? 0.74, far = def.atmosphere?.farScale ?? 0.55;
    const rows = [];
    for (const r of def.rows || []) {
      const p = plates[`${r.plate}.png`]; if (!p) continue;
      const k = zoom0 * G.depthScale(r.depth, far);
      const w = r.height * (r.depth > 0.8 ? art.skyline : 1) / (p.aspect * k), y = (anchor * 720 - r.base) / k;
      rows.push({ id: `row-${r.plate}-foot`, light: false, depth: r.depth + 0.001, x: 0, y: y + 1, color: r.foot || p.foot, edge: 0, shadow: false, shape: { kind: 'rect', w: 4200 / G.depthScale(r.depth), h: 500, y: -500 } });
      rows.push({ id: `row-${r.plate}`, depth: r.depth, x: r.x || 0, y, sway: r.sway || 0, image: `assets/plates/${r.plate}.png`, w, repeat: w * (r.gap || 1), edge: r.edge });
    }
    const at = def.layers.findIndex((l) => (l.depth ?? 0) < 0.9);
    def.layers.splice(at < 0 ? def.layers.length : at, 0, ...rows);
    const toM = (px, depth) => (anchor * 720 - px) / (zoom0 * G.depthScale(depth, far));
    if (def.mist || def.clouds) def.fogs = [
      ...(def.clouds || []).map((c, i) => ({ kind: 'cloud', depth: c.depth, top: toM(c.top, c.depth), base: toM(c.bottom, c.depth), density: c.density, full: c.density, lump: c.lump ?? 0.8, blur: c.blur ?? 0.18, gaps: c.gaps ?? 0.95, period: c.period ?? 2400, seed: c.seed ?? i + 20, windHeight: c.windHeight ?? 400, offset: 0 })),
      ...(def.mist || []).map((f, i) => ({ kind: 'mist', depth: f.depth, top: toM(f.top, f.depth), base: 0, density: f.density * art.mist, full: f.density * art.mist, lump: f.lump ?? 0.55, blur: 0.4, gaps: f.gaps ?? 0.4, period: 1500 + i * 370, seed: i + 1, windHeight: f.windHeight ?? 40, veil: 0, offset: i * 400 })),
    ];
    if (def.sky) def.bodies = [{ kind: 'sun', x: 0.7, y: 0.4, r: def.sky.sun?.r ?? 26 }];
    const baseUrl = new URL(ROOT + 'sandbox/', location.href).href;
    const loadImage = pack && (async url => {
      const img = new Image();
      img.src = pack[url.slice(baseUrl.length)];
      await img.decode();
      return img;
    });
    const sc = P.createScene(canvas, def, { baseUrl, loadImage });

    // Tageszeit einmal anwenden (vereinfacht aus sandbox/main.js applyTime)
    const ks = [...(def.times || [])].sort((p, q) => p.t - q.t);
    let a = ks[ks.length - 1], b = ks[0];
    for (let i = 0; i < ks.length; i++) if (ks[i].t > HOUR) { b = ks[i]; a = ks[(i + ks.length - 1) % ks.length]; break; }
    let span = b.t - a.t; if (span <= 0) span += 24; let into = HOUR - a.t; if (into < 0) into += 24; const f = span ? into / span : 0;
    const num = (k, d) => (typeof a[k] === 'number' ? G.lerp(a[k], b[k] ?? a[k], f) : d), col = (k, d) => (a[k] ? G.mix(a[k], b[k] || a[k], f) : d);
    sc.setAtmosphere({ sky: art.gradient, haze: col('haze'), hazeStrength: art.haze, ambient: col('ambient'), ambientStrength: num('ambientStrength', 0) });
    const sun = sc.scene.bodies && sc.scene.bodies[0];
    if (sun) {
      Object.assign(sun, { x: art.sunX, y: art.sunY, r: art.sunRadius, color: '#fff2b0',
        glowColor: '#ffcd72', glow: art.bloom, alpha: 1 });
      sc.scene.light = { x: sun.x, y: sun.y, color: col('light', '#ffd0a0'), strength: art.shade, radius: 0.75 };
    }
    for (const fb of sc.scene.fogs || []) { fb.color = col(fb.kind === 'cloud' ? 'cloud' : 'mist', '#e9eef0'); fb.density = fb.full * (fb.kind === 'cloud' ? num('cloudAmount', 1) : num('fog', 1)); }
    sc.ready();

    // Andere Ballone als freigestellte Bildplatten
    const look = (i) => { const file = ['balloon-b.png', 'balloon-c.png', 'balloon-d.png'][i % 3], p = plates[file]; return p ? { image: `assets/plates/${file}`, w: 19 } : null; };
    const traffic = new Map();

    let game = null, lastW = 0;
    // Umrechnung: Spielansicht (CSS-Pixel, Bildmitte = cam.alt) → Szene (720 logische Zeilen, Anker anchorY)
    return {
      real: true,
      setGamePainter(fn) { if (!game) sc.addPainter(-0.001, () => game && game()); game = fn; },
      setCamera(x, alt, ppm) {
        const H = canvas.clientHeight || 720, zl = ppm * 720 / H;
        sc.setPixelRatio(canvas.height / 720);
        sc.setCamera(x, alt - (720 * anchor - 360) / zl, zl);
      },
      syncTraffic(list) {
        list.forEach((t, i) => {
          let l = traffic.get(i);
          if (!l) { const lk = look(i); if (!lk) return; l = sc.addLayer({ id: 'other-' + i, depth: 1 - t.z, x: t.x, y: t.alt, sway: 0.6, ...lk }); traffic.set(i, l); }
          l.x = t.x; l.y = t.alt;
        });
        return traffic.size > 0;
      },
      update(dt) { for (const fb of sc.scene.fogs || []) fb.offset += art.breeze * dt; sc.update(dt); },
      draw() { sc.draw(); },
      drawFront() {},
    };
  };
  console.info('Handoff-D-Module geladen: echtes Windfeld und Parallaxe-Kulisse');
} catch (e) {
  console.warn('Handoff-D-Module nicht geladen, Platzhalter bleiben:', e);
}
HB.abq.start();
