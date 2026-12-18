# Auftrag A: Die Kupferstich-Grafik ausarbeiten

> Diesen ganzen Text in eine neue KI-Sitzung kopieren, die Schreibzugriff auf
> https://github.com/branzonsmith-ship-it/heissluftballon-simulation hat.

## Worum es geht
Wir bauen ein Lehrspiel zur Wissenschaftskommunikation: Laien sollen spielerisch verstehen, warum ein
Heißluftballon fliegt. Es besteht aus sieben „Tafeln“ (Levels). Optisch soll alles wie eine **handkolorierte
Kupfertafel aus einem Physik- oder Ballonfahrtbuch von 1783 bis 1890** aussehen: Papier, Druckerschwärze,
Schraffur statt Flächen, zwei Lavierungen (Rötel = warm, Preußischblau = kalt), Serifenschrift IM Fell,
Buchstaben-Legende (A, B …), Nebenfiguren mit „Fig.“-Unterschrift.

Der jetzige Stand funktioniert, ist aber grafisch noch grob. **Dein Job ist die Grafik: Mach daraus etwas,
das man für einen echten Stich halten könnte.** Lies zuerst `CLAUDE.md` (Architektur, Zustandsvertrag,
Gestaltungsprinzipien) und `docs/bildquellen.md` (Vorlagen).

## Arbeitsweise
- Branch: `grafik/kupferstich` von `main` (bzw. vom Branch `claude/project-thread-v1hryi`, solange PR #1
  nicht gemergt ist). PR nach `main`, eine Person aus dem Team reviewt.
- **Jede Änderung sofort committen und pushen.** Kleine Commits, deutsche Commit-Nachrichten.
- Starten: `index.html` im Browser öffnen (kein Build). `index.html#alle` schaltet alle Tafeln frei,
  `index.html#landen` springt zu einer Tafel.
- Vorher/nachher vergleichen: `node tools/screenshots.js vorher/` vor dem Start, `node tools/screenshots.js
  nachher/` am Ende (braucht Playwright). Ein paar Bilder davon in den PR hängen.
- Tests vor jedem Push: `node tests/structure.test.js && node tests/physics.test.js && node tests/lessons.test.js`.

## Deine Dateien
- `src/render/engraving.js` – Werkzeuge: Papier, Schraffur, Punktierung, Beschriftung, Pfeile
- `src/render/scene.js` – Himmel, Wolken, Landschaft, Ballon, Luftteilchen, Kraftpfeile
- `src/render/figures.js` – Nebenfiguren (Fig. 2 Luft-Waage, Fig. 3 Thermometer)
- `src/render/theme.js`, `styles/theme.css`, `styles/plate.css`
- neue Dateien unter `src/render/` oder `assets/` (dann in `index.html` eintragen)

## Nicht anfassen
- `src/physics/*`, `src/state.js` (Zustandsvertrag), `src/lessons/*`, `src/ui/narrator.js`.
  Brauchst du einen Wert, der fehlt: im PR beschreiben, nicht selbst einbauen.
- Keine Bibliotheken, kein CDN, kein Build-Schritt, keine Bilddateien aus Archiven. Alles im Code zeichnen
  (Canvas oder inline-SVG). Läuft offline per Doppelklick.

## Was besser werden soll (nach Wichtigkeit)
1. **Der Ballon.** Echte Montgolfière-Anmutung: Kuppelform, Bahnen, Zierbänder mit Ornament (Sonnen,
   Monogramme, Tierkreis wie beim Versailles-Ballon 1783), Galerie und Korb. Schattierung mit Schraffur,
   die der Form folgt (gebogene Linien entlang der Bahnen, Kreuzschraffur im Kernschatten), statt gerader
   Linien in Rechtecken. Die Lavierung zeigt die Temperatur (kalt bläulich, heiß rötlich) – das muss bleiben.
2. **Himmel und Wolken.** Waagrechte Himmelsschraffur mit leichtem Schwung, Wolken als kräftig umrissene,
   geballte Formen mit Schraffur im Schatten, wie bei Tissandier.
3. **Landschaft.** Baumgruppen, Hecken, ein Dorf mit Kirchturm, Zuschauer am Startplatz (kleine Figuren,
   wie auf den Einblattdrucken von 1783), Ackerfurchen mit Fluchtpunkt.
4. **Nebenfiguren.** Luft-Waage und Thermometer wie aus einem Physiklehrbuch (Ganot): feine Linien,
   Beschriftung mit Buchstaben, sauberer Rahmen.
5. **Kraftpfeile A/B.** Wie in Lehrtafeln: dünner Schaft, Spitze als Kupferstich-Pfeil, kursive Buchstaben.
6. **Tafelrahmen und Typografie** (CSS): Einfassung, Tafelnummer, Titel, Bildunterschrift – wie eine Buchseite.

## Muss erhalten bleiben (Abnahme)
- Lesbarkeit: Die Luftteilchen innen (rötlich) und außen (blau) bleiben gut sichtbar, und ihre Dichte pro
  Fläche bleibt vergleichbar (innen bei gleicher Luftdichte gleich viele Teilchen pro Fläche wie außen).
  Das ist die Kernaussage des Spiels.
- Pfeil A (Auftrieb) und Pfeil B (Gewicht) starten am selben Punkt und sind proportional zur Kraft.
- Alles liest Farben aus CSS-Variablen; `render/` schreibt nie in `state`.
- 60 Bilder pro Sekunde auf einem normalen Laptop. Teure Dinge (Papier, Himmel) einmal pro Größe
  vorrechnen, nicht jeden Frame. Mit DevTools-Performance prüfen.
- Läuft in Chrome, Firefox und Safari, per `file://` und auf GitHub Pages; Handy-Breite 390 px bleibt nutzbar.
- Alle drei Testdateien grün, keine Konsolenfehler.
- `docs/bildquellen.md` ergänzt, falls du neue Vorlagen nutzt (nur gemeinfreie Werke).
- `CLAUDE.md` nachgezogen, wenn sich Dateien oder Zuständigkeiten ändern.

## Ergebnis
Ein PR mit Vorher/Nachher-Bildern von mindestens Tafel I, III und VII und einer kurzen Liste, was du
geändert hast und was du als Nächstes tun würdest.
