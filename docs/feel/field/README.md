# Albuquerque · Vergleich mit 07

Die ersten fünf Beobachtungen in der Reihenfolge ihrer Bedeutung für den Flug. Alle Bildfolgen stammen aus der eigenständigen Datei in Chromium. Die Ausschnitte sind zeitlich gerafft. Die ersten beiden Zeilen zeigen besonders gut, warum Wind in der Höhe und Bewegung über Grund getrennte Beobachtungen sind.

| Beobachtung | Vergleich | Änderung |
| --- | --- | --- |
| 1. Bei starkem Talwind kann der obere Pfeil über dem Bildschirm liegen. | [Vorher](leiter-vor.webp) · [Nachher](leiter-nach.webp) | Die Leiter hat Platz für die volle Messhöhe. Ihre Skala gilt auch für das Antippen. |
| 2. Der erste Höhengewinn verschwindet vor der dunklen Flanke. | [Vorher](start-vor.webp) · [Nachher](start-nach.webp) | Windsäcke am Boden, ein Band am Korb, mehr Himmelslicht auf der Hülle. |
| 3. Im Sinken lässt sich der Nachlauf des Brenners schwer abschätzen. | [Vorher](sinkweg-vor.webp) · [Nachher](sinkweg-nach.webp) | Unter Messwerte erscheint der Tiefpunkt bei sofortiger Dauerflamme. |
| 4. Die erste Übungsroute lässt sich auswendig fliegen. | [Vorher](wind-vor.webp) · [Nachher](wind-nach.webp) | Auf zwei historischen Morgen braucht dieselbe Strecke andere Entscheidungen. |
| 5. Der Boden läuft beim Abheben mit. Die Vergrößerung der Hülle verzerrt die Schattenlänge. | [Vorher](ufer-vor.webp) · [Nachher](ufer-nach.webp) | Die Kamera hält die ersten Meter. Textur und Schatten bleiben am Gelände. |

Die Vergleiche zeigen die Schritte einzeln. Bei der ersten Archivaufnahme lag der obere Pfeil noch außerhalb des sichtbaren Bereichs. Die Korrektur ist oben im Vergleich der Leiter zu sehen.

## Ein Versuch ohne Erklärung

Das Spiel direkt öffnen. Eine Person, die es noch nicht kennt, nach zehn Sekunden zeigen lassen, wo der Marker hinmuss und wo die Fahrt enden soll. Beim nächsten Versuch denselben Morgen wiederholen. Beobachten, ob sie beim zweiten Anflug früher handelt. Erst danach das Wetter wechseln und beobachten, ob sie auf die Sonde wartet.

Die [Testprotokolle](../LOG.md) dokumentieren Berechnungen und gesteuerte Testflüge. Wie viele Menschen die Ziele beim ersten oder zweiten Versuch schaffen, ist offen.

## Abnahme des Feldflugs · 19. Dezember 2026

[Chromium-Lauf beider Einzeldateien](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50505851852). Beide Dateien erhalten dieselben Tasten und dieselben Wartezeiten. Die Bildpaare sind zeitlich geraffte Ausschnitte. Der frühere Feldflug stammt aus `e6bf483`, der getestete Stand aus `b80b1e7`.

| Spielsituation | Aufnahme vorher | Aufnahme nachher | Beobachtung |
| --- | --- | --- | --- |
| 42 · Drei Sekunden sondieren, starten, viermal höher | [Querung](flug-querung-vor.webp) | [Weiterflug](flug-querung-nach.webp) | Der alte Lauf endet in der Luft. Der neue fliegt weiter. |
| 42 · Morgen II vor dem Start | [Vorbereitung](flug-karte-vor.webp) | [Ankündigung](flug-karte-nach.webp) | Die Karte zeigt Richtung und Höhe der einmaligen Querung. |
| 43 · Zu früh abwerfen | [Auftrag verloren](flug-wurf-vor.webp) | [Zweiter Wurf](flug-wurf-nach.webp) | M bleibt nach dem Fehlwurf verfügbar. |
| 44 · ↑ zwölf Sekunden halten und drei Sekunden warten | [679,9 m](flug-hoehe-vor.webp) | [56,5 m](flug-hoehe-nach.webp) | Die gewählte Stufe bleibt 55 m. |
| 45 · Abheben | [Start](flug-start-vor.webp) | [Start](flug-start-nach.webp) | Drei und 5,2 Sekunden nach der Zündung. Das Gelände bleibt der Bezugspunkt. |
| 46 · Auswahl und Auswertung | [Früher](flug-reise-vor.webp) | [Jetzt](flug-reise-nach.webp) | Ein Satz pro Strecke. Nach der Landung sind Abwurf und Aufsetzen getrennt erkennbar. |

Zur Reproduktion beide Versionen jeweils mit `node prototypes/d-albuquerque/tools/bundle.js` bauen. Anschließend den [Vergleich](../../../prototypes/d-albuquerque/tools/contrast.cjs) mit der aktuellen und der früheren HTML-Datei als Argumente ausführen. Für regelmäßige Prüfungen genügt die aktuelle Datei. Die historische Flugzeughöhe ist durch den Startwert 10000 reproduzierbar.

Der [vollständige Flug](../../../prototypes/d-albuquerque/tools/feel.cjs) wirft zuerst absichtlich zu früh. Der zweite Wurf trifft. Landung nach 75,19 Sekunden, 1,79 m links der Feldmitte mit 2,47 m/s. Danach gehen Wiederholung, Kalifornien und Kappadokien in derselben Datei weiter. Beide Archivwetter enden ebenfalls mit einem Treffer und einer sanften Landung. Im Modelltest lässt sich auch ein vollständig überfahrenes Küstenziel über den Rückwind erreichen.
