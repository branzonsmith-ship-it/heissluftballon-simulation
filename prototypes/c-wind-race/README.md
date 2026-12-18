# Prototyp C – Windschicht-Lieferrennen

Zeitrennen mit Lieferungen. Der Ballon kann nur **hoch und runter**; nach links oder rechts trägt ihn allein
der Wind, und der weht in jeder Höhe anders (Windschichten). Weil sich die Luft in der Hülle nur langsam
erwärmt und abkühlt, ist jede Bewegung eine **Vorhersage**: Wer erst sinkt, wenn er über dem Feld ist, ist
schon vorbei. Die Diagramme unten sind das Cockpit.

**Starten:** `index.html` doppelklicken (kein Build). `index.html#3` springt direkt in Strecke 3.

## Spielablauf
- **Vorraum:** Strecke wählen (5 kurze Strecken), Hülle wählen (Klein/Mittel/Groß: Tragreserve gegen Trägheit),
  Windprofil der Strecke ansehen.
- **Halte der Reihe nach:** Abholen (landen, kurz stehen: Pakete +35 kg, Fahrgäste +80 kg), Paket abwerfen
  (`F`, fällt mit dem Wind – oder landen), Absetzen, Ziel. Ladung ändert die Schwebetemperatur sofort.
- **Landen:** sanft = stehen, mittel = Hopser, hart = Bruch. Flache Dächer (Hochhäuser) sind Landeplätze.
- **Abpraller:** Hülle prallt gummiartig von Dächern und Häusern ab („Boing!“), Korb verträgt wenig.
- **Absturz:** Physik-Puppen: Hülle, Korb, Seile, Leute, Sandsäcke fliegen; an der Stromleitung bleibt der
  Korb funkensprühend hängen, bei harten Treffern reißt ein Seil und die leere Hülle trudelt mit dem Wind davon.
- **Zeitrennen:** Uhr läuft ab dem ersten Brennerstoß. Medaillen Gold/Silber/Bronze, Bestzeit-Geist fliegt
  mit (localStorage `hb-c-race-v1`), Zwischenzeit zum Geist an jedem Halt, `R` = sofort neu.

## Cockpit (die eigentliche Herausforderung)
I. **Windschichten:** Höhe gegen Windgeschwindigkeit, eigene Höhe und Steigpfeil.
II. **Wärme:** Thermometer der Hülle mit Marke „Schweben“ (darüber steigt, darunter sinkt der Ballon) und Trend.
III. **Fahrtenschreiber:** Höhe über die letzten 14 s – zeigt die Verzögerung.
IV. **Streckenkarte:** ganze Strecke im Schnitt mit Windbändern, Hindernissen, Halten, Geist.

## Technik
- Echte Physik aus `src/physics/` (unverändert), Boden/Hindernisformen aus `src/courses/play.js`.
- `race/sim.js` reine Spiellogik (Halte, Ladung, Abprallen, Paketflug), `race/crash.js` Absturz-Physik,
  `race/autopilot.js` fliegt jede Strecke (rechnet die Landung auf einer Kopie der Physik voraus),
  `race/view.js` Zeichnung (alle Farben in `PAL`, Stil austauschbar), `race/audio.js` WebAudio-Klang,
  `race/app.js` Vorraum, Schleife, Eingabe. Strecken in `race/levels.js` (Format wie `docs/parcours.md` + `stops`).
- Zeitraffer je Strecke (`timeScale` 5–6): echte Ballonphysik ist sonst zu langsam fürs Rennen.
- Test: `node prototypes/c-wind-race/test/levels.test.js` – Autopilot schafft alle Strecken, misst Zeiten
  (Grundlage der Medaillenschwellen). Screenshots: `node prototypes/c-wind-race/tools/shots.js /tmp/c`.
- Ein-Datei-Vorschau: `node prototypes/c-wind-race/tools/bundle.js`.
