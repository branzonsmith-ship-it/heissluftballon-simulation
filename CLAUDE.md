# CLAUDE.md – Orientierung für KI-Assistenten (und Menschen)

Jedes Teammitglied arbeitet mit dem **eigenen** GitHub- und Claude-Konto. Diese Datei liegt im Repo,
damit jede Claude-Sitzung sich gleich orientiert – egal wessen Konto. Halte sie aktuell, wenn du die
Architektur änderst; sie ist der gemeinsame Kontext des Teams.

## Was ist das?

Eine interaktive Infografik / ein kleines Spiel zur **Wissenschaftskommunikation**: Besucher:innen sollen
intuitiv verstehen, warum ein Heißluftballon fliegt. Kernidee: Warme Luft hat weniger Teilchen pro m³,
ist also leichter; die Hülle verdrängt schwerere Außenluft → Auftrieb. Oben ist die Luft dünner.

Zielgruppe: Laien ohne Physik- oder Chemiekenntnisse. Texte auf Deutsch, kurz, ohne Formeln in der
Oberfläche. Physik so plausibel wie sinnvoll (Modell und Zahlen: `docs/physik.md`).

## Gestaltungsprinzipien (vom Team festgelegt)

1. **Schritt für Schritt.** Sieben Lehrtafeln, dann Tafel VIII: der Parcours. Jede führt genau eine Idee und höchstens ein neues Werkzeug ein.
   Die nächste Tafel öffnet sich erst, wenn die Aufgabe gemeistert ist. Nichts zeigen, was noch nicht dran ist.
2. **Wenig Text, wenig Knöpfe.** Einführungssatz blendet langsam ein und wieder aus. Danach nur: Aufgabe oben,
   ein Erzähler-Satz unten („Fig. 1. …“), der live sagt, was geschieht und warum (`src/ui/narrator.js`).
4. **Parcours als Ziel.** Ein Ballon wirkt einfach und langsam – der Reiz ist, ihn durch einen Hindernis-
   parcours zu steuern, nur mit Flamme, Ventil und der Wahl der Windschicht. Die Diagramme (Wärme, Waage,
   Steigen, Winde, Strecke) sind das Cockpit, das man unter Zeitdruck lesen muss – so wird die Physik intuitiv.
   Strecken sind Daten (`docs/parcours.md`), damit später echte Orte importiert werden können.
3. **Kupferstich-Look.** Handkolorierter Stich des 18./19. Jh.: Papier, Druckerschwärze, Schraffur statt
   Flächen, zwei Lavierungen (Rötel = warm, Preußischblau = kalt), Serifenschrift IM Fell, Buchstaben-Legende
   (A, B), Nebenfiguren mit „Fig.“-Unterschrift. Alles selbst gezeichnet; Archivtafeln nur als Vorlage
   (`docs/bildquellen.md`). Keine Emojis, keine modernen UI-Elemente.

## Starten

- `index.html` doppelklicken – läuft direkt aus dem Dateisystem, **kein Build, keine Abhängigkeiten**.
- `index.html#alle` schaltet alle Tafeln frei; `index.html#<tafel-id>` springt direkt hin.
  Fortschritt liegt im `localStorage` (Schlüssel `hb-gemeistert`).
- Online: GitHub Pages, wird bei jedem Merge in `main` automatisch veröffentlicht.
- Tests: `node tests/structure.test.js`, `node tests/physics.test.js`, `node tests/lessons.test.js`
  (Node ≥ 18, kein npm).

## Architektur

Klassische `<script>`-Dateien (keine ES-Module, damit `file://` funktioniert). Jede Datei hängt sich an
den globalen Namensraum `HB` und ist in `(function (HB) { ... })(globalThis.HB = globalThis.HB || {});`
gekapselt. Ladereihenfolge steht in `index.html` und ist wichtig.

```
src/state.js            Zustandsvertrag: createState()  ← zuerst lesen
src/physics/            reine Funktionen, kein DOM, läuft in Node
  constants.js          alle Modellparameter mit Einheiten
  atmosphere.js         Temperatur, Druck, Dichte, Wind über Höhe
  balloon.js            step(state, dt), computeDerived(state)
src/render/             Canvas-Zeichnung (liest nur)
  theme.js              Farben aus CSS-Variablen
  engraving.js          Stich-Werkzeuge: Papier, hatch(), stipple(), label(), arrow()
  scene.js              Himmel, Wolken, Landschaft, Ballon, Luftteilchen, Kraftpfeile A/B
  figures.js            Nebenfiguren: Fig. 2 Luft-Waage, Fig. 3 Thermometer
  course.js             Parcours-Szene: Parallaxe, Hindernisse, maßstäblicher Ballon
  cockpit.js            Parcours-Instrumente I–V (Wärme, Waage, Steigen, Winde, Strecke)
src/ui/                 DOM über dem Canvas
  dom.js                kleine Helfer
  narrator.js           narrate(state) → ein Satz in Alltagssprache (rein, in Node getestet)
  plate.js              Tafelkopf, Tafel-Leiste I–VII, Einführung, Aufgabe, Siegel „Gemeistert“
  controls.js           Flamme, Ventil, Zeit, Regler – nur was state.unlocked erlaubt
src/lessons/            Lehrinhalte: registry.js (Liste + Fortschritt) und eine Datei pro Tafel
src/courses/            Parcours: registry.js, play.js (Boden, Kollision, Ziel), eine Datendatei pro Strecke
src/main.js             verdrahtet alles, Spielschleife (feste Physik-Schrittweite 1/60 s)
styles/theme.css        Design-Tokens (Papier, Tinte, Lavierungen, Schrift) – auch für den Canvas
styles/plate.css        Layout der Tafel
assets/fonts/           IM Fell English (OFL), offline eingebunden
tools/screenshots.js    Screenshots aller Tafeln (Playwright) für Vergleiche und Reviews
docs/handoffs/          eigenständige Aufträge für weitere KI-Sitzungen
```

