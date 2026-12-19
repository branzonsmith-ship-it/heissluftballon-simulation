# Bildgestaltung · Erster Morgen

**Empfehlung A.** Der Korb muss sich im ersten Augenblick des Abhebens vom eigenen Schatten lösen. Ob man den Spalt erkennt, entscheidet über die Bildkomposition.

## Zwei Einstellungen zur Wahl

**A · Die Flanke.** Das erste Motiv (`game/ridge.webp`) hat links bei einem Viertel der Breite einen goldenen Gipfel und darunter ein einziges violettes Schattendreieck. Beides behalten. Rechts bleibt die Senke für die Hülle frei. Die Kamera lässt den Pickup in diesen freien Raum fahren. Am Salzrand bei Zeile 700 die Bodenfläche anschließen. Das Foto enthält bereits Himmel und Morgenlicht. Die Sonne bleibt außerhalb des Bildes rechts.

**B · Die Wand.** Den langen Sandia-Grat (`game/art/sandia.webp`) und die tiefe blaue Schattenseite behalten. Den Grat so tief setzen, dass die gefüllte Hülle vor dem Himmel steht. Das Licht auf den feinen Felsritzen zurücknehmen. Eine schmale helle Salzfläche trennt die Reifen vom Berg. Die Wand gibt einen festen Bezugspunkt für die erste kleine Höhenänderung.

## Material und Bewegung

Der Pickup ist im Original nach rechts orientiert und von links beleuchtet. Wie in `view.js` Karosserie, Naben und Ladung gemeinsam spiegeln. Die Sonne des ersten Morgens trifft dann die rechte Seite. Schatten fallen nach links. Ladung und Räder getrennt bewegen. Nach dem Ausladen muss die Ladefläche leer sein. Die warme Glanzkante auf dem Blech konkurriert mit der Flamme. Ihren Kontrast zuerst im Bild mit brennender Flamme beurteilen.

## Auflösungsprobe

`node docs/feel/opening/art/audit.cjs` im Projektordner liest die WebP-Köpfe. Für Flug 07 verwendet die Probe die echte Brennweite und Tiefe aus Prototyp D. Für den Entwurf sind 15 % seitliche Reserve insgesamt und höchstens 15 % Bildbreite für den Wagen angesetzt. Das sind Planwerte. Bei weiterer Annäherung die größte gezeichnete Breite nachmessen.

| Ebene | Datei in Pixeln | Bedarf bei 2.648 × 1.900 | Bedarf bei 3.840 × 2.160 |
| --- | ---: | ---: | ---: |
| A · Flanke im Entwurf | 2.172 × 724 | 3.046 px | 4.416 px |
| B · Sandia im Entwurf | 1.550 × 356 | 3.046 px | 4.416 px |
| Sandia im Flug 07 | 1.550 × 356 | 3.242 px | 4.414 px |
| Pickup im Flug 07 | 602 × 280 | 128 px | 174 px |
| Pickup im Entwurf, Obergrenze | 602 × 280 | 398 px | 576 px |

Beide Bergmotive werden vergrößert. Die Option `--strict` beendet die Probe deshalb mit Status 1. Für A bei UHD mindestens 4.416 × 1.472 px im Verhältnis 3∶1 vorsehen. Nach der Freigabe am besten vom größten verfügbaren Original ausgehen. Erst die Kante prüfen, dann fürs Spiel komprimieren.

## Nächste Sichtung mit Schnack

1. A und B mit identischer Fahrt, gleichem Licht und identischer Korbposition zeigen. Einmal stumm bis zum Abheben laufen lassen.
2. Am Halt und beim Abheben bei 100 % auf Säume am Grat, glatte Reifenauflage, die Richtung des Bandes und einen freien Spalt unter dem Korb prüfen. Das Band folgt dem Wind relativ zum Wagen. Beim Bremsen hängt es vor dem Richtungswechsel kurz durch.
3. Schnacks Wahl für Landschaft, Wagen, Hülle und Gesamtbild getrennt festhalten. Stand heute ist alles Entwurf. Neue Midjourney-Arbeiten und Übernahme ins Spiel erst nach ausdrücklicher Freigabe.

Diese Sitzung pflegt nur `docs/feel/opening/art/`. Bei einer neuen Fassung dieselbe Größenprobe wiederholen und die geänderte Bildentscheidung samt Vergleich festhalten.
