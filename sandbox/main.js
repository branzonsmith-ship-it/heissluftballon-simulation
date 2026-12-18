// Sandkasten: Windfeld + Kulisse zusammen ausprobieren. Hier (und nur hier) gibt es Ballon, Pilotballon, Vögel –
// wind/ und parallax/ wissen davon nichts.
import GUI from './vendor/lil-gui.esm.min.js';
import { createWindField, sampleKeys } from '../wind/index.js';
import { loadProfile, PROFILE_IDS } from '../wind/profiles.js';
import { importProfile } from '../wind/importer.js';
import { createScene, DEFAULT_STYLE, geometry as G } from '../parallax/index.js';
import { createPost } from '../parallax/post.js';

const display = document.getElementById('c');
const post = createPost(display, { enabled: false });   // Szene zeichnet in post.source, post.present() bringt sie auf den Schirm
const canvas = post.source;
const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');
if (SHOT) document.body.classList.add('shot');

const S = {            // alles, was die Bedienleiste verstellt
  location: params.get('loc') || 'albuquerque',
  hour: Number(params.get('t') ?? 7),
  dayRuns: 0,          // Stunden je Sekunde
  timeScale: 8,        // Windzeit läuft schneller als echt, wie im Prototyp
  paused: false,
  drift: true, follow: true,
  streaks: true, streakCount: 70, smoke: true, flags: true, ladder: true, plumb: true, setPieces: true, hitboxes: false,
  manualAtmosphere: false, manualFog: false, fogAmount: 1,
  lat: 35.196, lon: -106.597, date: '2025-10-05', dataStatus: 'handgebautes Profil',
};

let scene, field, profile, sceneDef, gui;
let clock = 0;                       // Simulationssekunden seit Start
const balloon = { x: 0, h: 60, dragging: false, layer: null };
let streaks = [], puffs = [], pibals = [], others = [], birds = null, plane = null;
let rand = G.rng(1);
let balloonLook = (file, widthM, fallback) => ({ shapes: fallback });

const windT = () => S.hour * 3600 + (clock % 900);
const wind = (x, h) => field.wind(x, h, windT());
const groundAt = (x) => field.terrainAt(x);

// ---------- Formen für die Figuren (Papierstücke, in Metern) ----------
function balloonShapes(stripes, size = 1) {
  const R = 9 * size, H = 21 * size, pts = [];
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const taper = c < 0 ? 0.34 + 0.66 * (1 + c) ** 0.8 : 1;       // unten zur Öffnung hin schmaler
    pts.push([s * R * taper, 6 * size + H / 2 + c * H / 2]);
  }
  return [
    { kind: 'polygon', points: pts, stripes },
    { kind: 'polygon', points: [[-2.2 * size, 0], [-2.2 * size, 3.4 * size], [2.2 * size, 3.4 * size], [2.2 * size, 0]], color: '#7a5230' },
  ];
}

// kleines Papierstück direkt zeichnen (für bewegte Kleinteile): Schatten, weißer Rand, Farbe
function cut(c, pts, fill, edge = 2.2) {
  const trace = (dx = 0, dy = 0) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy))); c.closePath(); };
  c.lineJoin = 'bevel';
  trace(2, 3); c.fillStyle = 'rgba(20,14,30,0.22)'; c.fill();
  trace(); c.strokeStyle = scene.scene.style.edgeColor; c.lineWidth = edge * 2; c.stroke();
  c.fillStyle = fill; c.fill();
}

