# Wind · Zwei Richtungswechsel

## 11 · Tiefflug

Die Windfahnen lesen das Albuquerque-Profil am eigenen Ort auf fünf Metern Höhe. Der Ballon erhält die horizontale Komponente an seinem tatsächlichen Ort und zu seiner Modellzeit. Innerhalb dieser kurzen Fahrt geht es um die verzögerte Höhenreaktion. Keine Schichtwahl und keine Behauptung über heutiges Wetter.

## Archiv 10 · Steigversuch

Beim Start wirkt das handgebaute Albuquerque-Profil. Der isolierte Höhenversuch vergleicht nur die Vertikalbewegung. Die nächste Wettersitzung soll mit dokumentierten Messungen arbeiten. Siehe ../air/Fable-10.md.

## Archiv 09 · Band am Wagen

In der spielbaren Probe zeigt nur das Band am Wagen die relative Luftbewegung. Die Kamera ändert die Größe des Wagens erst nach dem Halt durch einen Schnitt. Für die Strecke bis zum Halt und die Radwinkel gilt weiterhin `WindStudy.at`. Der Brenner und das Abheben nutzen dieselbe Wettervorlage. Die weitergehende Messung mit der Sonde bleibt im Schnittplatz von 08.

## Hintergrund · 08

Ein Band sitzt am Wagen. Ein zweites, weit entfernt am Boden, bleibt die ganze Zeit nach links gespannt. Am fahrenden Wagen weht das Band nach rechts. Beim Bremsen hängt es kurz durch. Erst im Stand zeigen beide in dieselbe Richtung. Sekunden später driftet die Sonde über den Wagen zurück, obwohl beide Bänder weiter nach links zeigen.

## Arbeit an der Einstellung

Den gleichen Ausschnitt einmal mit und einmal ohne das feste Vergleichsband zeigen. Am Wagen die Neigung aus `relative` ableiten. Die Länge des Stoffs bleibt gleich. Das Band darf in der Mitte des Wechsels senkrecht hängen. Der Wagen fährt noch etwa einen Meter.

| Beobachtung | Zeit im Bild | Position |
| --- | --- | --- |
| Band hängt durch | 4,99 s ab Fahrtbeginn | 1 m rechts vom Haltepunkt |
| Wagen steht | 6,00 s ab Fahrtbeginn | 0 m |
| Sonde wendet | 1,94 s ab Freigabe | 67 m links, 119 m hoch |
| Sonde kreuzt den Haltepunkt | 4,28 s ab Freigabe | 258 m hoch |

## Stummer Versuch

Ohne Ton, Pfeile und Text bis zum Halt spielen. Vor der Freigabe den ersten Weg der Sonde mit dem Finger vorspuren lassen. Dann die Sonde zeigen. Im Flug den Korb links am Wagen vorbeitreiben lassen. Den Spieler bitten, wieder beim Wagen zu landen. Zuerst beobachten, ob er zum Wenden die Höhe wechselt. Danach mit einer anderen Schichthöhe wiederholen. Wer seine Wende nach der zweiten Spur verlegt, hat mehr als den Zeitpunkt der ersten Fahrt behalten. Noch nicht mit Erstspielern geprüft.

## Modell und Übergabe

Nur in `docs/feel/opening/wind/` arbeiten. In `model.js` die Fahrt über `car` variieren. Die eigentliche Windmessung stammt aus `WindStudy.create(createWindField, profile)` mit `wind/index.js` und dem lokalen Modellprofil `wind/profiles/albuquerque.json`. Der Halt ist auf 07:12 Uhr gesetzt wie am ersten Morgen in D.

- `at(t)` liefert Ort in m und die Geschwindigkeiten von Wagen, Luft und Luft relativ zum Wagen in m/s. Rechts ist positiv. Am Band gilt Luftgeschwindigkeit minus Fahrgeschwindigkeit. Strömung um die Karosserie und Stoffträgheit bleiben offen.
- `probe(t)` liefert x und Höhe in m sowie den örtlichen Horizontalwind in m/s. Start in 3 m Höhe. Die Sonde steigt relativ zur Luft mit 7 m/s, folgt horizontal ohne Trägheit und spürt auch Vertikalwind. Feste Schritte von 1/60 s, Ende beim ersten Schritt ab 900 m oder nach 185 Modellsekunden.
- Beide Zeiten sind Bildsekunden. Die Fahrt läuft in Echtzeit. Ab dem Halt laufen Wind und Sonde 8,5-mal schneller. Für gleichzeitige Beobachtungen `at(stop + t)` und `probe(t)` verwenden.

Aus der Projektwurzel mit `node --test docs/feel/opening/wind/model.test.mjs` prüfen. Bild und Ton bleiben eigene Entwürfe. Änderungen an D und neue Grafiken erst nach Freigabe.
