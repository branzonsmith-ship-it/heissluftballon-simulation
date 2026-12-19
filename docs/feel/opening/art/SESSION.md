# Bildgestaltung · Erster Morgen

## 11 · Tiefflug

A3, C3 und D1 sind ausgewählt. Sie bleiben für den Aufbau reserviert. Auf der Ebene stehen nur die Windbänder. Höhe und Richtung des roten Stoffs haben je eine Messfunktion. Die erste Flanke und ihr Schatten bleiben ein Bild. Die feste Brennweite für die ganze Strecke steht in pass/view.js.

## Archiv 10 · Steigversuch

Gipfel und dreieckige Schattenseite bleiben als unteilbare Originalaufnahme in flanke.webp. Nur mesas.webp dahinter und die Salzfläche bewegen sich in anderer Tiefe. Keine Menschen, keine Autofahrt. Keine Midjourney-Probe vor Freigabe ins Bild einsetzen. Beim nächsten Schnitt art/range.test.cjs ausführen.

## Archiv 09 · Stücke zur Sichtung

Die Flanke bleibt unverändert. Drei neue Motive aus Midjourney V9 liegen außerhalb des Exports. Vor Freistellung, Hochskalierung und Übernahme entscheidet Schnack einzeln. Auf der Ladefläche sind derzeit gezeichnete Stellvertreter. Kein Austausch des Wagens in der Seitenansicht.

| Teil | Vorschlag | Prüfen |
| --- | --- | --- |
| [Heck 4](https://www.midjourney.com/jobs/a80f4438-f3e1-4356-9e20-166a6e3919c7?index=3) | Große dunkle Diagonale im offenen Laderaum | Der Horizont und die Wüste gehören zum Spiel. Nur das Blech freistellen. |
| [Korb 1](https://www.midjourney.com/jobs/48ab1227-0368-4bb9-814b-05c52540e147?index=0) | Lichtkante rechts, schwarzer Rand links | Den Lederrand in Vorder- und Rückseite teilen. Dazwischen verschwinden die Flaschen. |
| [Flasche 4](https://www.midjourney.com/jobs/57ad3307-8333-440a-b7a1-ede29c6a0c57?index=3) | Breiter Fuß und ein Bügel, der auch klein zu sehen ist | Den fotografierten Schlagschatten getrennt halten. Er muss beim Hochnehmen am Blech bleiben und verblassen. |

Die [gepolsterte Variante](https://www.midjourney.com/jobs/0d944c47-733f-44c0-be73-578dfd72575c?index=0) kann mit einem Sandsack verwechselt werden. Für die Anmutung ist sie interessant, für die Lesbarkeit schwächer.

Die Zeichnungen in `strap.js`, `bed.js` und `cylinder.js` haben getrennte Anker. Die Totale in `field.js` verwendet dieselbe Bergvorlage wie die Rückansicht und den vorhandenen dreidimensionalen Stoff. Die Kamera braucht 104 % der Bildbreite für den Berg. Die Druckvorlage hat 2.172 Pixel, die maximale Rasterbreite des Exports beträgt 3.200 Pixel. Oberhalb von 2.088 Pixel Bildbreite wird die Vorlage vergrößert. Die vergrößerte Darstellung enthält keine neuen Felsdetails.

## Hintergrund · 08

**Festgelegt · erster Gipfel.** Der Korb muss sich im ersten Augenblick des Abhebens vom eigenen Schatten lösen. Ob man den Spalt erkennt, entscheidet über die Bildkomposition.

## Landschaft

**A · Die Flanke.** Das erste Motiv (`game/ridge.webp`) hat links bei einem Viertel der Breite einen goldenen Gipfel und darunter ein einziges violettes Schattendreieck. Beides behalten. Rechts bleibt die Senke für die Hülle frei. Die Kamera lässt den Pickup in diesen freien Raum fahren. Am Salzrand bei Zeile 700 die Bodenfläche anschließen. Das Foto enthält bereits Himmel und Morgenlicht. Die Sonne bleibt außerhalb des Bildes rechts.

## Material und Bewegung

Der Pickup ist im Original nach rechts orientiert und von links beleuchtet. Wie in `view.js` Karosserie, Naben und Ladung gemeinsam spiegeln. Die Sonne des ersten Morgens trifft dann die rechte Seite. Schatten fallen nach links. Ladung und Räder getrennt bewegen. Nach dem Ausladen muss die Ladefläche leer sein. Die warme Glanzkante auf dem Blech konkurriert mit der Flamme. Ihren Kontrast zuerst im Bild mit brennender Flamme beurteilen.

## Auflösungsprobe

`node docs/feel/opening/art/audit.cjs` im Projektordner liest die WebP-Köpfe. Für Flug 07 verwendet die Probe die echte Brennweite und Tiefe aus Prototyp D. Für den Entwurf sind 15 % seitliche Reserve insgesamt und höchstens 15 % Bildbreite für den Wagen angesetzt. Das sind Planwerte. Bei weiterer Annäherung die größte gezeichnete Breite nachmessen.

| Ebene | Datei in Pixeln | Bedarf bei 2.648 × 1.900 | Bedarf bei 3.840 × 2.160 |
| --- | ---: | ---: | ---: |
| A · Flanke im Entwurf | 2.172 × 724 | 3.046 px | 4.416 px |
| Sandia im Flug 07 | 1.550 × 356 | 3.242 px | 4.414 px |
| Pickup im Flug 07 | 602 × 280 | 128 px | 174 px |
| Pickup im Entwurf, Obergrenze | 602 × 280 | 398 px | 576 px |

Der Berg wird auf großen Bildschirmen vergrößert. Die Option `--strict` beendet die Probe deshalb mit Status 1. Für A bei UHD mindestens 4.416 × 1.472 px im Verhältnis 3∶1 vorsehen. Nach der Freigabe am besten vom größten verfügbaren Original ausgehen. Erst die Kante prüfen, dann fürs Spiel komprimieren.

## Nächste Sichtung mit Schnack

1. Nur den ersten Gipfel verwenden. Wagen in der Seitenansicht über die Fahrt hinweg gleich groß halten.
2. Am Halt und beim Abheben bei 100 % auf Säume am Grat, glatte Reifenauflage, die Richtung des Bandes und einen freien Spalt unter dem Korb prüfen. Das Band folgt dem Wind relativ zum Wagen. Beim Bremsen hängt es vor dem Richtungswechsel kurz durch.
3. Der Berg ist entschieden. Heckansicht, Flasche und Korb vor Übernahme oder Hochskalierung einzeln mit Schnack sichten.

Diese Sitzung pflegt nur `docs/feel/opening/art/`. Bei einer neuen Fassung dieselbe Größenprobe wiederholen und die geänderte Bildentscheidung samt Vergleich festhalten.
