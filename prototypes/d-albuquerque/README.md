# Albuquerque · Vom Salzsee bis in die Wolken

![Der zweite Pass liegt unter dem Korb](../../docs/feel/finale/clouds.jpg)

Am Salzsee genügt ein Heizstoß. Schau auf den Korb, während die Luft in der Hülle wärmer wird. Öffne das Ventil mit ↓. Wann hört der Korb auf zu steigen?

## Das Spiel öffnen

Die Einzeldatei **Albuquerque.html** im Browser öffnen. Zum Bauen aus dem Projektverzeichnis genügt Node.js.

```sh
node prototypes/d-albuquerque/tools/bundle.js Albuquerque.html
```

Die Datei enthält die Bilder, die Simulation und die Fluggeräusche. Sie läuft offline. Im selben Browser bleiben das Flugbuch und die erledigten Etappen erhalten, sofern lokaler Speicher verfügbar ist.

## Ein Tag, neun Fahrten

1. **Salzsee** · Lande mit einem Ventilstoß zwischen den Windsäcken.
2. **Tiefflug** · Überquere den Salzwall mit einem zweiten Heizstoß. Die gestrichelte Linie liegt bei fünf Metern.
3. **Anflug** · Mitten im Sinken kannst du einen Sack abwerfen. Die Masse fällt sofort um 15 kg, die Sinkgeschwindigkeit ändert sich allmählich.
4. **Albuquerque** · Wirf den Marker beim türkisfarbenen Wagen ab. Suche für die Rückkehr eine Gegenströmung.
5. **Kalifornien** · Der Seewind trägt den Marker im Fallen weiter. Lande in der nächsten Bucht.
6. **Neckartal** · Hinter den Buchen bei Tübingen öffnet sich die Waldwiese.
7. **Kappadokien** · Wechsle zwischen Talwind und Höhenwind, um die Landestelle zu erreichen.
8. **Bhutan** · Die Lichtung liegt zwischen zwei bewaldeten Graten.
9. **Tibet** · Triff den Bereich um den Wagen im Tal und steige über beide Pässe. Ab 510 m hinter dem zweiten Pass öffnet sich der Blick. Du kannst im Wolkenmeer weiterfahren, die Windrichtung über die Höhe wechseln und selbst entscheiden, wann du landest.

**F** öffnet die Reise. Dort wählen **1–9** die Etappen. Unter Übungen gibt es auch den Schwebeflug. Nach einem Erfolg folgt automatisch eine langsame Schwarzblende. **R** wiederholt sofort.

**K** zeigt am Salzsee die Flugkurve, später die Windkarte. **I** blendet Messwerte ein. **↑ ↓** ändern mit Höhenhilfe die Zielhöhe. Vor dem Start schaltet **T** auf Handsteuerung. **P** schickt eine Sonde hoch, **S** wirft Ballast ab, **M** den Marker. **?** erklärt die aktuelle Fahrt. **H** blendet die Bedienung aus, **Q** schaltet den Ton um.

**Esc** hält die Fahrt an. Dort öffnet **U** die Luftwaage und **C** speichert ein Bild. Nach der Landung startet **L** die Wiederholung. Mit **← →** lässt sich darin blättern.

## Ton und Bild

Die optionale private Hörfassung verwendet *Another Green World* von Brian Eno. Die Aufnahmen liegen außerhalb des Repositories. Wer die 14 lokalen M4A-Dateien besitzt, legt sie mit den Namen aus [references.cjs](../../docs/feel/opening/sound/references.cjs) unter `dist/tonspur/album/` im Projektstamm ab und baut mit `node prototypes/d-albuquerque/tools/bundle.js --album Albuquerque.html`. Die feste Reihenfolge beginnt mit dem Titelstück. [Die Bildregie](game/score.js) legt die Blenden, den Kamerarückzug und den Mondaufgang auf Einsätze und Ruhepunkte der laufenden Aufnahme. Ein Blick in die Pause zeigt den aktuellen Titel. Die normale Fassung lädt keine Aufnahmen aus dem Netz.

Die Landschaften verbinden die vorhandenen und die neu ausgewählten Midjourney-Motive mit eigens angelegten Tiefenebenen. Die Mondoberfläche verwendet die Farbkarte des [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/) von Ernie Wright, NASA Scientific Visualization Studio, NASA/GSFC und Arizona State University. Das Flugbild bleibt bei 21:9. Ortsnamen und Hinweise erscheinen in weißer Helvetica mit Arial als Ersatz.

