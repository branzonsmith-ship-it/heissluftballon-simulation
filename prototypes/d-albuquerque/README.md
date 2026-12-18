# Albuquerque · Die Box

Wirf den Marker aufs rote Kreuz. Hol den Schlüssel vom Mast. Lande auf der grünen Startwiese. Der Ballon hat kein Seitenruder. Unten zieht er nach links, weiter oben nach rechts.

![Wurf aufs Kreuz, Rückfahrt im oberen Wind und Landung in Albuquerque](../../docs/feel/04-nachher.webp)

[Flugbuch mit Aufnahmen vor und nach jedem Umbau](../../docs/feel/LOG.md)

## Spielen

Die vollständige Fassung lädt das Albuquerque-Windfeld und die Papierkulisse. Dafür im Hauptverzeichnis `python3 -m http.server 8765 --bind 127.0.0.1` starten und [den Prototyp öffnen](http://127.0.0.1:8765/prototypes/d-albuquerque/).

- Für eine eigenständige Fassung `node prototypes/d-albuquerque/tools/bundle.js` aufrufen. Die erzeugte `dist/d-albuquerque.html` enthält Wind, Parallaxe und Bildplatten. Sie lässt sich ohne Server weitergeben.
- Ein Doppelklick auf die unverpackte `index.html` funktioniert mit vereinfachter Kulisse und Schichtwind. Die Ballonphysik bleibt dieselbe.
- `node prototypes/d-albuquerque/tools/site.js` legt die vollständige Fassung als Website in `dist/site/` ab.

| Eingabe | Wirkung |
| --- | --- |
| P | Weiteren Pilotballon starten. Der erste steigt nach einem kurzen Moment von selbst auf. |
| Leertaste oder ↑ | Abheben, danach heizen. Halten verlängert den Stoß. |
| ↓ oder V | Oben heiße Luft ablassen. |
| M | Einmalig den Marker werfen. Der kleine Ring zeigt dessen voraussichtlichen Aufschlag. |
| S | Einen von drei Sandsäcken abwerfen. Die Masse sinkt sofort. |
| T vor dem Start | Höhenhilfe ein- oder ausschalten. |
| R | Sofort von vorn. Nach der Landung geht auch die Leertaste. |
| A | Vorführung starten. |

Die Schaltflächen reagieren auch auf Berührung. Die **Höhenhilfe** ist anfangs an. Der erste Heizstoß führt in die untere Windschicht. Ein weiterer Druck wählt die obere, einmal Ventil wählt den Anflug, ein zweites Mal die Landung. Ein goldener Keil links an der Windleiter zeigt die gewählte Höhe. Die Hilfe sieht weder Kreuz noch Mast noch Wiese. Sie regelt über Brenner und Ventil. Zeitpunkt, Marker und Ballast liegen beim Spieler. Im Handflug wirken die Tasten nach dem Start direkt, solange man sie hält.

Der Pfeil neben dem Korb zeigt die Luftströmung. Die Nadel über der Hülle zeigt Steigen und Sinken. Die gepunktete Linie schätzt, wo der Korb in 2,8 Sekunden wäre, wenn beide Ventile geschlossen blieben. Die Höhenhilfe kann den weiteren Flug verändern. Die schwarzen und farbigen Pfeile können für kurze Zeit in andere Richtungen weisen als die Flugbahn.

Im Flugbuch zählt jedes erfüllte Ziel 100 Punkte. Hinzu kommen maximal 40 für den präzisen Wurf, 25 für die Nähe zur Startmitte, 20 für sanftes Aufsetzen auf der Wiese und bei drei Treffern 5 pro übrigem Sandsack. Bestwerte werden je Steuerungsart lokal gespeichert. Die Vorführung zählt nicht.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `game/tuning.js` | Zeitfaktor (8,5), Start, Kurs, Höhenhilfe, Kamera, Prognose, Ton, Effekte, Bewertung und Bildgestaltung |
| `game/level.js` | Ballon, Atmosphäre, Ersatzwind und Ersatzkulisse |
| `game/modules.mjs` | Bindet `wind/`, `parallax/` und Bildplatten aus `sandbox/` an. Die Schnittstellen bleiben `createWindField(profile).wind(x,h,t)` und `createScene(canvas,sceneJSON)`. |
| `game/sim.js` | Ziele, Ereignisse und Vorschau. Die Physik stammt aus `src/physics/`. Für die Vorhersage wird eine Kopie des Ballons weitergerechnet. |
| `game/trim.js`, `game/autopilot.js` | Höhenhaltung und davon getrennte Vorführung |
| `game/paper.js`, `game/view.js`, `game/hud.js` | Papierschnitt, Kamera, Flugspur, Windleiter und Stempel |
| `game/audio.js`, `game/app.js` | Web Audio, Eingaben, Hinweise und Spielschleife |

## Prüfen

Im Hauptverzeichnis mit einer aktuellen Node-Version ausführen. Für die direkten Importe der Windmodule ohne Paketdatei eignet sich Node 22.7 oder neuer.

```sh
node prototypes/d-albuquerque/test/sim.test.js
node prototypes/d-albuquerque/test/realwind.test.mjs
node prototypes/d-albuquerque/test/feel.test.mjs
```

Der letzte Test prüft die Trägheit, die sofortige Massenänderung, die beiden Vorhersagen und zwölf komplette Flüge mit und ohne Sandsack im Anflug. Die Reaktionszeiten sind vorgegeben. Ein Test mit Erstspielern steht aus.

Für die Browserprüfung den lokalen Server starten und mit installiertem Playwright samt Chromium `node prototypes/d-albuquerque/tools/feel.cjs` aufrufen. Optional gibt `CHROME` den Pfad zum Browser an. Die Aufnahmen liegen in `dist/feel/`. Der Test treibt die Spieluhr schrittweise voran, tastet die hervorgehobenen Tasten ab und prüft zusätzlich Neustart, Touch-Eingaben und die Einzeldatei. Das Spiel selbst braucht kein npm-Paket.
