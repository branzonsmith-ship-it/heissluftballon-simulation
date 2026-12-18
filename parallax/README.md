# parallax/ – Papier-Collage-Kulisse mit Tiefe

Zeichnet Ebenen aus ausgeschnittenem Papier auf ein Canvas: weißer Schnittrand, Schlagschatten, Foto oder Farbfläche innen.
Kennt weder Ballon noch Physik. Keine Abhängigkeiten.

```js
import { createScene } from './parallax/index.js';

const scene = createScene(canvas, {
  atmosphere: { sky: ['#4fbfd8', '#f6e3c0'], haze: '#cfe0ea' },
  fog: { base: 40, top: 200, depth: 0.3, density: 0.9 },
  layers: [
    { id: 'berge', depth: 0.9, y: -60, repeat: 3400, color: '#5b3a86', shape: { kind: 'ridge', style: 'jagged', width: 3400, height: 460 } },
    { id: 'boden', depth: 0, color: '#dcae5e', shape: { kind: 'rect', w: 5000, h: 500, y: -500 } },
  ],
});
scene.follow(() => ({ x: player.x, h: player.h * 0.5 }));   // Kamera folgt weich
function frame(dt) { scene.update(dt); scene.draw(); }
```

## API

| Aufruf | Zweck |
|---|---|
| `createScene(canvas, sceneJSON, opts?)` | Szene anlegen. `opts.baseUrl` für Bildpfade, `opts.maxSpritePx` (Standard 8192) |
| `setCamera(x, h, zoom)` | Kamera setzen. Welt in Metern, `zoom` = px je Meter in der Spielebene |
| `follow(target, rate = 3)` | Kamera folgt `{x, h, zoom?}` oder einer Funktion, die das liefert; `null` schaltet ab |
| `update(dt)` / `draw()` | Zeit weiterdrehen (Wackeln, Nebelzug, Kamera) / ein Bild zeichnen |
| `addLayer(l)`, `removeLayer(l)`, `layer(id)` | Ebenen zur Laufzeit; `x`, `y`, `visible` darf man jederzeit ändern |
| `addPainter(depth, fn)` | eigene Zeichnung zwischen den Ebenen: `fn({ctx, toScreen, cam, view, time})` |
| `toScreen(x, h, depth)`, `toWorld(sx, sy, depth)` | umrechnen |
| `hitShape(id)`, `hitTest(x, h, id)` | Trefferform in Weltmetern: die glatte Vorlage – Schnittkante und Wackeln ändern sie nie |
| `setAtmosphere({…})`, `setFog({…})`, `fogDensityAt(h)` | Licht und Nebel zur Laufzeit |
| `invalidate()` | nach Stil-Änderungen: Papierstücke neu ausschneiden |
| `ready()` | Promise, erfüllt wenn alle Fotos geladen oder als fehlend erkannt sind |

## Ebene

```jsonc
{ "id": "mesa", "depth": 0.66,      // 0 = Spielebene, 1 = Horizont, < 0 = Vordergrund
  "x": 300, "y": -40, "scale": 1,   // Lage in Metern der eigenen Ebene
  "sway": 0.4,                      // Wackeln (× style.swayPx); "step": 12 = Stop-Motion nur für diese Ebene
  "repeat": 2800,                   // kacheln alle 2800 m
  "color": "#a65a34",
  "shape": { "kind": "ridge", "style": "mesa", "width": 2800, "height": 210, "seed": 23 },
  "texture": "assets/photos/x.jpg", "textureRect": [0, 0.35, 1, 0.6], "wash": 0.8 } // Foto in die Form geklebt, zur Farbe hin getönt
```

- Formen: `polygon` (`points`), `rect`, `ellipse`, `cloud`, `terrain` (`points` + `base`), `ridge` mit `style` `rolling | jagged | mesa | cones | cliff`. Mehrere Teile: `shapes: [...]`, jedes mit eigener `color` oder `stripes`.
- Freigestelltes Foto statt Form: `"image": "x.png", "w": 40` (Breite in m), Trefferform dann über `"hit": [[x, y], …]`.
- Fehlt ein Foto, bleibt die Farbfläche – die Szene läuft immer.
- Schalter je Ebene: `haze: false`, `ambient: false`, `shadow: false`, `edge: 0`, `visible: false`.