## Tests

Die Modelltests in `test/` laufen mit Node.js. Die Browserproben erwarten Playwright und Chromium. Mit `CHROME` lässt sich ein eigener Browserpfad angeben.

```sh
node prototypes/d-albuquerque/test/passes.test.mjs
node prototypes/d-albuquerque/tools/finale.cjs Albuquerque.html
```

## Die vierte Fahrt im Detail

Wirf den Marker aufs rote Kreuz. Lande wieder zwischen den Windsäcken beim türkisfarbenen Wagen. In der Höhe kann der Wind die Richtung wechseln.

![Instrumente einblenden und über das Auge wieder ausblenden](../../docs/feel/39-nachher.webp)

[Versuche und Aufnahmen vor und nach jedem Umbau](../../docs/feel/LOG.md)

### Der Rundflug

Mit **F** und **4** nach Albuquerque wechseln. Auf den ersten Metern zieht die Sonde einen Faden durch den Himmel. Nach knapp sieben Sekunden kennt sie die Luft bis 375 m. Du kannst direkt mit ↑ starten oder mit K erst einen Kurs entwerfen.

Die beiden Windsäcke am Feld zeigen die Luftbewegung über Grund. Das kurze Band am Korb kann trotz schneller Fahrt schlaff hängen. Es zeigt, wie schnell die Luft am Korb vorbeiströmt. Das Auge blendet die Bänder und die Instrumente aus.

**I** öffnet die Messwerte. Beim Sinken markiert ein Strich links der Höhenskala den Tiefpunkt, wenn der Brenner ab jetzt ununterbrochen heizt und das Ventil geschlossen bleibt. Bis dorthin würde der Korb bei gleicher Last noch fallen. Beobachte, wie der Strich auf einen abgeworfenen Sack reagiert. Die Höhenhilfe kann während des echten Flugs anders heizen. Auf der Skala lässt sich die gewünschte Höhe direkt wählen, auch wenn am Bildschirm nicht alle Luftschichten in die Landschaft passen.

### Windkarte

- Im Bild eine Höhe antippen oder ziehen. ↑ und ↓ blättern durch die Stufen. Die goldene Kurve schätzt, was bis dahin mit dem Korb passiert. Bei fehlenden Messungen endet sie. Die punktierte Bahn am Kurvenende gehört dem Marker.
- Die untere Linie oder ← und → ändern die Dauer des Abschnitts in Spielsekunden. ↵ setzt einen Punkt. Der nächste Abschnitt beginnt mit der Temperatur und der Bewegung, die der Korb dort voraussichtlich hat. Mit der Rücktaste den letzten Punkt lösen.
- Leertaste übernimmt den Entwurf und startet oder setzt den Flug fort. Die Höhenhilfe nimmt nur den ersten Höhenwunsch an. Alle weiteren Wenden fliegst du selbst. Die Ringe im Bild markieren die eigenen Punkte. K öffnet die Karte auch in der Luft und hält den Flug an. Esc oder K schließt sie ohne Änderung.
- Eine Fahrt im Modell dauert typischerweise eine gute Minute. Beim Abheben steigt der Zeitfaktor in vier Sekunden von 2,125 auf 8,5. Die Karte rechnet durchgehend mit 8,5. Am Start braucht die echte Fahrt daher 1,5 Sekunden länger als der Plan. Die Schätzung verwendet die gemessenen Schichtmittel an Stelle des zukünftigen Windfelds. Böen, räumliche Änderungen und Eingriffe wie ein Ballastabwurf verschieben die wirkliche Spur.
- Nach dem Aufsetzen liegen Entwurf und geflogene Bahn übereinander. Die Messung im Rückblick zeigt zum Beispiel, wie weit der Korb nach dem Abwurf vor der Wende noch gefahren ist.

### Noch einmal

**F** öffnet die Flugwahl. Im Reiter Reise wählen die Tasten 1–9 die neun Etappen. Unter Übungen sind **1–3** die freiwilligen Versuche zu Auftrieb, Windwechsel und Ballast. Mit ↵ geht es jeweils weiter. Beim dritten Versuch landet zum Vergleich eine zweite Simulation aus demselben Anfangszustand mit einem zusätzlichen Sack an Bord. Für den direkten Einstieg in einen Versuch gibt es die URL-Parameter `?flug=heat`, `?flug=wind` und `?flug=weight`.

