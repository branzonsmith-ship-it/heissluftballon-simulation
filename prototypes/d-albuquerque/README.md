# Prototyp D · Albuquerque

Der Wind trägt den Korb am Boden nach links, in der Höhe nach rechts. Wirf den Marker aufs rote Kreuz, hol den Schlüssel vom Mast und lande wieder zwischen den Windsäcken am Start.

![Die räumliche Hülle beim Aufstieg und der Umkehr](../../docs/feel/22-nachher.webp)

[Versuche und Aufnahmen vor und nach jedem Umbau](../../docs/feel/LOG.md)

## Spielen

Die Einzeldatei **d-albuquerque.html** im Browser öffnen und ↑ antippen. Der erste Heizstoß startet den Rundflug. Warte vor dem Start ein paar Sekunden, wenn du erst den Wind beobachten willst. Eine Sonde steigt von selbst auf. Das goldene Bedienelement gibt jeweils einen Hinweis. Die letzte Empfehlung zum Abwurf eines Sandsacks erscheint beim Sinken über dem Feld.

**F** öffnet die Flugwahl. **1–3** sind freiwillige Übungen zu Auftrieb, Windwechsel und Ballast. Mit ↵ geht es jeweils weiter. Beim dritten Versuch landet zum Vergleich eine zweite Simulation aus demselben Anfangszustand mit einem zusätzlichen Sack an Bord. **4** startet den Rundflug neu. Für den direkten Einstieg in einen Versuch gibt es die URL-Parameter `?flug=heat`, `?flug=wind` und `?flug=weight`.

Die Sonde zeigt, auf welcher Höhe der Wind dreht. Entscheide vor dem Start, wie viele Säcke du mitnehmen willst. Im Flug genügt jeweils eine Entscheidung im Voraus. Öffne das Ventil schon vor der Stelle, an der der Korb tief sein soll. Der Schlüssel sitzt auf dem Dachmast des geparkten Messwagens. Sobald du ihn erwischst, öffnet sich die Heckklappe und eine weitere Sonde steigt auf.

Zum Erzeugen der Einzeldatei im Hauptverzeichnis ausführen.

```sh
node prototypes/d-albuquerque/tools/bundle.js
```

Die Datei liegt danach in `prototypes/d-albuquerque/dist/`. Sie enthält alle drei Windprofile, die Parallaxe und das Bildmaterial. Für den Flug sind weder ein Server noch weitere Dateien nötig.

