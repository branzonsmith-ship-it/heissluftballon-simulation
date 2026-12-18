# CLAUDE.md – Orientierung für KI-Assistenten (und Menschen)

Jedes Teammitglied arbeitet mit dem **eigenen** GitHub- und Claude-Konto. Diese Datei liegt im Repo,
damit jede Claude-Sitzung sich gleich orientiert – egal wessen Konto. Halte sie aktuell, wenn du die
Architektur änderst; sie ist der gemeinsame Kontext des Teams.

## Was ist das?

Eine interaktive Infografik / ein kleines Spiel zur **Wissenschaftskommunikation**: Besucher:innen sollen
intuitiv verstehen, warum ein Heißluftballon fliegt. Kernidee: Warme Luft hat weniger Teilchen pro m³,
ist also leichter; die Hülle verdrängt schwerere Außenluft → Auftrieb. Oben ist die Luft dünner.

Zielgruppe: Laien. Texte auf Deutsch, kurz, ohne Formeln in der Oberfläche. Physik so plausibel wie
sinnvoll (Modell und Zahlen: `docs/physik.md`).

## Starten

- `index.html` doppelklicken – läuft direkt aus dem Dateisystem, **kein Build, keine Abhängigkeiten**.
- Online: GitHub Pages, wird bei jedem Merge in `main` automatisch veröffentlicht.
- Tests: `node tests/physics.test.js` und `node tests/structure.test.js` (Node ≥ 18, kein npm).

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
src/render/             Canvas-Zeichnung der Hauptszene (liest nur)
  theme.js              Farben aus CSS-Variablen, Farbskalen
  scene.js              Himmel, Landschaft, Ballon, Teilchen, Kraftpfeile
src/ui/                 Seitenleiste, je Panel eine Datei mit create…(root, app) → { update(state, dt) }
  controls.js           Brenner, Ventil, Zeitraffer, Ansicht
  parameters.js         Schieberegler (Außentemp., Personen, Volumen, Wind)
  readouts.js           Messwerte + "Waage" Tragkraft vs. Gewicht
  air-lens.js           Luft-Lupe: 1 m³ innen vs. außen
  chart.js              Verlauf Höhe/Temperatur
  scenario-panel.js     Szenario-Auswahl und Aufgabentext
src/scenarios/          Lehrinhalte, eine Datei pro Szenario + registry.js
src/main.js             verdrahtet alles, Spielschleife (feste Physik-Schrittweite 1/60 s)
styles/theme.css        Design-Tokens (Farben, Radius, Schrift) – auch für den Canvas
styles/layout.css       Layout der Seite
```

## Zustandsvertrag (`src/state.js`)

Ein einziges Objekt `state`. **Jedes Feld hat genau einen Besitzer, der es schreiben darf.**

| Feld | Inhalt | schreibt |
|---|---|---|
| `time` | Simulationszeit (s) | physics |
| `params` | groundTemp (K), windSpeed (m/s), volume (m³), emptyMass (kg), passengers | ui/parameters, Szenario beim Laden |
| `balloon` | x, altitude (m), vx, vy (m/s), innerTemp (K), onGround, maxAltitude | physics |
| `controls` | burner, vent, paused, timeScale | ui/controls |
| `view` | showForces, showParticles, thermal | ui/controls |
| `derived` | outsideTemp, pressure, rhoOut, rhoIn, mass, liftKg, netKg, equilibriumTemp, overheated, forces{buoyancy, innerAirWeight, weight, dragY, dragX, ground, netY} | physics |
| `events` | `{type: 'liftoff'|'touchdown', time, …}` dieses Frames | physics schreibt, main leert |
| `scenario`, `scenarioState` | aktives Szenario, dessen privater Speicher | main / das Szenario |

Einheiten intern immer SI (K, m, s, kg, N). Umrechnung in °C nur in der Anzeige.
Neues Feld? In `createState()` mit Einheit kommentieren **und** hier in die Tabelle.

## Typische Aufgaben

**Szenario hinzufügen** – neue Datei `src/scenarios/<id>.js`, Script-Tag in `index.html` vor `main.js`:
```js
HB.scenarios.register({
  id: 'mein-szenario',                 // auch URL-Anker: index.html#mein-szenario
  title: '6 · Titel',
  intro: 'Ein, zwei Sätze Erklärung.',
  initial: { params: {…}, balloon: {…}, controls: {…} },   // wird in createState gemischt
  update(state, events, st, dt) {      // jeden Frame; st = state.scenarioState
    st.message = 'Aktuelle Aufgabe';   // optional st.success = 'Glückwunsch-Text'
  },
});
```

**Panel hinzufügen** – `src/ui/<name>.js` mit `HB.ui.create<Name>(root, app)` → `{ update(state, dt) }`,
`<section>` in `index.html`, in `src/main.js` in die `panels`-Liste.

**Farben/Design ändern** – nur `styles/theme.css`. Canvas liest dieselben Variablen über
`HB.render.theme.color('--name', fallback)`.

**Physik ändern** – Konstanten in `constants.js`, Formeln in `balloon.js`/`atmosphere.js`, danach
`node tests/physics.test.js`, und `docs/physik.md` nachziehen.

**Wind (geplant)** – `params.windSpeed` und das Windprofil `atmosphere.windAt()` existieren schon; Physik
treibt den Ballon horizontal, Szene zeigt Drift. Offen: Windrichtung je Höhe, Szenario "Zielfahrt".

## Konventionen

- Oberfläche und Kommentare Deutsch, Bezeichner Englisch.
- Keine externen Bibliotheken, kein CDN, kein Build-Schritt. Läuft offline.
- Render- und UI-Code schreibt nie in `state` außer in die Felder, die ihm laut Tabelle gehören.
- Physik importiert nichts aus `render/` oder `ui/` und fasst kein DOM an.
- Kleine, fokussierte PRs. Siehe `CONTRIBUTING.md`.

## Konfliktträchtige Dateien

`index.html` (Script-Liste) und `src/state.js` ändern oft beide Personen. Dort nur Zeilen ergänzen,
nichts umsortieren; bei Konflikten beide Zeilen behalten.