**R** wiederholt denselben Morgen. **N** wechselt den Modellwind in Albuquerque vor dem Start oder nach der Landung. Beim zweiten Morgen reicht die Kaltluft höher. Ein einzelnes Flugzeug kreuzt auf 330 m. Bei geringem Abstand zeigt der Flug den Abstand zur Hülle und läuft weiter. Beim dritten liegt ein schmales Band zwischen zwei gleichgerichteten Strömungen. Die Vergleichsspur bleibt an das jeweilige Wetter gebunden. **G** öffnet vor dem Start den Hangar.

### Freie Sicht

Das Auge oben rechts oder **H** blendet Instrumente, Messung, Vorschau, Bedienung und Spuren zusammen aus. Die Sonde steigt weiter. Am geschlossenen Auge lässt sich die Anzeige auch auf dem Touchscreen wieder einschalten. Das gilt ebenso für die Wiedergabe. Die Windkarte bleibt eine separate Ansicht.

### Im Hangar

Mit **G** oder **Ballast** öffnet sich die Halle. Die Uhr der Sonde ruht. Mit − und + oder ← und → einen Sack ausladen oder einladen. ↵, G oder Esc kehrt mit der gewählten Beladung zum Startplatz zurück. Wer direkt abhebt, nimmt beim ersten Flug drei Säcke mit.

![Beladung und Schwebetemperatur](../../docs/feel/40-nachher.webp)

Ballon und Korb wiegen im Modell 340 kg. Dazu kommen zwei Personen mit zusammen 160 kg. Jeder Sack wiegt 15 kg. Die Anzeige nennt die Masse, die der Dichteunterschied der Luft tragen muss. Die Luft in der Hülle ist bei der Berechnung des Auftriebs bereits berücksichtigt. Der Temperaturwert gilt am Boden bei den Startbedingungen im Modell.

| Säcke | Ballast | Zu hebende Masse | Innenluft zum Schweben |
| --- | --- | --- | --- |
| 1 | 15 kg | 515 kg | 56,3 °C |
| 2 | 30 kg | 530 kg | 57,9 °C |
| 3 | 45 kg | 545 kg | 59,6 °C |

Das Spiel bezieht die Werte direkt vom vorbereiteten Ballon. Der neue Wert erscheint nach jeder Änderung. Die Säcke sind eine vereinfachte Spielmechanik, mit der sich die unmittelbare Wirkung einer Massenänderung beobachten lässt.

## Die drei Fahrten mit regionalen Windprofilen

Nach einem gelungenen Flug öffnet ↵ den nächsten Ort. R wiederholt die Etappe, L spielt sie ab. Das Flugbuch merkt sich für jeden Ort und Morgen die letzte eigene Spur, solange die Seite offen bleibt. Ein Haken in der Flugwahl zeigt abgeschlossene Übungen und Etappen. Bei verfügbarem Browserspeicher bleiben die Haken über das Schließen hinaus erhalten. Die Vorführung zeigt nur Albuquerque.

| Ort | Was der Wind macht | Aufgabe |
| --- | --- | --- |
| Albuquerque | Drei entworfene Morgen und zwei historische Windprofile | X treffen und zum Ausgangsfeld zurückkehren. |
| Kalifornische Küste | Der Seewind weht landeinwärts. Nahe der Front wird er schwächer. | Im Seewind nach rechts fahren. Den Marker vor dem X loslassen. Weiter rechts beim Wagen landen. |
| Kappadokien | Über der kalten Talluft trägt der Wind nach rechts. Tief am Hang strömt die Luft ins Tal zurück. | In den Höhenwind steigen. Über den Wagen hinausfahren, sinken und mit dem Talwind ins Landefeld fahren. Es gibt keinen Abwurf. |

Die drei Fahrten sind unabhängig simulierte Ausschnitte mit je einem Start und einer Landung. Der Ortswechsel überspringt die Strecke dazwischen.

## Einzeldatei bauen

Zum Erzeugen der Einzeldatei im Hauptverzeichnis ausführen.