## Tiefe

`depth` steuert drei Dinge zugleich: Parallaxe (Faktor `1 − depth`), Größe (bis `atmosphere.farScale`) und Luftperspektive
(Mischung zur Dunstfarbe: fern heller, blauer, flauer; dazu Rasterpunkte und Passerversatz). `atmosphere.ambient` dunkelt nahe Ebenen ab (Abend).

Das **Nebelband** (`fog`: `base`, `top` in m, `depth`, `density`, `veil`) verdeckt alles, was tiefer im Bild liegt als `fog.depth`.
`veil` legt zusätzlich einen dünnen Schleier über die Spielebene, damit auch dort etwas im Nebel verschwindet;
`fogDensityAt(h)` sagt dem Spiel, wie dicht es in der Höhe `h` ist.

## Stil (`scene.style`)

`edge`, `edgeColor`, `rough`, `facet` (Schnittkante) · `shadowBlur/Dx/Dy/Alpha` · `grain` · `halftone`, `halftoneSize` ·
`misregister`, `misregisterColor` · `swayPx` · `stepFps` · `photoWash`, `photoSaturate`. Standardwerte: `DEFAULT_STYLE` in `index.js`.

## Himmel, Licht, Nebel, Videolook (zweite Ausbaustufe)

Alles optional und einzeln abschaltbar – jede Angabe ist ein Feld im Szenen-JSON oder ein eigenes Modul.

| Feld / Modul | Wirkung |
|---|---|
| `atmosphere.sky: [..]`, `atmosphere.skyEnd` | Himmelsverlauf mit beliebig vielen Farben; `skyEnd` = Bildhöhe (0..1), auf der die unterste Farbe sitzt |
| `bodies: [{kind: 'sun' \| 'moon' \| 'stars', x, y, r, color, glow, phase, alpha}]` | Sonne/Mond mit Lichthof (x, y als Anteil vom Bild, r in px bei 720 Zeilen), Mond mit Maren, Kratern und Phase; Ebenen verdecken sie |
| `light: {x, y, color, strength, radius}` | Streulicht: nach jeder fernen Ebene legt sich ein Schein um die Lichtquelle – Dunst und Nebel leuchten im Gegenlicht. `light: false` an einer Ebene nimmt sie aus |
| `fogs: [{base, top, depth, density, color, lump, blur, gaps, period, offset, veil}]` | beliebig viele weiche Nebel- und Wolkenbänder je in einer Tiefe. `base: 0` = Bodennebel, `base > 0` = Wolke. `offset` (m) darf der Aufrufer jedes Bild ändern, z. B. mit dem Wind |
| `setPixelRatio(r)` | Szene kleiner rechnen (z. B. 0.5), ohne sie anders zu beschreiben |
| `post.js` → `createPost(display, {width, height, quality, generations, bloom, interlace, chromaShift, vignette})` | „frühes Digitalvideo“: kleine Auflösung, Überstrahlen, Zeilensprung-Kamm, **echte** JPEG-Kompression des Browsers, Farbsaum. Die Szene zeichnet in `post.source`, `post.present()` zeigt das Bild, `post.settle()` wartet auf die Kompression |

Das Licht ist keine physikalische Simulation, sondern drei billige Tricks, die zusammen so wirken: Tönung nach Tiefe, Schein um die Lichtquelle je Ebene, Überstrahlen im Nachgang.

## Grenzen

- Ein Papierstück wird höchstens 8192 px breit vorgerendert; breitere werden weicher. Lange Ebenen besser mit `repeat` kacheln.
- `geometry.js` ist in Node getestet (`node --test parallax/test/*.test.js`), das Zeichnen selbst nur über die Screenshots.