// ---------- Ort laden ----------
async function setLocation(id, customProfile) {
  S.location = id;
  sceneDef = await (await fetch(new URL(`./scenes/${id}.json`, import.meta.url))).json();
  profile = customProfile || await loadProfile(sceneDef.profile);
  field = createWindField(profile);
  if (!customProfile) { S.lat = profile.lat; S.lon = profile.lon; S.dataStatus = 'handgebautes Profil'; }
  const def = structuredClone(sceneDef);
  if (def.groundFromProfile && profile.terrain) {
    const t = profile.terrain, pts = [[t[0][0] - 700, t[0][1]], ...t, [t[t.length - 1][0] + 700, t[t.length - 1][1]]];
    def.layers.push({ id: 'ground', depth: 0, x: 0, y: 0, edge: 3, ...def.groundFromProfile, shape: { kind: 'terrain', points: pts, base: 500 } });
  }
  for (const l of def.layers) if (l.onTerrain) l.y = groundAt(l.x) + (l.y || 0);
  let plates = {};
  try { plates = await (await fetch(new URL('./assets/plates/index.json', import.meta.url))).json(); } catch { /* keine Bildplatten: gezeichnete Ballone */ }
  balloonLook = (file, widthM, fallback) => {
    const p = plates[file];
    return p ? { image: `assets/plates/${file}`, w: widthM, hit: p.hit[0].map(([x, y]) => [x * widthM, y * widthM]) } : { shapes: fallback };
  };
  // "rows": mehrere Reihen gleicher Art in verschiedenen Tiefen. Angegeben wird, was man auf dem Bildschirm sieht
  // (Fußlinie und Höhe in px bei Kamerahöhe 0); daraus folgen Breite und Lage in Metern der jeweiligen Ebene.
  const rows = [];
  for (const r of def.rows || []) {
    const p = plates[`${r.plate}.png`];
    if (!p) continue;
    const k = (def.view?.zoom ?? 1) * G.depthScale(r.depth, def.atmosphere?.farScale ?? 0.55);
    const w = r.height / (p.aspect * k), y = ((def.view?.anchorY ?? 0.74) * 720 - r.base) / k;
    rows.push({ id: `row-${r.plate}-foot`, light: false, depth: r.depth + 0.001, x: 0, y: y + 1, color: r.foot || p.foot, edge: 0, shadow: false, shape: { kind: 'rect', w: 4200 / G.depthScale(r.depth), h: 500, y: -500 } });
    rows.push({ id: `row-${r.plate}`, depth: r.depth, x: r.x || 0, y, sway: r.sway || 0, image: `assets/plates/${r.plate}.png`, w, repeat: w * (r.gap || 1), edge: r.edge });
  }
  def.layers.splice(def.layers.findIndex((l) => (l.depth ?? 0) < 0.9) < 0 ? def.layers.length : def.layers.findIndex((l) => (l.depth ?? 0) < 0.9), 0, ...rows);
  if (def.fog && profile.fog) def.fog = { ...def.fog, depth: profile.fog.depth ?? def.fog.depth, base: 0, top: 200, density: 0.9 };
  // Bodennebel und Wolken: in der Szene in Bildschirm-Pixeln beschrieben (wie die Reihen), hier in Meter der Ebene umgerechnet
  const toM = (px, depth) => ((def.view?.anchorY ?? 0.74) * 720 - px) / ((def.view?.zoom ?? 1) * G.depthScale(depth, def.atmosphere?.farScale ?? 0.55));
  if (def.mist || def.clouds) def.fogs = [
    ...(def.clouds || []).map((c, i) => ({ kind: 'cloud', depth: c.depth, top: toM(c.top, c.depth), base: toM(c.bottom, c.depth), density: c.density, full: c.density, lump: c.lump ?? 0.8, blur: c.blur ?? 0.18, gaps: c.gaps ?? 0.95, period: c.period ?? 2400, seed: c.seed ?? i + 20, windHeight: c.windHeight ?? 400, offset: 0 })),
    ...(def.mist || []).map((f, i) => ({ kind: 'mist', depth: f.depth, top: toM(f.top, f.depth), base: 0, density: f.density, full: f.density, lump: f.lump ?? 0.55, blur: 0.4, gaps: f.gaps ?? 0.4, period: 1500 + i * 370, seed: i + 1, windHeight: f.windHeight ?? 40, veil: f.veil ?? 0, offset: i * 400 })),
  ];
  if (def.sky) def.bodies = [{ kind: 'stars', count: def.sky.stars?.count ?? 140, alpha: 0 }, { kind: 'moon', x: 0.3, y: 0.3, r: def.sky.moon?.r ?? 30, phase: def.sky.moon?.phase ?? 0.75, color: '#f4f0dc', glowColor: '#9fb4ff', alpha: 0 }, { kind: 'sun', x: 0.7, y: 0.4, r: def.sky.sun?.r ?? 26 }];
  Object.assign(post.params, { enabled: false }, def.post || {});
  scene = createScene(canvas, def);
  // Testballon als Ebene in der Spielebene
  balloon.x = def.start?.x ?? 0; balloon.h = Math.max(groundAt(balloon.x), def.start?.h ?? 60);
  balloon.layer = scene.addLayer({ id: 'balloon', depth: 0, x: balloon.x, y: balloon.h, sway: 0.6, ambient: false, edge: 3, ...balloonLook('balloon.png', 21, balloonShapes(['#d8432e', '#f7ead6', '#e0a12b', '#f7ead6', '#2f6f9a', '#f7ead6', '#d8432e'])), dynamicKey: 'balloon' });
  scene.setCamera(balloon.x, balloon.h * 0.5, def.view?.zoom ?? 1);
  scene.follow(() => ({ x: balloon.x, h: balloon.h * 0.5 }), 2.5);
  scene.addPainter(0.001, paintBehind);
  scene.addPainter(-0.01, paintFront);
  resetActors();
  applyTime();
  await scene.ready();
  buildGui();
  for (let i = 0; i < 90; i++) step(1 / 30);   // Streifen einlaufen lassen
}

function resetActors() {
  rand = G.rng(G.strSeed(S.location) + 7);
  clock = 0; streaks = []; puffs = []; pibals = [];
  for (const o of others) scene.removeLayer(o.layer);
  const looks = [['#2f6f9a', '#f7ead6', '#2f6f9a', '#f7ead6', '#2f6f9a'], ['#e0a12b', '#6b4a5c', '#e0a12b', '#6b4a5c', '#e0a12b'], ['#3f8f6a', '#f7ead6', '#ef6a55', '#f7ead6', '#3f8f6a']];
  others = looks.map((stripes, i) => {
    const o = { x: balloon.x + (i - 1) * 420 + 160, h: [70, 300, 150][i], depth: [0.06, 0.12, 0.09][i] };
    o.h += groundAt(o.x);
    o.layer = scene.addLayer({ id: 'other-' + i, depth: o.depth, x: o.x, y: o.h, sway: 0.6, ...balloonLook(`balloon-${'bcd'[i]}.png`, 19, balloonShapes(stripes, 0.9)), dynamicKey: 'other' + i });
    return o;
  });
  birds = { x: balloon.x - 500, h: groundAt(balloon.x) + 130, dir: 1 };
  plane = { x: balloon.x - 900, h: groundAt(balloon.x) + 340, dir: 1 };
}