Für die Entwicklung im Hauptverzeichnis `python3 -m http.server 8765 --bind 127.0.0.1` starten und [den Prototyp öffnen](http://127.0.0.1:8765/prototypes/d-albuquerque/). Ein Doppelklick auf die **unverpackte** `index.html` verwendet eine lokale Projektion und vereinfachten Schichtwind. Die Ballonphysik bleibt dieselbe. `node prototypes/d-albuquerque/tools/site.js` erzeugt die Website in `dist/site/`.

## Eingaben

| Taste | Wirkung |
| --- | --- |
| F | Flugwahl, eigene Tonaufnahmen und Freiflug. Die Uhr steht währenddessen still. |
| 1, 2, 3, 4 | Auftrieb, Windwechsel, Ballast oder Rundflug wählen. |
| P | Windmessungen auf die Landschaft legen und die vorige Route in Gold einblenden. Am Boden auch eine weitere Sonde starten. Die erste steigt automatisch auf. |
| G vor dem Start | Zwischen 15, 30 und 45 kg Ballast wählen. Der Temperaturabstand zum Schweben erscheint kurz im Bild. |
| ↑ oder Leertaste | Abheben, danach heizen. Halten verlängert den Stoß. |
| ↓ oder V | Oben heiße Luft ablassen. |
| M | Einmalig den Marker werfen. Der Ring zeigt den berechneten Aufschlag. |
| S | Einen der mitgeführten Sandsäcke abwerfen. Die Masse sinkt sofort um 15 kg. |
| T vor dem Start | Zwischen Höhenhilfe und Handflug wechseln. |
| I | Vor dem Abheben die Sondendrift lesen. Im Flug Temperatur der Innenluft, Wind, Steigrate und gegebenenfalls Sollhöhe einblenden. |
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

## Was die Sonde weiß

Der [National Weather Service in Albuquerque](https://www.weather.gov/abq/clifeatures_balloonfiesta) beschreibt die morgendliche Box als Talwind unter einer Inversion. In der kalten Luft am Boden kann der Wind nach Süden wehen, in der höheren Schicht nach Norden. Auf der Rundflugkarte ist Süden links. Ein Gegenwind in der Höhe ist keine allgemeine Eigenschaft eines Ballonflugs.

Wie bei der [Windbestimmung aus Ballonpositionen](https://www.weather.gov/epz/upperair) wird die Drift gemessen. Erst bei Austritt aus einer Schicht kennt die Sonde Δx und Δt. Der Pfeil an der Skala zeigt den Mittelwert Δx/Δt entlang der Bildachse. Der aktuelle Wind am Korb kann davon abweichen. Ein Punkt kennzeichnet einen schwachen Mittelwind. Gegenwind meldet die Anzeige erst nach einer deutlichen Messung in der anderen Richtung.

Im Modell beginnt die Messung 3 m über dem Boden, reicht zunächst bis 25 m und danach je 25 m weiter bis 350 m. Die Sonde steigt mit angenommenen 7 m/s relativ zur Luft auf. Dazu kommt die vertikale Windkomponente. Vor dem Start bleibt das Wetterprofil auf der Ausgangszeit stehen, erst der Abflug setzt dessen Uhr in Gang. Eine spätere Messung ersetzt die frühere. Eine Radiosonde könnte auch Feuchte, Druck und Temperatur messen. Diese Sensoren sind hier nicht nachgebildet.

## Raum und Licht

Bei fester Brennweite folgen Start, Steigflug und Umkehr einer einzigen Projektion. Erst nach dem Aufsetzen fährt die Kamera zurück. Bauwerk, Fußpunkt und Uferbewuchs einer Reihe teilen dieselbe Tiefe. Der angeleuchtete Parabolspiegel und die dünnen Wolken stammen aus zwei [Midjourney-Serien](../../docs/feel/LOG.md#21--ein-schatten-weist-durch-das-tal). Der Spiegel ist ein frei gesetzter Orientierungspunkt in New Mexico.

Das Hüllenmodell umfasst zwanzig Stoffbahnen. Die Querschnitte sind auf das Volumen des Flugmodells skaliert. Ein Software-Rasterizer berechnet Beleuchtung, Drehlage und Glühen aus dem Netz. Die Aufhängung übernimmt die Querbeschleunigung aus der Physik. Ihr Pendeln, die leichte Dehnung im Brennerlicht und die Vergrößerung für kleine Bildschirme sind rein visuell. Für Auftrieb, Masse und Bahn bleibt das gemeinsame Physikmodul maßgeblich.

## Freiflug und Ton

Mit F eine der drei Kulissen wählen. Albuquerque, die kalifornische Küste und Kappadokien verwenden die handgebauten Windprofile im Repository. Alle drei Orte sind künstlerische Ansichten. Der Boden des Flugmodells bleibt eben. Die Fahrt des Heißluftballons verwendet die horizontale Windkomponente. Ein beliebiges Profil kann den Rückweg versperren, deshalb gelten die drei Ziele nur im Rundflug über Albuquerque.

- **Windprofil** liest ein lokales JSON nach dem Schema des Windmoduls oder einen stündlichen Open-Meteo-Export für einen Tag mit Windgeschwindigkeiten in m/s und Richtungen in Grad. Im Wetterexport zeigt rechts nach Osten, im Rundflug nach Norden. Es gibt keinen Abruf vom Wetterdienst.
- **Panorama** ersetzt den Hintergrund durch ein eigenes JPEG, WebP oder PNG im Querformat. Der Vordergrund bewegt sich separat. Für einen weiteren festen Ort ein Profil unter `wind/profiles/` und in `tuning.js` einen Eintrag unter `regions.places` ergänzen. Die Kennung entspricht dem Dateinamen ohne Endung. Die Ortsauswahl in `index.html` erhält eine weitere Option. Die beiden Bauprogramme nehmen das Profil automatisch auf.
- **Eigener Ton** nimmt Audiodateien in den vom Browser unterstützten Formaten an. Maximal 32 MB je Aufnahme. Die Musik setzt im Rundflug beim Erreichen der oberen Rückströmung ein, im Freiflug ab 130 m. Die Versuche bleiben ohne Musik. Für Musik, Brenner und Ventil eignen sich Schleifen, für Abwurf und Aufsetzen kurze Einzelgeräusche.
- Alle Importe und die Vergleichsspur bleiben nur bis zum Neuladen im Arbeitsspeicher. Tonaufnahmen ersetzen die jeweiligen Standardgeräusche. Ohne eigene Musik bleiben Luft und Material hörbar.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `game/tuning.js` | Zeitfaktor (8,5), Start, Kurs, Höhenhilfe, Kamera, Prognose, Ton, Effekte, Bewertung und Bildgestaltung |
| `game/level.js` | Ballon, Atmosphäre und Ersatzwind |
| `game/lessons.js` | Drei Versuche mit jeweils einer Handlung, Vorlauf und Vergleichsflug |
| `game/regions.js` | Auswahl der Landschaft, lokale Winddaten und Panoramen |
| `game/survey.js` | Sichtbare Sondenmessungen und Spur des vorigen Rundflugs |
| `game/plates.js` | Bildplatten aus `sandbox/assets/plates/` und `game/art/` |
| `game/modules.mjs` | Bindet `wind/` und `parallax/` über `createWindField(profile).wind(x,h,t)` und `createScene(canvas,sceneJSON)` an. |
| `game/sim.js` | Ziele, Ereignisse und Vorschau. Die Physik stammt aus `src/physics/`. Für die Vorhersage wird eine Kopie des Ballons weitergerechnet. |
| `game/trim.js`, `game/autopilot.js` | Höhenhaltung und davon getrennte Vorführung |
| `game/envelope.js` | Geometrie, Tiefenpuffer, Beleuchtung der Hülle |
| `game/projection.js` | Gemeinsame Fluchtlinie und Abstand der Weltebenen |
| `game/scene.js`, `game/paper.js` | Projektion der Ebenen, Bäume, Architektur, Schatten und Texturen. Der ferne Bergrücken in `game/ridge.webp` ist ein generiertes Motiv nach den Bildreferenzen, keine topografische Aufnahme. |
| `game/view.js`, `game/hud.js` | Kamera, Ballon, Kombi, Flugspur, Windleiter und Messwerte |
| `game/replay.js` | Zeitlich abgetastete Flugzustände und Sprungmarken. Beim Sichten bleibt die Simulation stehen. |
| `game/audio.js`, `game/app.js` | Web Audio, Eingaben, Hinweise und Spielschleife |

## Prüfen

Im Hauptverzeichnis mit einer aktuellen Node-Version ausführen. Für die direkten Importe der Windmodule ohne Paketdatei eignet sich Node 22.7 oder neuer.

```sh
node prototypes/d-albuquerque/test/sim.test.js
node prototypes/d-albuquerque/test/realwind.test.mjs
node prototypes/d-albuquerque/test/projection.test.mjs
node prototypes/d-albuquerque/test/envelope.test.mjs
node prototypes/d-albuquerque/test/sounding.test.mjs
node prototypes/d-albuquerque/test/feel.test.mjs
```

Der letzte Test prüft die Trägheit, die sofortige Massenänderung, die beiden Vorhersagen, die Wiederholung und 16 komplette Flüge mit verschiedenen Beladungen, mit und ohne Sandsack im Anflug. Die Reaktionszeiten sind vorgegeben. Ein Test mit Erstspielern steht aus.

Für die Browserprüfung den lokalen Server starten und mit installiertem Playwright samt Chromium `node prototypes/d-albuquerque/tools/feel.cjs` aufrufen. Optional gibt `CHROME` den Pfad zum Browser an. Aufnahmen und Tonprobe liegen in `dist/feel/`. Der Test treibt die Spieluhr schrittweise voran, tastet die hervorgehobenen Tasten ab und prüft zusätzlich Neustart, Touch-Eingaben, Wiederholung, Windprofile, Panorama, Tonimport und die Einzeldatei ohne weitere Netzabrufe. Das Spiel selbst braucht kein npm-Paket.
