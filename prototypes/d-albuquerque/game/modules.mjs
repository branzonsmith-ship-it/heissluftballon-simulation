// Setzt die echten Module aus Handoff D ein (wind/, parallax/, Kulisse aus sandbox/), wenn sie laden.
// Klappt das nicht (z. B. per Doppelklick über file://), bleiben die Platzhalter wind.js/scene.js – das Spiel läuft trotzdem.
// Der Szenenaufbau (Reihen, Nebel, Tageszeit) ist aus sandbox/main.js übernommen: setLocation() und applyTime().
const HB = globalThis.HB;
const ROOT = new URL(globalThis.HB_ROOT || '../../', location.href).href; // relativ zur Seite, nicht zu dieser Datei
const HOUR = HB.abq.tuning.startHour; // Fiesta-Morgen

async function json(path) { const r = await fetch(ROOT + path); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); }

try {
  const [W, P] = await Promise.all([import(ROOT + 'wind/index.js'), import(ROOT + 'parallax/index.js')]);
  const G = P.geometry;
  const [profile, sceneDef, plates] = await Promise.all([
    json('wind/profiles/albuquerque.json'), json('sandbox/scenes/albuquerque.json'), json('sandbox/assets/plates/index.json').catch(() => ({})),
  ]);

  // ---------- Wind: echtes Feld, Spielzeit läuft ab 7:12 Uhr ----------
  const createWindField = function (windProfile) {
    const f = W.createWindField(profile);
    return { wind: (x, h, t) => f.wind(x, h, HOUR * 3600 + (t || 0)), layers: () => f.layers(HOUR * 3600), real: true };
  };

  // ---------- Kulisse: echtes Parallaxe-Modul mit den Bildplatten ----------
  const createScene = function (canvas, sceneJSON) {
    const def = structuredClone(sceneDef);
    // Vordergrund-Pflanzen verdecken Kreuz und Pfahl am Boden – im Spiel aus
    // Die Spielfläche selbst stammt aus den Streckendaten, einschließlich der echten Fangbereiche.
    def.layers=def.layers.filter(l=>!['plants-front','ground','field','river'].includes(l.id));
    const zoom0 = def.view?.zoom ?? 1, anchor = def.view?.anchorY ?? 0.74, far = def.atmosphere?.farScale ?? 0.55;
    const rows = [];
    for (const r of def.rows || []) {
      const p = plates[`${r.plate}.png`]; if (!p) continue;
      const k = zoom0 * G.depthScale(r.depth, far);
      const w = r.height / (p.aspect * k), y = (anchor * 720 - r.base) / k;
      rows.push({ id: `row-${r.plate}-foot`, light: false, depth: r.depth + 0.001, x: 0, y: y + 1, color: r.foot || p.foot, edge: 0, shadow: false, shape: { kind: 'rect', w: 4200 / G.depthScale(r.depth), h: 500, y: -500 } });
      rows.push({ id: `row-${r.plate}`, depth: r.depth, x: r.x || 0, y, sway: r.sway || 0, image: `assets/plates/${r.plate}.png`, w, repeat: w * (r.gap || 1), edge: r.edge });
    }
    const at = def.layers.findIndex((l) => (l.depth ?? 0) < 0.9);
    def.layers.splice(at < 0 ? def.layers.length : at, 0, ...rows);
    const toM = (px, depth) => (anchor * 720 - px) / (zoom0 * G.depthScale(depth, far));
    if (def.mist || def.clouds) def.fogs = [
      ...(def.clouds || []).map((c, i) => ({ kind: 'cloud', depth: c.depth, top: toM(c.top, c.depth), base: toM(c.bottom, c.depth), density: c.density, full: c.density, lump: c.lump ?? 0.8, blur: c.blur ?? 0.18, gaps: c.gaps ?? 0.95, period: c.period ?? 2400, seed: c.seed ?? i + 20, windHeight: c.windHeight ?? 400, offset: 0 })),
      ...(def.mist || []).map((f, i) => ({ kind: 'mist', depth: f.depth, top: toM(f.top, f.depth), base: 0, density: f.density * 0.6, full: f.density * 0.6, lump: f.lump ?? 0.55, blur: 0.4, gaps: f.gaps ?? 0.4, period: 1500 + i * 370, seed: i + 1, windHeight: f.windHeight ?? 40, veil: 0, offset: i * 400 })),
    ];
    if (def.sky) def.bodies = [{ kind: 'sun', x: 0.7, y: 0.4, r: def.sky.sun?.r ?? 26 }];
    const sc = P.createScene(canvas, def, { baseUrl: new URL(ROOT + 'sandbox/', location.href).href });

    // Tageszeit einmal anwenden (vereinfacht aus sandbox/main.js applyTime)
    const ks = [...(def.times || [])].sort((p, q) => p.t - q.t);
    let a = ks[ks.length - 1], b = ks[0];
    for (let i = 0; i < ks.length; i++) if (ks[i].t > HOUR) { b = ks[i]; a = ks[(i + ks.length - 1) % ks.length]; break; }
    let span = b.t - a.t; if (span <= 0) span += 24; let into = HOUR - a.t; if (into < 0) into += 24; const f = span ? into / span : 0;
    const num = (k, d) => (typeof a[k] === 'number' ? G.lerp(a[k], b[k] ?? a[k], f) : d), col = (k, d) => (a[k] ? G.mix(a[k], b[k] || a[k], f) : d);
    sc.setAtmosphere({ sky: a.sky.map((c, i) => G.mix(c, b.sky[Math.min(i, b.sky.length - 1)], f)), haze: col('haze'), hazeStrength: num('hazeStrength', 0.5), ambient: col('ambient'), ambientStrength: num('ambientStrength', 0) });
    const sun = sc.scene.bodies && sc.scene.bodies[0];
    if (sun) { const e = Math.sin(Math.PI * (HOUR - 5.6) / 13.4), low = G.clamp(1 - e / 0.45, 0, 1); sun.x = 0.78 - 0.5 * G.clamp((HOUR - 5.6) / 13.4, 0, 1); sun.y = 0.46 - 0.45 * e; sun.color = G.mix('#fff6d8', '#ff5a2a', low ** 1.4); sun.glowColor = G.mix('#fff0c0', '#ff7a3a', low); sun.glow = 0.7 + 0.6 * low; sun.alpha = 1; sc.scene.light = { x: sun.x, y: sun.y, color: col('light', '#ffd0a0'), strength: num('lightStrength', 0.4), radius: 0.75 }; }
    for (const fb of sc.scene.fogs || []) { fb.color = col(fb.kind === 'cloud' ? 'cloud' : 'mist', '#e9eef0'); fb.density = fb.full * (fb.kind === 'cloud' ? num('cloudAmount', 1) : num('fog', 1)); }
    const ready=sc.ready();

    // Andere Ballone als freigestellte Bildplatten
    const look = (i) => { const file = ['balloon-b.png', 'balloon-c.png', 'balloon-d.png'][i % 3], p = plates[file]; return p ? { image: `assets/plates/${file}`, w: 19 } : null; };
    const traffic = new Map();

    const ctx = canvas.getContext("2d");
    // Umrechnung: Spielansicht (CSS-Pixel, Bildmitte = cam.alt) → Szene (720 logische Zeilen, Anker anchorY)
    return {
      real: true,
      ready,
      setCamera(x, alt, ppm) {
        const H = canvas.clientHeight || 720, zl = ppm * 720 / H;
        sc.setPixelRatio(canvas.height / 720);
        sc.setCamera(x, alt - (720 * anchor - 360) / zl, zl);
      },
      syncTraffic(list) {
        list.forEach((t, i) => {
          let l = traffic.get(t);
          if (!l) { const lk = look(i); if (!lk) return; l = sc.addLayer({ id: 'other-' + i, depth: 1 - t.z, x: t.x, y: t.alt, sway: 0.6, ...lk }); traffic.set(t, l); }
          l.x = t.x; l.y = t.alt;
        });
        return traffic.size > 0;
      },
      update(dt) { for (const fb of sc.scene.fogs || []) fb.offset += 1.5 * dt; sc.update(dt); },
      // Szene in logischen Zeilen, Spiel und Bedienelemente in CSS-Pixeln.
      draw() { ctx.save(); sc.draw(); ctx.restore(); },
      drawFront() {},
    };
  };
  HB.abq.createWindField=createWindField;
  HB.abq.createScene=createScene;
  HB.abq.online=HB.abq.modulesReady();
  console.info('Handoff-D-Module geladen: echtes Windfeld und Parallaxe-Kulisse');
} catch (e) {
  console.warn('Handoff-D-Module nicht geladen, Platzhalter bleiben:', e);
}
