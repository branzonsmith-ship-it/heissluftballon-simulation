# Prototyp D · Albuquerque

Der Wind trägt den Korb am Boden nach links, in der Höhe nach rechts. Wirf den Marker aufs rote Kreuz, hol den Schlüssel vom Mast und lande wieder zwischen den Windsäcken am Start.

![Sonde und erster Heizstoß](../../docs/feel/12-nachher.webp)

[Versuche und Aufnahmen vor und nach jedem Umbau](../../docs/feel/LOG.md)

## Spielen

Die Datei **d-albuquerque.html** im Browser öffnen und ↑ drücken. Wenn du sie aus dem Repository erzeugen möchtest, reicht im Hauptverzeichnis dieser Befehl.

```sh
node prototypes/d-albuquerque/tools/bundle.js
```

Die Datei liegt danach in `prototypes/d-albuquerque/dist/`. Sie enthält das Windfeld, die Parallaxe und den Berg. Für den Flug sind weder ein Server noch weitere Dateien nötig.

Für die Entwicklung im Hauptverzeichnis `python3 -m http.server 8765 --bind 127.0.0.1` starten und [den Prototyp öffnen](http://127.0.0.1:8765/prototypes/d-albuquerque/). Ein Doppelklick auf die **unverpackte** `index.html` verwendet eine lokale Projektion und vereinfachten Schichtwind. Die Ballonphysik bleibt dieselbe. `node prototypes/d-albuquerque/tools/site.js` erzeugt die Website in `dist/site/`.

## Eingaben

| Taste | Wirkung |
| --- | --- |
| P | Weitere Windsonde starten. Die erste steigt nach einem kurzen Moment von selbst auf. |
| ↑ oder Leertaste | Abheben, danach heizen. Halten verlängert den Stoß. |
| ↓ oder V | Oben heiße Luft ablassen. |
| M | Einmalig den Marker werfen. Der Ring zeigt den berechneten Aufschlag. |
| S | Einen von drei Sandsäcken abwerfen. Die Masse sinkt sofort um 15 kg. |
| T vor dem Start | Zwischen Höhenhilfe und Handflug wechseln. |
| I | Temperatur der Innenluft, Wind, Steigrate und ggf. Sollhöhe einblenden. |
| H | Instrumente und Bedienung ausblenden oder wieder anzeigen. |
| Q | Ton ein- oder ausschalten. |
| R | Sofort von vorn. Nach der Landung geht auch die Leertaste. |
| A | Vorführung starten. |
| L nach der Landung | Eigene Fahrt wiederholen. Nochmals L oder Esc beendet die Wiedergabe. |
| Leertaste während der Wiederholung | Anhalten oder fortsetzen. |
| ← und → während der Wiederholung | Zum vorherigen oder nächsten Ereignis springen. |

Die Schaltflächen reagieren auch auf Berührung. Die **Höhenhilfe** ist anfangs an. Der erste Heizstoß führt in die untere Windschicht. Ein weiterer Druck wählt die obere, einmal Ventil wählt den Anflug, ein zweites Mal die Landung. Der goldene Zeiger an der Skala zeigt die gewählte Höhe. Die Hilfe sieht weder Kreuz noch Mast noch Startfeld. Sie regelt mit Brenner und Ventil. Zeitpunkt, Marker und Ballast liegen beim Spieler.

## Was man am Flug ablesen kann

- Die Skala wächst mit den Messungen der Sonde. Der Pfeil am Korb zeigt den örtlichen Wind, die Nadel über der Hülle die Steigrate. Bei einer Umkehr kann der Korb noch in die alte Richtung fahren.
- Die gepunktete Linie schätzt, wo der Korb in 2,8 Sekunden bei geschlossenem Brenner und Ventil wäre. Die Höhenhilfe kann den weiteren Flug verändern. Die Temperatur steigt zuerst, die Geschwindigkeit folgt.
- Ein abgeworfener Sack verringert die Gewichtskraft unmittelbar. Die Geschwindigkeit bleibt im Moment des Abwurfs stetig. Den Unterschied sieht man am Verlauf der Vorschau und an der Aufsetzgeschwindigkeit.
- Die Auswertung nennt Abstände und Aufsetzgeschwindigkeit. Es gibt keine Zeitwertung. Beim Rückzoom erscheint die gesamte Spur. Die Wiederholung zeigt die letzte Fahrt viermal schneller und bleibt bis zum Neustart im Arbeitsspeicher.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `game/tuning.js` | Zeitfaktor (8,5), Start, Kurs, Höhenhilfe, Kamera, Prognose, Ton, Effekte, Bewertung und Bildgestaltung |
| `game/level.js` | Ballon, Atmosphäre und Ersatzwind |
| `game/modules.mjs` | Bindet `wind/` und `parallax/` über `createWindField(profile).wind(x,h,t)` und `createScene(canvas,sceneJSON)` an. |
| `game/sim.js` | Ziele, Ereignisse und Vorschau. Die Physik stammt aus `src/physics/`. Für die Vorhersage wird eine Kopie des Ballons weitergerechnet. |
| `game/trim.js`, `game/autopilot.js` | Höhenhaltung und davon getrennte Vorführung |
| `game/scene.js`, `game/paper.js` | Projektion der Ebenen, Bäume, Architektur, Schatten und Texturen. Der ferne Bergrücken in `game/ridge.webp` ist ein generiertes Motiv nach den Bildreferenzen, keine topografische Aufnahme. |
| `game/view.js`, `game/hud.js` | Kamera, Ballon, Kombi, Flugspur, Windleiter und Messwerte |
| `game/replay.js` | Zeitlich abgetastete Flugzustände und Sprungmarken. Beim Sichten bleibt die Simulation stehen. |
| `game/audio.js`, `game/app.js` | Web Audio, Eingaben, Hinweise und Spielschleife |

## Prüfen

Im Hauptverzeichnis mit einer aktuellen Node-Version ausführen. Für die direkten Importe der Windmodule ohne Paketdatei eignet sich Node 22.7 oder neuer.

```sh
node prototypes/d-albuquerque/test/sim.test.js
node prototypes/d-albuquerque/test/realwind.test.mjs
node prototypes/d-albuquerque/test/feel.test.mjs
```

Der letzte Test prüft die Trägheit, die sofortige Massenänderung, die beiden Vorhersagen, die Wiederholung und zwölf komplette Flüge mit und ohne Sandsack im Anflug. Die Reaktionszeiten sind vorgegeben. Ein Test mit Erstspielern steht aus.

Für die Browserprüfung den lokalen Server starten und mit installiertem Playwright samt Chromium `node prototypes/d-albuquerque/tools/feel.cjs` aufrufen. Optional gibt `CHROME` den Pfad zum Browser an. Aufnahmen und Tonprobe liegen in `dist/feel/`. Der Test treibt die Spieluhr schrittweise voran, tastet die hervorgehobenen Tasten ab und prüft zusätzlich Neustart, Touch-Eingaben, Wiederholung und die Einzeldatei. Das Spiel selbst braucht kein npm-Paket.