// ---------- Tageszeit → Himmel, Dunst, Nebel, Sonne ----------
function applyTime() {
  const keys = sceneDef.times || [], hr = ((S.hour % 24) + 24) % 24;
  let a = null, b = null, f = 0;
  if (keys.length) {
    const ks = [...keys].sort((p, q) => p.t - q.t);
    a = ks[ks.length - 1]; b = ks[0];
    for (let i = 0; i < ks.length; i++) if (ks[i].t > hr) { b = ks[i]; a = ks[(i + ks.length - 1) % ks.length]; break; }
    let span = b.t - a.t; if (span <= 0) span += 24;
    let into = hr - a.t; if (into < 0) into += 24;
    f = span ? into / span : 0;
  }
  const num = (k, d) => (a && typeof a[k] === 'number' ? G.lerp(a[k], b[k] ?? a[k], f) : d);
  const col = (k, d) => (a && a[k] ? G.mix(a[k], b[k] || a[k], f) : d);
  if (a && !S.manualAtmosphere) {
    scene.setAtmosphere({
      sky: a.sky.map((c, i) => G.mix(c, b.sky[Math.min(i, b.sky.length - 1)], f)),
      haze: col('haze'), hazeStrength: num('hazeStrength', 0.5), ambient: col('ambient'), ambientStrength: num('ambientStrength', 0),
    });
  }
  // Sonne und Mond ziehen ihren Bogen; das Streulicht folgt dem, was gerade am Himmel steht
  const bodies = scene.scene.bodies;
  if (bodies) {
    const sun = bodies.find((q) => q.kind === 'sun'), moon = bodies.find((q) => q.kind === 'moon'), stars = bodies.find((q) => q.kind === 'stars');
    const e = Math.sin(Math.PI * (hr - 5.6) / 13.4);                    // Sonnenhöhe −1..1, Aufgang 5:36, Untergang 19:00
    const low = G.clamp(1 - e / 0.45, 0, 1);                             // 1 = am Horizont
    sun.x = 0.78 - 0.5 * G.clamp((hr - 5.6) / 13.4, 0, 1); sun.y = 0.46 - 0.45 * e;
    sun.r = (sceneDef.sky.sun?.r ?? 26) * (1 + 0.3 * low); sun.color = G.mix('#fff6d8', '#ff5a2a', low ** 1.4); sun.glowColor = G.mix('#fff0c0', '#ff7a3a', low);
    sun.glow = 0.7 + 0.6 * low; sun.alpha = G.clamp((e + 0.12) / 0.1, 0, 1);
    const night = G.clamp((-e + 0.02) / 0.22, 0, 1);
    const mh = (hr + 24 - 18.5) % 24, me = Math.sin(Math.PI * mh / 12.5);  // Mond: geht 18:30 auf, steht nachts hoch
    moon.x = 0.24 + 0.46 * G.clamp(mh / 12.5, 0, 1); moon.y = 0.56 - 0.3 * me; moon.alpha = mh < 12.5 ? G.clamp(me / 0.12, 0, 1) * (0.35 + 0.65 * night) : 0;
    moon.shadowColor = scene.scene.atmosphere.sky[1];
    stars.alpha = night * 0.9;
    const src = sun.alpha > 0.05 ? sun : moon;
    scene.scene.light = { x: src.x, y: src.y, color: col('light', '#ffd0a0'), strength: num('lightStrength', 0.4) * (src === sun ? sun.alpha : moon.alpha), radius: 0.75 };
  }
  for (const fb of scene.scene.fogs || []) {
    fb.color = col(fb.kind === 'cloud' ? 'cloud' : 'mist', '#e9eef0');
    if (!S.manualFog) fb.density = fb.full * (fb.kind === 'cloud' ? num('cloudAmount', 1) : num('fog', 1)) * S.fogAmount;
  }
  if (scene.scene.fog && profile.fog && !S.manualFog) {
    const k = profile.fog.keys;
    scene.setFog({ base: sampleKeys(k, S.hour, 'base', 0), top: sampleKeys(k, S.hour, 'top', 200), density: sampleKeys(k, S.hour, 'density', 0.9) });
  }
  const sunLayer = scene.layer('sun');
  if (sunLayer) { const e = Math.sin(Math.PI * (S.hour - 5.2) / 14.5); sunLayer.y = 30 + 560 * e; sunLayer.visible = e > -0.08 && S.hour > 4.5 && S.hour < 20.5; }
}

// ---------- Simulationsschritt ----------
function viewRect() {
  const a = scene.toWorld(0, 0), b = scene.toWorld(LOGICAL_W, LOGICAL_H);
  return { x0: a.x - 150, x1: b.x + 150, h0: Math.min(b.h, 0) - 20, h1: a.h + 40 };
}

