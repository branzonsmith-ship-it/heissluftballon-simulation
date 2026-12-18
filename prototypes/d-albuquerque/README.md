# Albuquerque · Die Box

Den Marker aufs Kreuz werfen, mit dem Korb durch den goldenen Ring fahren und auf der grünen Startwiese landen. Unten trägt der Wind den Ballon nach links. Wer rechtzeitig heizt, steigt in den Gegenwind und kommt oben zurück. Die [Aufnahmen und das Flugbuch](../../docs/feel/LOG.md) zeigen die Änderungen am Spielgefühl.

## Spielen

`index.html` doppelklicken. Das Spiel läuft offline, die gemeinsame Physik liegt in `../../src/`. Die [gepackte Fassung](../../docs/feel/Albuquerque.zip) enthält eine einzelne HTML-Datei.

| Eingabe | Wirkung |
| --- | --- |
| P | Beim Erkunden einen weiteren Pilotballon starten. Der erste steigt von selbst auf. |
| Leertaste | Abheben. Danach den Brenner betätigen. |
| ↓ | Heiße Luft ablassen. |
| S | Einen von drei Säcken abwerfen. Die Masse ändert sich sofort. |
| M | Den Marker einmal abwerfen. Die gebogene Linie mit Punkt zeigt den erwarteten Auftreffort. |
| R | Sofort zurück zum Start. |
| A | Vorführung über dieselben Steuersignale. |

Auf dem Touchscreen die entsprechenden Knöpfe benutzen. Mit **Flughilfe** den leuchtenden Knopf antippen. Der Pilot bestimmt den Zeitpunkt, die Hilfe dosiert den Stoß. Jeder neue Druck auf Brenner oder Ventil übernimmt wieder die Kontrolle. Für **Freie Fahrt** vor dem Start links oben die Hilfe ausschalten. Dann nach dem Start Brenner und Ventil selbst so lange halten wie nötig.

Die farbige Leiter speichert die Windmessungen der Pilotballone. Am Korb zeigt Gelb den Wind, Weiß die Steig- oder Sinkrichtung. Die helle Punktspur zeigt, wie der Korb bei Loslassen weiterfährt. Sie kann beim Windwechsel noch in die alte Richtung laufen. In Wurfweite ersetzt die Flugbahn des Markers diese Vorschau.

## Aufbau

- [game/tuning.js](game/tuning.js) bündelt Spieltempo, Start, Ziele, Flughilfe, Kamera, Vorschau, Ton und Effekte. Eine Bildschirmsekunde entspricht sechs Sekunden Flug. Die Simulation integriert in festen Schritten von 1/60 s.
- [game/level.js](game/level.js) beschreibt Windschichten, Hindernisse und Kulisse. [game/wind.js](game/wind.js) implementiert `createWindField(profile).wind(x,h,t)`, [game/scene.js](game/scene.js) implementiert `createScene(canvas,sceneJSON)`.
- [game/sim.js](game/sim.js) ruft die gemeinsame Physik auf. Die Vorschau arbeitet auf einer Kopie. Nur die Zeichnung des Ballons wird zur besseren Sichtbarkeit vergrößert.
- [game/app.js](game/app.js) verarbeitet Tastatur, Touch und Ereignisse. [game/autopilot.js](game/autopilot.js) drückt in der Vorführung die vorgeschlagenen Tasten.

## Prüfen

Im Hauptverzeichnis des Repos ausführen. Für die ersten drei Befehle genügt Node.js.

```sh
node prototypes/d-albuquerque/test/sim.test.js
node prototypes/d-albuquerque/test/feel.test.js
node prototypes/d-albuquerque/tools/bundle.js
node prototypes/d-albuquerque/test/browser.test.js
node prototypes/d-albuquerque/tools/reel.js
```

Die Browserprüfung braucht Playwright mit Chromium und testet den Quellstand sowie die gepackte HTML-Datei. Sie spielt per Tastatur und Touch und prüft das Ergebnis über die Oberfläche. `CHROME` kann auf eine lokale Chrome-Datei zeigen. Die Aufnahmen brauchen zusätzlich FFmpeg mit H.264 und AAC, auf Wunsch über `FFMPEG`. Ausgabe unter `dist/`.

Für einen Vergleich `TAKE` auf 1 bis 6 setzen. `BEFORE` ist die frühere Revision. Der aktuelle Stand kommt aus der gepackten HTML-Datei. Den letzten Vergleich nach dem Packen in diesem Verzeichnis erneut aufnehmen

```sh
TAKE=6 BEFORE=bca2785909290b986c065660e1ceb51faefe45db node tools/flight.js
```

## Serverfassung

Bei HTTP lädt [game/modules.mjs](game/modules.mjs) das Windprofil aus `wind/` mit Böen und Tagesgang sowie die Albuquerque-Bildplatten aus `sandbox/` über `parallax/`. Die Startzeit steht in [game/tuning.js](game/tuning.js). Ein bereits gestarteter Flug wechselt nie das Windfeld. Per Doppelklick und in der einzelnen HTML-Datei läuft die gezeichnete Papierkulisse mit dem ruhigen Schichtprofil aus dem Level.

- In der Repo-Wurzel `python3 -m http.server` starten und `/prototypes/d-albuquerque/` öffnen.
- `node prototypes/d-albuquerque/tools/site.js` packt die Serverfassung in `dist/site/`.
- `node prototypes/d-albuquerque/test/realwind.test.mjs` prüft fünf Flüge mit dem Windprofil von Albuquerque bei 25 bis 120 Hz.
- Für den siebten Vergleich die gepackte Serverfassung lokal ausliefern. In `prototypes/d-albuquerque/` etwa mit `python3 -m http.server 8000 --directory dist/site`. Dann `TAKE=7 BEFORE=95d4d9b node tools/flight.js` für den Start und `URL=http://127.0.0.1:8000/ node test/browser.test.js` für eine ganze Runde. Im langen Servertest zeichnet der Browser Stichproben, während die Bedienelemente jeden Schritt mitlaufen.