```sh
node prototypes/d-albuquerque/tools/bundle.js
```

Die Datei liegt danach in `prototypes/d-albuquerque/dist/`. Sie enthält die Windprofile, die Parallaxe und das Bildmaterial. Für den Flug sind weder ein Server noch weitere Dateien nötig.

Für die Entwicklung im Hauptverzeichnis `python3 -m http.server 8765 --bind 127.0.0.1` starten und [den Prototyp öffnen](http://127.0.0.1:8765/prototypes/d-albuquerque/). Ein Doppelklick auf die **unverpackte** `index.html` verwendet eine lokale Projektion und vereinfachten Schichtwind. Die Ballonphysik bleibt dieselbe. `node prototypes/d-albuquerque/tools/site.js` erzeugt die Website in `dist/site/`.

## Eingaben

| Taste | Wirkung |
| --- | --- |
| Esc | Im Flug anhalten und fortsetzen. Beim Fensterwechsel bleibt die Fahrt bis zur Rückkehr und Bestätigung stehen. |
| F | Flüge öffnen oder schließen. Die laufende Fahrt pausiert in der Auswahl. |
| 1–9 unter Reise | Die neun Etappen der Reihe nach. |
| 1, 2, 3 unter Übungen oder außerhalb des Menüs am Boden | Auftrieb, Windwechsel oder Ballast ausprobieren. |
| 4, 5, 6 außerhalb des Menüs am Boden | Albuquerque, Kalifornien oder Kappadokien wählen. |
| 0 oder 7 außerhalb des Menüs am Boden | Direkt zum Freiflug in Albuquerque. Die Ortswahl liegt unter Flüge → Reise → Freiflug. |
| ↵ | Nach einer gelungenen Etappe zum nächsten Startplatz. |
| K | Am Salzsee die Flugkurve, später mit Höhenhilfe die Windkarte öffnen oder verwerfen. |
| N | In Albuquerque am Boden den nächsten Morgen laden. Auch in der Flugwahl. |
| P | Windmessungen auf die Landschaft legen und die vorige Route in Gold einblenden. Am Boden auch eine weitere Sonde starten. Die erste steigt automatisch auf. |
| G vor dem Start | Hangar öffnen oder schließen. Mit ← und → zwischen 15, 30 und 45 kg Ballast wählen. |
| ↑ oder Leertaste | Abheben, danach eine höhere Stufe wählen. Im Handflug heizt der Brenner beim Halten weiter. |
| ↓ oder V | Eine tiefere Stufe wählen. Im Handflug öffnet Halten das Ventil. |
| M | Marker werfen. Der Ring zeigt den berechneten Aufschlag. Nach einem Fehlwurf ist ein neuer Abwurf möglich. |
| S | Einen der mitgeführten Sandsäcke abwerfen. Die Masse sinkt sofort um 15 kg. |
| T vor dem Start | Zwischen Höhenhilfe und Handflug wechseln. |
| I | Vor dem Abheben die Sondendrift lesen. Im Flug Temperatur der Innenluft, Wind, Steigrate und gegebenenfalls Sollhöhe einblenden. |
| H oder Auge | Freie Sicht ein- oder ausschalten. Auch während der Wiederholung. |
| Q | Ton ein- oder ausschalten. |
| R | Sofort von vorn. Nach der Landung geht auch die Leertaste. |
| A am Boden | Am ersten Morgen in Albuquerque die Vorführung starten. |
| L nach der Landung | Eigene Fahrt wiederholen. Nochmals L oder Esc beendet die Wiedergabe. |
| Leertaste während der Wiederholung | Anhalten oder fortsetzen. |
| ← und → während der Wiederholung | Zum vorherigen oder nächsten Ereignis springen. |

Die **Höhenhilfe** ist anfangs an. Der goldene Zeiger an der Skala zeigt den Wunsch des Piloten. Wähle eine Höhe direkt im Flugbild oder verwende die Stufen Landung, 18, 55, 125, 196, 265 und 335 m. In Kalifornien reicht die Sondenmessung bis 500 m. Eine zusätzliche Stufe bei 450 m erreicht die Rückströmung aufs Meer. Die Hilfe bedient ausschließlich Brenner und Ventil. Im Handflug steuerst du diese direkt. Die Sonde und die Messwerte sind auch im Handflug verfügbar.

## Was man am Flug ablesen kann

- Die verblassenden Punkte hinter dem Korb zeigen den tatsächlich zurückgelegten Weg. Die gestrichelte Vorschau vor ihm ist eine Schätzung. Beim Landen zeigt ein offener Ring den aus den Sondenwerten geschätzten Aufsetzpunkt.
- Die Skala wächst mit den Messungen der Sonde. Der Pfeil neben der aktuellen Höhe zeigt den örtlichen Wind, die Nadel über der Hülle die Steigrate. Bei einer Umkehr kann der Korb noch in die alte Richtung fahren.
- Nach einem Höhenwechsel oder Ballastabwurf schätzt die längere Vorschau die Bahn unter der Höhenhilfe aus der Sondenmessung. Im Handflug oder bei eingeschalteten Messwerten zeigt die kurze Pfeilspur sonst den Weiterflug mit geschlossenen Ventilen für 2,8 Spielsekunden. Die Temperatur steigt zuerst, die Geschwindigkeit folgt.
- Ein abgeworfener Sack verringert die Gewichtskraft unmittelbar. Die Geschwindigkeit bleibt im Moment des Abwurfs stetig. Den Unterschied sieht man am Verlauf der Vorschau und an der Aufsetzgeschwindigkeit.
- Die Auswertung nennt Abstände und Aufsetzgeschwindigkeit. Es gibt keine Zeitwertung. Beim Rückzoom erscheint die gesamte Spur. Die Wiederholung zeigt die letzte Fahrt viermal schneller und bleibt bis zum Neustart im Arbeitsspeicher.

## Was die Sonde weiß

Der [National Weather Service in Albuquerque](https://www.weather.gov/abq/clifeatures_balloonfiesta) beschreibt die morgendliche Box als Talwind unter einer Inversion. In der kalten Luft am Boden kann der Wind nach Süden wehen, in der höheren Schicht nach Norden. Auf der Rundflugkarte ist Süden links. Ein Gegenwind in der Höhe ist keine allgemeine Eigenschaft eines Ballonflugs.

Wie bei der [Windbestimmung aus Ballonpositionen](https://www.weather.gov/epz/upperair) wird die Drift gemessen. Erst bei Austritt aus einer Schicht kennt die Sonde Δx und Δt. Mit **I** erscheint für jede erfasste Schicht der Mittelwert Δx/Δt entlang der Bildachse. Im Normalbild teilen sich benachbarte Messschichten mit gleicher Richtung einen Pfeil. Seine Länge hängt vom Mittel dieser Schichtwerte ab. Der aktuelle Wind am Korb kann davon abweichen. Ein Punkt kennzeichnet einen schwachen Mittelwind. Gegenwind meldet die Anzeige erst nach einer deutlichen Messung in der anderen Richtung.

Im Modell beginnt die Messung 3 m über dem Boden, reicht zunächst bis 25 m und danach je 25 m weiter bis 375 m. Die Sonde steigt mit angenommenen 7 m/s relativ zur Luft auf. Dazu kommt die vertikale Windkomponente. Vor dem Start bleibt das Wetterprofil auf der Ausgangszeit stehen, erst der Abflug setzt dessen Uhr in Gang. Eine spätere Messung ersetzt die frühere. Eine Radiosonde könnte auch Feuchte, Druck und Temperatur messen. Diese Sensoren sind hier nicht nachgebildet.

## Raum und Licht

In Albuquerque folgen Start, Steigflug und Umkehr einer einzigen Projektion mit fester Brennweite. Dort fährt die Kamera nach dem Aufsetzen zurück. In Tibet beginnt die weite Kamerafahrt über dem zweiten Pass. Der Kamm, drei einzelne Bäume, die Tuffwand und drei getrennte Landzungen der Küste besitzen feste Anker. Die Breite jeder Fotografie ist in Metern festgelegt. Aus der Breite und den Quellpixeln folgt die Höhe. Hochformat und Breitbild zeigen verschiedene Ausschnitte. Ein Formatwechsel ersetzt sofort die alte Brennweite. Die Uferkurven werden auf der Bodenebene abgetastet. Der Vordergrund kommt nach der Gondel. Die Motive aus Midjourney und ihre Herkunft sind im [Versuchsprotokoll](../../docs/feel/LOG.md) aufgeführt. Die Ladung des Wagens federt beim Bremsen nach. Der Kranichzug über dem Fluss hat keinen Einfluss auf die Flugbahn.

In Albuquerque steigt die Sonne in geraffter Zeit. Die dünnen Wolkenbänke liegen hinter der Sonnenscheibe. Der Grat verdeckt anfangs die Scheibe und kann auch den Schwarm verdecken. Die Kappe erreicht das Licht vor dem Korb. Azimut, Schattenrichtung, Reflexion und Durchlicht hängen zusammen. Die Tageszeit ist eine Inszenierung. Der Sonnenstand stammt aus der Spieluhr, das Wetter aus dem Windprofil. An der Küste liegt über dem Meer eine Dunstschicht mit der Dichte der Startstunde im Profil.

Das Hüllenmodell umfasst zwanzig Stoffbahnen. Die Querschnitte sind auf das Volumen des Flugmodells skaliert. Ein Software-Rasterizer berechnet Beleuchtung, Drehlage und Glühen aus dem Netz. Die Aufhängung übernimmt die Querbeschleunigung aus der Physik. Ihr Pendeln, die leichte Dehnung im Brennerlicht und die Vergrößerung für kleine Bildschirme sind rein visuell. Für Auftrieb, Masse und Bahn bleibt das gemeinsame Physikmodul maßgeblich.

## Freiflug

Mit F eine der drei Kulissen wählen. Albuquerque, die kalifornische Küste und Kappadokien verwenden die handgebauten Windprofile im Repository. Alle drei Orte sind künstlerische Ansichten. Der Boden des Flugmodells bleibt eben. Die Fahrt des Heißluftballons verwendet die horizontale Windkomponente. Der Freiflug ist jederzeit über die Reise erreichbar. Nach der Landung in Tibet führt ↵ zum freien Start in Albuquerque. Im Freiflug gibt es weder eine Zeitvorgabe noch ein Zielfeld. Der Flug endet mit der Landung. Die angezeigte Strecke summiert alle horizontalen Wege über Grund, auch bei einer Umkehr. Bei der Landung erscheint der Abstand zum Start zusätzlich, wenn er davon abweicht.

## Werkstatt für Bild und Ton

Mit `node prototypes/d-albuquerque/tools/bundle.js --studio` entsteht eine separate Datei in `dist/studio.html`. Erst dort enthält das Flugmenü die Werkstatt. Die normale Fassung ohne die Option `--album` enthält keine Musikaufnahme.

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
| `game/loadout.js` | Massenbilanz, Säcke und Blick durch das Hangartor |
| `game/regions.js` | Landschaft, Etappen, Modellwinde und lokale Importe |
| `game/plan.js`, `game/chart.js` | Messwerte, Kursentwurf, Querschnitt und Projektion ins Flugbild |
| `game/survey.js` | Sichtbare Sondenmessungen und Spur des vorigen Rundflugs |
| `game/plates.js` | Bildplatten aus `sandbox/assets/plates/` und `game/art/` |
| `game/modules.mjs` | Bindet `wind/` und `parallax/` über `createWindField(profile).wind(x,h,t)` und `createScene(canvas,sceneJSON)` an. |
| `game/sim.js` | Ziele, Ereignisse und Vorschau. Die Physik stammt aus `src/physics/`. Für die Vorhersage wird eine Kopie des Ballons weitergerechnet. |
| `game/trim.js`, `game/autopilot.js` | Höhenhaltung und davon getrennte Vorführung |
| `game/daylight.js`, `game/flock.js` | Lichtverlauf und Kranichzug anhand der Flugzeit |
| `game/envelope.js` | Geometrie, Tiefenpuffer, Beleuchtung der Hülle |
| `game/projection.js` | Gemeinsame Fluchtlinie und Abstand der Weltebenen |
| `game/scene.js`, `game/paper.js` | Projektion der Ebenen, Bäume, Ufer, Schatten und Texturen. Die Flanke mit der Schattenseite und die fernen Mesas stammen aus der ersten Aufnahme. |
| `game/view.js`, `game/hud.js` | Kamera, Ballon, Pickup, Flugspur, Windleiter und Messwerte |
| `game/replay.js` | Zeitlich abgetastete Flugzustände und Sprungmarken. Beim Sichten bleibt die Simulation stehen. |
| `game/audio.js`, `game/score.js`, `game/app.js` | Web Audio, Musikeinsätze, Eingaben, Bildwechsel und Spielschleife |
| `game/mountains.js`, `game/dusk.js` | Neckartal, Bhutan und Tibet, Wolkenebenen, Sonnenuntergang und Mondaufgang |
| `game/low.js`, `game/curve.js`, `game/lab.js` | Tiefflüge, Messkurve und Luftwaage |

## Prüfen

Im Hauptverzeichnis mit einer aktuellen Node-Version ausführen. Für die direkten Importe der Windmodule ohne Paketdatei eignet sich Node 22.7 oder neuer.

```sh
node prototypes/d-albuquerque/test/sim.test.js
node prototypes/d-albuquerque/test/realwind.test.mjs
node prototypes/d-albuquerque/test/projection.test.mjs
node prototypes/d-albuquerque/test/envelope.test.mjs
node prototypes/d-albuquerque/test/loadout.test.mjs
node prototypes/d-albuquerque/test/sounding.test.mjs
node prototypes/d-albuquerque/test/journey.test.mjs
node prototypes/d-albuquerque/test/plan.test.mjs
node prototypes/d-albuquerque/test/mornings.test.mjs
node prototypes/d-albuquerque/test/feel.test.mjs
```

Der letzte Test prüft die Trägheit, die sofortige Massenänderung, die beiden Vorhersagen, die Wiederholung und 16 komplette Flüge mit verschiedenen Beladungen, mit und ohne Sandsack im Anflug. Der Etappentest umfasst 16 weitere Flüge über der Küste und dem Tal. Die Reaktionszeiten sind vorgegeben. Ein Test mit Erstspielern steht aus.

Für die Browserprüfung den lokalen Server starten und mit installiertem Playwright samt Chromium `node prototypes/d-albuquerque/tools/feel.cjs` aufrufen. Optional gibt `CHROME` den Pfad zum Browser an. Aufnahmen und Tonprobe liegen in `dist/feel/`. Der Test treibt die Spieluhr schrittweise voran, fliegt einen Entwurf nach festen Eingabezeiten, misst die gezeichneten Fußpunkte und Seitenverhältnisse, wechselt während eines Flugs das Format und prüft Sonne, freie Sicht, Massenbilanz sowie den Wechsel zwischen den drei Etappen, Neustart, Touch-Eingaben, Wiederholung, Windprofile, Panorama, Tonimport und die Einzeldatei ohne weitere Netzabrufe. Das Spiel selbst braucht kein npm-Paket.

### Windarchiv

Unter **F → Übungen → Anderer Wind** liegen die Morgen vom 17. Oktober 2023 und 13. Oktober 2024. Die Aufgabe bleibt gleich. **N** durchläuft alle fünf Morgen, **R** wiederholt denselben, **4** öffnet die ursprüngliche Box.

Für beide Tage verwenden wir die [NOAA-HRRR-Modellanalysen der Atmosphärenstudie](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/tree/57d4c56b90195fb7cb2a1b08b80673c35edd6cf5/docs/feel/opening/air/weather) um 13 UTC am Gitterpunkt des Balloon Fiesta Park. Es sind historische Modellfelder. Der Spielwind bleibt über den Platz und die Zeit der Fahrt konstant bei gleichem Abstand zum Boden. Die Starttemperatur ist durch den tiefsten Modellwert in etwa zehn Metern Höhe angenähert. Für die weitere Temperaturentwicklung gilt das bestehende Atmosphärenmodell. Die Sonnenbahn bleibt künstlerisch gesetzt.

Für den Datenabgleich im Verzeichnis von Prototyp D mit einer separaten Kopie der verlinkten Studie `node tools/archive.mjs /pfad/zur/studie/weather --check` ausführen. Der Importer dreht die Gitterwinde in geografische Koordinaten. Die Seitensicht behält nur die Nordkomponente. Die vertikale Interpolation erfolgt in 20-m-Schritten mit weichen Übergängen und der üblichen Bodenreibung des Windmoduls. Unterhalb des ersten und oberhalb des letzten Stützwerts gilt der jeweilige Randwert. Die Karte bekommt ausschließlich Sondenwerte.