function step(dt) {
  if (S.dayRuns) { S.hour = (S.hour + S.dayRuns * dt) % 24; applyTime(); }
  const sdt = dt * S.timeScale;
  clock += sdt;
  const v = viewRect();

  if (!balloon.dragging && S.drift) {
    const a = wind(balloon.x, balloon.h);
    const half = sceneDef.worldHalfWidth ?? 2000;   // die Kulisse ist endlich: am Rand bleibt der Ballon stehen
    balloon.x = G.clamp(balloon.x + a.u * sdt, -half, half); balloon.h = Math.max(groundAt(balloon.x), balloon.h + a.w * sdt * 0.5);
  }
  balloon.layer.x = balloon.x; balloon.layer.y = balloon.h;

  // Windstreifen
  while (streaks.length < S.streakCount) streaks.push(spawnStreak(v, true));
  streaks.length = Math.min(streaks.length, S.streakCount);
  for (let i = 0; i < streaks.length; i++) {
    const p = streaks[i];
    const a = wind(p.x, p.h);
    p.x += a.u * sdt; p.h += a.w * sdt; p.age += dt; p.u = a.u;
    if ((p.tick = (p.tick || 0) + 1) % 2 === 0) { p.trail.push(p.x, p.h); if (p.trail.length > 26) p.trail.splice(0, 2); }
    if (p.age > p.life || p.x < v.x0 || p.x > v.x1 || p.h < groundAt(p.x) + 1 || p.h > v.h1) streaks[i] = spawnStreak(v, false);
  }
  // Rauch
  if (S.smoke) for (const cx of sceneDef.chimneys || []) if (cx > v.x0 && cx < v.x1 && rand() < dt * 2.5) puffs.push({ x: cx, h: groundAt(cx) + 14, age: 0, r: 2 + rand() * 2 });
  for (const p of puffs) { const a = wind(p.x, p.h); p.x += a.u * sdt; p.h += (1.1 + a.w) * sdt; p.age += sdt; }
  puffs = puffs.filter((p) => p.age < 70);
  // Pilotballone: steigen gleichmäßig, der Wind schiebt sie – die Spur zeigt das Windprofil
  for (const p of pibals) {
    const a = wind(p.x, p.h); p.x += a.u * sdt; p.h += (3 + a.w) * sdt; p.next -= sdt;
    if (p.next <= 0) { p.trail.push([p.x, p.h]); p.next = 6; }
  }
  pibals = pibals.filter((p) => p.h < 1100);
  // Statisten – alle hängen am selben Windfeld
  for (const o of others) {
    const a = wind(o.x, o.h); o.x += a.u * sdt; o.h = Math.max(groundAt(o.x) + 2, o.h + a.w * sdt * 0.3);
    if (o.x < balloon.x - 1500) o.x += 3000; if (o.x > balloon.x + 1500) o.x -= 3000;
    o.layer.x = o.x; o.layer.y = o.h; o.layer.visible = S.setPieces;
  }
  for (const [b, air] of [[birds, 9], [plane, 42]]) {
    const a = wind(b.x, b.h); b.x += (b.dir * air + a.u) * sdt; b.h += a.w * sdt * 0.2;
    if (b.x > balloon.x + 1700) { b.dir = -1; } if (b.x < balloon.x - 1700) { b.dir = 1; }
    b.h = Math.max(groundAt(b.x) + 60, b.h);
  }
  // Nebel und Wolken ziehen mit dem Wind ihrer Höhe: unten und oben oft in Gegenrichtung – so sieht man die Schichten
  for (const fb of scene.scene.fogs || []) fb.offset += wind(scene.camera.x, fb.windHeight).u * sdt * 0.6;
  scene.update(dt);
}

function spawnStreak(v, anywhere) {
  const x = v.x0 + rand() * (v.x1 - v.x0);
  const g = groundAt(x), h = g + 4 + rand() ** 1.3 * Math.max(60, v.h1 - g);
  return { x, h, age: anywhere ? rand() * 4 : 0, life: 3 + rand() * 4, trail: [], u: 0 };
}

function releasePibal() { pibals.push({ x: balloon.x + 20, h: groundAt(balloon.x + 20) + 2, trail: [], next: 0 }); }

