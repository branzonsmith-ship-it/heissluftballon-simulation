# sandbox/ – Wind und Kulisse ausprobieren

```sh
python3 -m http.server 8000        # im Repo-Wurzelordner (ES-Module laufen nicht über file://)
# http://localhost:8000/sandbox/
```

Ballon ziehen und loslassen: er treibt mit dem Wind seiner Höhe. **P** lässt einen Pilotballon steigen, Leertaste pausiert.
Rechts die Bedienleiste: Ort, Tageszeit, Windanzeige, jeder Stil-Wert, jede Ebene. „Einstellungen als JSON kopieren“ legt alles in die Zwischenablage.

| Datei | Inhalt |
|---|---|
| `main.js` | Sandkasten: Ballon, Pilotballon, Rauch, Fahnen, Windleiter, Statisten – alles hängt an `wind()` |
| `scenes/*.json` | Kulisse je Ort: Palette, Ebenen, Himmel/Dunst zu Tageszeiten |
| `assets/manifest.json` | Liste der Archivfotos mit Quelle und Rechtevermerk |
| `tools/fetch-assets.mjs` | lädt die Fotos nach `assets/photos/` und schreibt `assets/CREDITS.md` |
| `tools/shots.mjs` | Screenshots aller Orte zu drei Tageszeiten nach `docs/shots/` |
| `vendor/lil-gui.esm.min.js` | lil-gui 0.20 (MIT), lokal statt CDN, damit es offline läuft |

## Screenshots

```sh
npm i --no-save playwright          # oder playwright-core und --chrome /pfad/zu/chrome
node sandbox/tools/shots.mjs
```

## Bildplatten (Stand 18.12.2026, zweite Runde)

Statt Archivfotos kommen die Bilder jetzt aus Midjourney: je Tiefenebene ein eigenes Bild vor einfarbigem Himmel.
`assets/source/` = Originale, `assets/plates.json` = Zuschnitt, `python3 sandbox/tools/cutout.py` stellt frei nach
`assets/plates/` und schreibt `index.json` mit Größe und Trefferform. Braucht `opencv-python` – nur dieses Werkzeug.

- **Albuquerque** besteht aus zehn Reihen in zehn Tiefen (`rows` in `scenes/albuquerque.json`): drei Bergketten, zwei Tafelberg-Reihen,
  zwei Dünenreihen, zwei Häuserreihen, eine Pflanzenreihe, dazu Pflanzen im Vordergrund. Je Reihe gibt man Platte, Tiefe, Fußlinie und Höhe
  in Bildschirm-Pixeln an; `main.js` rechnet daraus Breite und Lage aus. Die Kacheln stammen aus Midjourney V9 mit `--tile x` und schließen links/rechts nahtlos.
- Sechs der zwanzig Kacheln sind ungenutzt (`unused` in `plates.json`): ihr Himmel ist am Horizont grau-oliv, der Freisteller trennt ihn nicht sauber.
- `node sandbox/tools/pan.mjs` rendert eine Kamerafahrt als GIF – Parallaxe sieht man nur in Bewegung.
- **Küste und Kappadokien** sind noch die gezeichnete Fassung der ersten Runde.
- Die Ballon-Statisten sind Farbton-Varianten derselben Platte.
- Der Archivfoto-Weg (`manifest.json`, `fetch-assets.mjs`) ist damit überholt und nur noch als Alternative im Repo.

## Offen – Übergabe an die nächste Sitzung

Diese Sitzung hatte **kein Netz zu den Bildarchiven, zu Open-Meteo und keinen Schreibzugriff aufs Repo**. Deshalb:

1. **Fotos fehlen noch.** Die Screenshots in `docs/shots/` zeigen die Farbflächen-Fassung. Mit Netz:
   `node sandbox/tools/fetch-assets.mjs` – das Skript ist gegen die echten Server noch nicht gelaufen.
   Einträge mit `"verified": false` im Manifest haben eine ungeprüfte Adresse.
2. **Ausschnitte nachstellen.** Niemand hat die Fotos bisher gesehen; `textureRect` in den Szenen ist geschätzt.
   Im Sandkasten unter „Ebenen → … → Fotoausschnitt“ schieben, bis kein Himmel mehr in der Bergform sitzt, dann JSON kopieren und in `scenes/` eintragen.
3. **`assets/CREDITS.md` nach `docs/bildquellen.md` übernehmen** – dort steht bisher „keine Archivbilder eingebunden“.
4. **Freigestellte Foto-Figuren** (Ballone aus dem Fiesta-Foto, Vögel, Flugzeug) sind noch gezeichnete Papierformen. `parallax` kann PNGs mit Transparenz (`image` + `hit`), das Freistellen selbst ist nicht gebaut.
5. **Open-Meteo einmal echt abrufen** (Bedienleiste „Echte Winddaten“).
6. Screenshots neu rendern und committen.

## Abweichungen von CLAUDE.md – bitte im Team entscheiden

- CLAUDE.md verlangt klassische `<script>`-Dateien (läuft über `file://`), Handoff D verlangt ES-Module. Gebaut nach Handoff D; der Sandkasten braucht deshalb einen lokalen Server.
- CLAUDE.md und `docs/bildquellen.md` sagen „alles selbst gezeichnet, Kupferstich-Look“; Handoff D verlangt Foto-Collage. Gebaut nach Handoff D.
- `layers(t)` liefert `{from, to, speed}` wie `windLayers` im Albuquerque-Prototyp, damit das Modul dort direkt einsetzbar ist.