## Zustandsvertrag (`src/state.js`)

Ein einziges Objekt `state`. **Jedes Feld hat genau einen Besitzer, der es schreiben darf.**

| Feld | Inhalt | schreibt |
|---|---|---|
| `time` | Simulationszeit (s) | physics |
| `params` | groundTemp (K), windSpeed (m/s), windLayers ([{from,to,speed}] im Parcours), volume (m³), emptyMass (kg), passengers | ui/controls (Regler), Tafel beim Laden |
| `balloon` | x, altitude (m), vx, vy (m/s), innerTemp (K), onGround, maxAltitude | physics |
| `controls` | burner, vent, paused, timeScale | ui/controls (Tafel setzt Startwerte) |
| `unlocked` | `controls: ['burner','vent','time']`, `params: ['passengers','groundTemp','volume','windSpeed']`, `figures: ['particles','lens','forces','band','scale','thermometer']` | main, aus `lesson.unlocks` |
| `derived` | outsideTemp, pressure, rhoOut, rhoIn, mass, liftKg, netKg, equilibriumTemp, overheated, forces{buoyancy, innerAirWeight, weight, dragY, dragX, ground, netY} | physics |
| `events` | `{type: 'liftoff'|'touchdown', time, …}` dieses Frames | physics schreibt, main leert |
| `course` | `{def, crashed, crashReason, won, bestX}` nur in Tafel VIII | src/courses/play.js |
| `lesson`, `lessonState` | aktive Tafel; deren Fortschritt `{task, progress 0–1, done, lesson, warn}` | main / die Tafel |

Einheiten intern immer SI (K, m, s, kg, N). Umrechnung in °C nur in der Anzeige.
Neues Feld? In `createState()` mit Einheit kommentieren **und** hier in die Tabelle.

## Typische Aufgaben

**Tafel hinzufügen oder ändern** – Datei `src/lessons/NN-<id>.js`, Script-Tag in `index.html` vor `main.js`
(Reihenfolge der Tags = Reihenfolge der Tafeln):
```js
HB.lessons.register({
  id: 'meine-tafel',                  // auch URL-Anker
  numeral: 'VIII', title: 'Titel',
  intro: 'Ein Satz, der neugierig macht.',
  unlocks: { controls: ['burner'], params: [], figures: ['particles'] },  // nur das Neue + Nötige
  initial: { params: {…}, balloon: {…}, controls: {…} },                  // wird in createState gemischt
  update(state, events, st, dt) {    // jeden Frame; st = state.lessonState
    st.task = 'Aufgabe in einem Satz';  st.progress = 0.4;             // 0–1 oder null
    if (geschafft) { st.done = true; st.lesson = 'Was man gelernt hat, in zwei Sätzen.'; }
  },
});
```
Dann in `tests/lessons.test.js` prüfen, dass die Tafel lösbar ist.

**Parcours bauen** – neue Datei `src/courses/<id>.js` nach `docs/parcours.md`, Script-Tag nach
`src/courses/play.js`, eine Tafel mit `mode: 'course', course: '<id>'`. In `tests/lessons.test.js`
mit einem Höhenplan beweisen, dass die Strecke lösbar ist. Physik-Schritt bekommt die Bodenhöhe:
`step(state, dt, groundHeight)`.

**Erzähler-Sätze ändern** – `src/ui/narrator.js`. Regeln: Alltagssprache, eine Ursache und eine Wirkung,
Zahlen nur in °C und kg, keine Fachwörter ohne Erklärung.

**Nebenfigur hinzufügen** – Funktion in `src/render/figures.js` (mit `frame(…, 'Fig. N. …')`), Namen in
`figures` einer Tafel aufnehmen, in `scene.js` bei `has('…')` zeichnen.

**Regler hinzufügen** – Eintrag in `DIALS` in `src/ui/controls.js`, Feld in `state.params`, und in den
`unlocks.params` der Tafel, ab der er erscheinen soll.

**Farben/Design ändern** – Farben nur in `styles/theme.css`; der Canvas liest dieselben Variablen über
`HB.render.theme.color('--name', fallback)`. Zeichenstil in `src/render/engraving.js` (Schraffur,
Pfeile, Beschriftung) – Änderungen dort wirken überall.

**Physik ändern** – Konstanten in `constants.js`, Formeln in `balloon.js`/`atmosphere.js`, danach
`node tests/physics.test.js`, und `docs/physik.md` nachziehen.

**Wind (geplant)** – `params.windSpeed` und das Windprofil `atmosphere.windAt()` existieren schon; Physik
treibt den Ballon horizontal, Szene zeigt Drift, Regler ab Tafel VII. Offen: Windrichtung je Höhe, Tafel „Zielfahrt“.

## Konventionen

- Oberfläche und Kommentare Deutsch, Bezeichner Englisch. Dezimalkomma in der Anzeige.
- Keine externen Bibliotheken, kein CDN, kein Build-Schritt. Läuft offline.
- Render- und UI-Code schreibt nie in `state` außer in die Felder, die ihm laut Tabelle gehören.
- Physik importiert nichts aus `render/` oder `ui/` und fasst kein DOM an.
- Kleine, fokussierte PRs. Siehe `CONTRIBUTING.md`.

## Konfliktträchtige Dateien

`index.html` (Script-Liste), `src/state.js` und `src/render/scene.js` ändern oft beide Personen. Dort nur Zeilen ergänzen,
nichts umsortieren; bei Konflikten beide Zeilen behalten.