// ---------- Zeichnen hinter und vor dem Ballon ----------
function paintBehind({ ctx: c, toScreen }) {
  const col = sceneDef.markColors || sceneDef.windColors || { plus: '#b4572f', minus: '#2e6f9a' };
  if (S.plumb) { // Lot zum Boden mit Marken alle 50 m: Höhe auf einen Blick, ohne Zahl
    const g = groundAt(balloon.x), a = toScreen(balloon.x, balloon.h), b = toScreen(balloon.x, g);
    c.strokeStyle = 'rgba(40,30,40,0.55)'; c.lineWidth = 1.4; c.setLineDash([5, 5]);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]);
    for (let m = 50; g + m < balloon.h; m += 50) {
      const p = toScreen(balloon.x, g + m), big = m % 100 === 0;
      cut(c, [[p.x - (big ? 9 : 5), p.y - 1.5], [p.x + (big ? 9 : 5), p.y - 1.5], [p.x + (big ? 9 : 5), p.y + 1.5], [p.x - (big ? 9 : 5), p.y + 1.5]], big ? '#3a2e3a' : '#7a6a70', 1.2);
    }
    const k = G.clamp(1 - (balloon.h - g) / 500, 0.25, 1);   // Bodenschatten: je höher, desto kleiner und blasser
    c.fillStyle = `rgba(30,20,30,${0.35 * k})`; c.beginPath(); c.ellipse(b.x, b.y + 2, 16 * k + 5, 3.5 * k + 1.5, 0, 0, Math.PI * 2); c.fill();
  }
  if (S.flags) for (const fx of sceneDef.flags || []) {
    const g = groundAt(fx), base = toScreen(fx, g), top = toScreen(fx, g + 15), u = wind(fx, g + 15).u;
    c.strokeStyle = '#4a3a34'; c.lineWidth = 2; c.beginPath(); c.moveTo(base.x, base.y); c.lineTo(top.x, top.y); c.stroke();
    const len = (5 + Math.min(9, Math.abs(u)) * 3.2) * Math.sign(u || 1) * top.k, droop = Math.max(0, 9 - Math.abs(u) * 2.2) * top.k;
    const rip = Math.sin(clock * 0.9 + fx) * 2;
    cut(c, [[top.x, top.y], [top.x + len, top.y + 3 + droop + rip], [top.x, top.y + 8 * top.k]], u >= 0 ? col.plus : col.minus, 1.6);
  }
  if (S.smoke) for (const p of puffs) {
    const s = toScreen(p.x, p.h), r = Math.min(9, (p.r + p.age * 0.1) * s.k * 0.6), a = Math.max(0, 1 - p.age / 70);
    c.globalAlpha = a * 0.35; c.fillStyle = '#efe6dc'; c.beginPath(); c.arc(s.x, s.y, r, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  }
  for (const cx of sceneDef.chimneys || []) { const g = groundAt(cx), a = toScreen(cx, g), k = a.k; cut(c, [[a.x - 3 * k, a.y], [a.x - 2.4 * k, a.y - 14 * k], [a.x + 2.4 * k, a.y - 14 * k], [a.x + 3 * k, a.y]], '#8a4a34', 1.4); }
  if (S.setPieces) {
    const flap = Math.floor(clock * 1.5) % 2 ? 1 : -0.4;       // Flügelschlag in Stufen (Stop-Motion)
    for (let i = 0; i < 7; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      const s = toScreen(birds.x - birds.dir * row * 13, birds.h + side * row * 7), w = 6 * s.k;
      cut(c, [[s.x - w, s.y - w * 0.5 * flap], [s.x, s.y], [s.x + w, s.y - w * 0.5 * flap], [s.x, s.y + w * 0.35]], '#2e2a33', 1.1);
    }
    const p = toScreen(plane.x, plane.h), d = plane.dir, m = 2.2 * p.k;
    cut(c, [[-14, 0], [-10, -2], [8, -2], [14, 0], [8, 2], [-10, 2]].map(([x, y]) => [p.x + x * m * d, p.y + y * m]), '#f7ead6', 1.6);
    cut(c, [[-3, -2], [2, -2], [-1, -6], [-5, -6]].map(([x, y]) => [p.x + x * m * d, p.y + y * m]), '#d8432e', 1.2);
    cut(c, [[-14, -1], [-11, -1], [-13, -6], [-15, -6]].map(([x, y]) => [p.x + x * m * d, p.y + y * m]), '#d8432e', 1.2);
  }
}

function paintFront({ ctx: c, toScreen, view }) {
  const col = sceneDef.windColors || { plus: '#b4572f', minus: '#2e6f9a' };
  if (S.streaks) { // Windfäden: leuchtende Spuren ohne Rand, vorn hell, hinten verblassend. Länge = Tempo, Farbe = Richtung
    c.lineCap = 'round'; c.globalCompositeOperation = 'screen';
    for (const p of streaks) {
      const n = p.trail.length; if (n < 6) continue;
      const fadeA = Math.min(1, p.age / 0.8, (p.life - p.age) / 0.9);
      if (fadeA <= 0) continue;
      c.strokeStyle = p.u >= 0 ? col.plus : col.minus;
      let prev = toScreen(p.trail[0], p.trail[1]);
      for (let i = 2; i <= n; i += 2) {
        const s = i < n ? toScreen(p.trail[i], p.trail[i + 1]) : toScreen(p.x, p.h), t = i / n;
        c.globalAlpha = fadeA * t * t * 0.85; c.lineWidth = 0.6 + 1.8 * t;
        c.beginPath(); c.moveTo(prev.x, prev.y); c.lineTo(s.x, s.y); c.stroke(); prev = s;
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  for (const p of pibals) {
    c.strokeStyle = 'rgba(60,30,30,0.5)'; c.lineWidth = 1.2; c.setLineDash([2, 4]); c.beginPath();
    p.trail.forEach(([x, h], i) => { const s = toScreen(x, h); i ? c.lineTo(s.x, s.y) : c.moveTo(s.x, s.y); }); c.stroke(); c.setLineDash([]);
    for (const [x, h] of p.trail) { const s = toScreen(x, h); c.fillStyle = '#fbf7ee'; c.beginPath(); c.arc(s.x, s.y, 3.4, 0, Math.PI * 2); c.fill(); c.fillStyle = '#d8432e'; c.beginPath(); c.arc(s.x, s.y, 2, 0, Math.PI * 2); c.fill(); }
    const s = toScreen(p.x, p.h);
    cut(c, Array.from({ length: 12 }, (_, i) => [s.x + Math.cos(i / 12 * 6.283) * 6, s.y + Math.sin(i / 12 * 6.283) * 7]), '#d8432e', 1.8);
  }
  const mark = sceneDef.markColors || col;
  if (S.ladder) { // Windleiter am linken Rand: je Schicht ein Papierpfeil, Länge = Tempo, Seite = Richtung
    const L = field.layers(windT(), scene.camera.x), g = groundAt(scene.camera.x), x0 = 64;
    c.fillStyle = 'rgba(251,247,238,0.5)'; c.fillRect(x0 - 1.5, 0, 3, view.h);
    L.forEach((l) => {
      const off = l.followTerrain ? g : 0;
      const yTop = l.to == null ? 0 : toScreen(0, l.to + off).y, yBot = toScreen(0, Math.max(l.from, 0) + off).y;
      if (l.to != null) cut(c, [[x0 - 12, yTop - 1.5], [x0 + 12, yTop - 1.5], [x0 + 12, yTop + 1.5], [x0 - 12, yTop + 1.5]], '#3a2e3a', 1.2);
      const y = G.clamp((Math.max(yTop, 20) + Math.min(yBot, view.h - 20)) / 2, 26, view.h - 26);
      if (yBot < 0 || yTop > view.h) return;
      const u = wind(scene.camera.x, (l.to == null ? l.from + 120 : (Math.max(l.from, 0) + l.to) / 2) + off).u;
      const len = 10 + Math.min(10, Math.abs(u)) * 4.6, d = Math.sign(u) || 1;
      if (Math.abs(u) < 0.6) { cut(c, Array.from({ length: 10 }, (_, i) => [x0 + Math.cos(i / 10 * 6.283) * 6, y + Math.sin(i / 10 * 6.283) * 6]), '#8a7f84', 1.6); return; }
      cut(c, [[x0, y - 5], [x0 + d * len, y - 5], [x0 + d * len, y - 11], [x0 + d * (len + 14), y], [x0 + d * len, y + 11], [x0 + d * len, y + 5], [x0, y + 5]], u >= 0 ? mark.plus : mark.minus, 2);
    });
  }
  if (S.hitboxes) { // Trefferformen: die glatte Vorlage, nicht die Schnittkante
    c.strokeStyle = '#00e5ff'; c.lineWidth = 1.5; c.setLineDash([4, 3]);
    for (const l of scene.scene.layers) if ((l.depth ?? 0) === 0) for (const poly of scene.hitShape(l)) {
      c.beginPath(); poly.forEach(([x, h], i) => { const s = toScreen(x, h); i ? c.lineTo(s.x, s.y) : c.moveTo(s.x, s.y); }); c.closePath(); c.stroke();
    }
    c.setLineDash([]);
  }
}

// ---------- Bedienleiste ----------
function settings() {
  return {
    location: S.location, hour: S.hour, timeScale: S.timeScale,
    view: { ...scene.scene.view, zoom: scene.camera.zoom }, style: scene.scene.style, atmosphere: scene.scene.atmosphere, fog: scene.scene.fog || null,
    post: post.params, light: scene.scene.light || null, bodies: scene.scene.bodies || null, fogs: scene.scene.fogs || null,
    layers: scene.scene.layers.filter((l) => !/^(balloon|other-)/.test(l.id)).map(({ dynamicKey, ...l }) => l),
    show: { streaks: S.streaks, streakCount: S.streakCount, smoke: S.smoke, flags: S.flags, ladder: S.ladder, plumb: S.plumb, setPieces: S.setPieces },
  };
}

function buildGui() {
  if (SHOT) return;
  if (gui) gui.destroy();
  gui = new GUI({ title: 'Sandkasten', width: 310 });
  const inv = () => scene.invalidate();
  const f1 = gui.addFolder('Ort und Zeit');
  f1.add(S, 'location', PROFILE_IDS).name('Ort').onChange((v) => setLocation(v));
  f1.add(S, 'hour', 0, 24, 0.05).name('Tageszeit (h)').onChange(applyTime).listen();
  f1.add(S, 'dayRuns', 0, 2, 0.05).name('Tag läuft (h/s)');
  f1.add(S, 'timeScale', 1, 30, 1).name('Zeitraffer Wind');
  f1.add(S, 'paused').name('Pause').listen();
  const fd = gui.addFolder('Echte Winddaten (Open-Meteo)').close();
  fd.add(S, 'lat', -90, 90, 0.001); fd.add(S, 'lon', -180, 180, 0.001); fd.add(S, 'date').name('Datum JJJJ-MM-TT');
  fd.add({ load: async () => {
    S.dataStatus = 'lade …';
    const p = await importProfile({ lat: S.lat, lon: S.lon, date: S.date, axisDeg: profile.axisDeg, terrain: profile.terrain, fallback: () => loadProfile(sceneDef.profile) });
    if (!p.fallback && profile.terrain) p.terrain = profile.terrain;
    await setLocation(S.location, p);
    S.dataStatus = p.fallback ? `kein Netz – handgebautes Profil (${p.fallbackReason})` : `echte Daten vom ${p.date}, ${p.layers.length} Schichten`;
  } }, 'load').name('laden');
  fd.add(S, 'dataStatus').name('Stand').listen().disable();
  const f2 = gui.addFolder('Wind zeigen');
  f2.add(S, 'streaks').name('Windstreifen'); f2.add(S, 'streakCount', 20, 600, 10).name('Anzahl');
  f2.add({ p: releasePibal }, 'p').name('Pilotballon steigen lassen (P)');
  f2.add(S, 'smoke').name('Rauch'); f2.add(S, 'flags').name('Fahnen'); f2.add(S, 'ladder').name('Windleiter am Rand');
  f2.add(S, 'plumb').name('Höhenlot'); f2.add(S, 'setPieces').name('Statisten'); f2.add(S, 'hitboxes').name('Trefferformen');
  f2.add(S, 'drift').name('Ballon treibt'); f2.add(balloon, 'h', 0, 900, 1).name('Ballonhöhe (m)').listen();
  const st = scene.scene.style, f3 = gui.addFolder('Papier-Stil').close();
  const R = { edge: [0, 10, 0.1], rough: [0, 6, 0.1], facet: [0, 60, 1], shadowBlur: [0, 30, 0.5], shadowDx: [-20, 20, 0.5], shadowDy: [-20, 20, 0.5], shadowAlpha: [0, 1, 0.01], grain: [0, 0.6, 0.01], halftone: [0, 1, 0.01], halftoneSize: [3, 16, 1], misregister: [0, 6, 0.1], swayPx: [0, 6, 0.1], stepFps: [0, 30, 1], photoWash: [0, 1, 0.01], photoSaturate: [0, 2, 0.01] };
  for (const k of Object.keys(DEFAULT_STYLE)) { const c = typeof st[k] === 'string' ? f3.addColor(st, k) : f3.add(st, k, ...(R[k] || [])); c.onChange(inv); }
  const A = scene.scene.atmosphere, f4 = gui.addFolder('Luft und Tiefe').close();
  f4.add(S, 'manualAtmosphere').name('von Hand (sonst Tageszeit)').onChange(applyTime);
  f4.addColor(A.sky, 0).name('Himmel oben').listen(); f4.addColor(A.sky, 1).name('Himmel unten').listen();
  f4.addColor(A, 'haze').name('Dunstfarbe').listen(); f4.add(A, 'hazeStrength', 0, 1, 0.01).name('Dunst').listen(); f4.add(A, 'hazeCurve', 0.3, 3, 0.05).name('Dunst-Kurve');
  f4.addColor(A, 'ambient').name('Abendlicht').listen(); f4.add(A, 'ambientStrength', 0, 0.9, 0.01).name('Abdunkeln').listen();
  f4.add(A, 'farScale', 0.2, 1, 0.01).name('Größe in der Ferne').onChange(inv);
  if (scene.scene.fog) {
    const F = scene.scene.fog, f5 = gui.addFolder('Nebelband').close();
    f5.add(S, 'manualFog').name('von Hand (sonst Tageszeit)').onChange(applyTime);
    f5.add(F, 'base', 0, 400, 5).name('Unterkante (m)').listen(); f5.add(F, 'top', 0, 600, 5).name('Oberkante (m)').listen();
    f5.add(F, 'density', 0, 1, 0.01).name('Dichte').listen(); f5.add(F, 'depth', 0, 1, 0.01).name('Tiefe'); f5.add(F, 'veil', 0, 1, 0.01).name('Schleier vorn');
    f5.add(F, 'drift', -20, 20, 0.5).name('zieht (m/s)'); f5.add(F, 'lump', 0, 1, 0.01).name('Fetzen'); f5.addColor(F, 'color').name('Farbe');
  }
  const pv = post.params, fv = gui.addFolder('Videolook (frühes Digitalvideo)');
  fv.add(pv, 'enabled').name('an'); fv.add(pv, 'quality', 0.02, 0.95, 0.01).name('JPEG-Güte'); fv.add(pv, 'generations', 1, 6, 1).name('wie oft kopiert');
  fv.add(pv, 'width', 240, 1280, 16).name('Auflösung (Breite)').onChange((w) => { pv.height = Math.round(w * 9 / 16); });
  fv.add(pv, 'bloom', 0, 1, 0.01).name('Überstrahlen'); fv.add(pv, 'interlace', 0, 1, 0.01).name('Zeilensprung'); fv.add(pv, 'chromaShift', 0, 6, 0.1).name('Farbsaum');
  fv.add(pv, 'vignette', 0, 0.8, 0.01).name('Randabschattung'); fv.add(pv, 'smooth').name('weich skalieren');
  if (scene.scene.fogs) {
    const fn = gui.addFolder('Nebel und Wolken');
    fn.add(S, 'fogAmount', 0, 1.6, 0.01).name('Menge').onChange(applyTime);
    scene.scene.fogs.forEach((fb, i) => { const f = fn.addFolder(`${fb.kind} ${i + 1} (Tiefe ${fb.depth})`).close(); f.add(fb, 'full', 0, 1, 0.01).name('Dichte').onChange(applyTime); f.add(fb, 'top', 0, 600, 1).name('Oberkante (m)'); f.add(fb, 'lump', 0, 2, 0.01).name('Schwaden'); f.add(fb, 'blur', 0, 1.5, 0.01).name('Weichheit'); f.add(fb, 'windHeight', 0, 800, 5).name('zieht mit Wind in (m)'); });
  }
  if (scene.scene.light) { const fl = gui.addFolder('Licht').close(); fl.add(scene.scene.light, 'radius', 0.1, 1.5, 0.01).name('Reichweite'); }
  const f6 = gui.addFolder('Kamera').close();
  f6.add(scene.camera, 'zoom', 0.4, 2.5, 0.01).name('Zoom').onChange((z) => { scene.scene.view.zoom = z; inv(); });
  f6.add(scene.scene.view, 'anchorY', 0.4, 0.95, 0.01).name('Bodenlinie');
  f6.add(S, 'follow').name('folgt dem Ballon').onChange((v) => scene.follow(v ? () => ({ x: balloon.x, h: balloon.h * 0.55 }) : null));
  const f7 = gui.addFolder('Ebenen').close();
  for (const l of scene.scene.layers) {
    if (/^(balloon|other-)/.test(l.id)) continue;
    const f = f7.addFolder(`${l.id} (Tiefe ${l.depth})`).close();
    l.visible = l.visible ?? true; l.sway = l.sway ?? 0; l.scale = l.scale ?? 1;
    f.add(l, 'visible').name('sichtbar').listen(); f.add(l, 'depth', -0.5, 1, 0.01).name('Tiefe'); f.add(l, 'x', -4000, 4000, 5); f.add(l, 'y', -600, 900, 1).listen();
    f.add(l, 'scale', 0.2, 3, 0.01).name('Größe'); f.add(l, 'sway', 0, 5, 0.1).name('Wackeln');
    if (l.color) f.addColor(l, 'color').name('Farbe');
    if (l.texture) { l.wash = l.wash ?? st.photoWash; f.add(l, 'wash', 0, 1, 0.01).name('Foto einfärben'); ['links', 'oben', 'Breite', 'Höhe'].forEach((n, i) => f.add(l.textureRect, i, 0, 1, 0.01).name(`Fotoausschnitt ${n}`)); }
  }
  gui.add({ copy: async () => {
    const txt = JSON.stringify(settings(), null, 2), out = document.getElementById('out');
    try { await navigator.clipboard.writeText(txt); } catch { out.style.display = 'block'; out.value = txt; out.select(); }
  } }, 'copy').name('Einstellungen als JSON kopieren');
}

// ---------- Eingabe ----------
function pointerWorld(e) {
  const r = display.getBoundingClientRect();
  return scene.toWorld((e.clientX - r.left) * LOGICAL_W / r.width, (e.clientY - r.top) * LOGICAL_H / r.height);
}
display.addEventListener('pointerdown', (e) => { balloon.dragging = true; display.setPointerCapture(e.pointerId); display.style.cursor = 'grabbing'; const p = pointerWorld(e); balloon.x = p.x; balloon.h = Math.max(groundAt(p.x), p.h - 12); });
display.addEventListener('pointermove', (e) => { if (!balloon.dragging) return; const p = pointerWorld(e); balloon.x = p.x; balloon.h = Math.max(groundAt(p.x), p.h - 12); });
display.addEventListener('pointerup', () => { balloon.dragging = false; display.style.cursor = 'grab'; });
addEventListener('keydown', (e) => { if (e.key === 'p' || e.key === 'P') releasePibal(); if (e.key === ' ') { S.paused = !S.paused; e.preventDefault(); } });

// Mit Videolook rechnet die Szene gleich in der kleinen Auflösung – das spart drei Viertel der Pixel.
const LOGICAL_W = display.width, LOGICAL_H = display.height;
function render() {
  const w = post.params.enabled ? post.params.width : LOGICAL_W, h = post.params.enabled ? post.params.height : LOGICAL_H;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  scene.setPixelRatio(canvas.width / LOGICAL_W);
  scene.draw();
}

// ---------- Schleife ----------
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (!S.paused && scene) step(dt);
  if (scene) { render(); post.present(); }
  requestAnimationFrame(frame);
}

// Für das Screenshot-Skript: Ort und Zeit setzen, feste Schritte rechnen, ein Bild zeichnen.
window.__sandbox = {
  ready: setLocation(S.location).then(() => { if (!SHOT) requestAnimationFrame(frame); return true; }),
  async show(loc, hour, seconds = 14) {
    S.hour = hour; S.drift = false; await setLocation(loc); S.hour = hour; applyTime();
    releasePibal();
    for (let i = 0; i < seconds * 30; i++) { step(1 / 30); if (i === 150) releasePibal(); }
    for (let i = 0; i < 2; i++) { render(); post.present(); await post.settle(); }   // zweimal: kein Zeilensprung-Kamm im Standbild
    return settings();
  },
  settings: () => settings(), get scene() { return scene; },
  // Kamerafahrt für Bewegungsproben: Kamera frei setzen, ein paar Schritte rechnen, Bild als JPEG zurückgeben
  async pan(x, h, steps = 2) { scene.follow(null); scene.setCamera(x, h); for (let i = 0; i < steps; i++) step(1 / 30); scene.setCamera(x, h); render(); post.present(); await post.settle(); return display.toDataURL('image/jpeg', 0.9); },
};
