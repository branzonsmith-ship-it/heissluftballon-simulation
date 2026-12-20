# Wie fliegt ein Heißluftballon?

**[Albuquerque · Vom Salzsee bis in die Wolken](prototypes/d-albuquerque/README.md)** ist das eigenständige Ballonspiel mit neun Etappen. Mit `node prototypes/d-albuquerque/tools/bundle.js Albuquerque.html` bauen und die Datei im Browser öffnen. Die folgende Anleitung gehört zum Lehrspiel in `index.html`.

Ein Lehrspiel in acht Tafeln, gestaltet wie ein handkolorierter Kupferstich. Jede Tafel stellt eine
Idee und ein neues Werkzeug vor – erst wenn man sie gemeistert hat, öffnet sich die nächste:
Flamme → Gleichgewicht → Ventil → Last → Wetter → Höhe → freie Fahrt → **Parcours**: übers Dorf, unter der Brücke durch, ins Zielfeld – gesteuert nur über Wärme und Windschichten, mit wissenschaftlichen Diagrammen als Cockpit.
Ein Satz am unteren Rand erklärt in Alltagssprache, was gerade geschieht und warum.

**Online:** https://branzonsmith-ship-it.github.io/heissluftballon-simulation/
**Offline:** `index.html` doppelklicken. Kein Build, keine Installation, keine Internetverbindung nötig.

Bedienung: gedrückt halten (Maus, Finger oder Leertaste) = Flamme · V = Ventil · R = Tafel neu · P = Pause.
`index.html#alle` schaltet alle Tafeln frei.

- Architektur & Konventionen: [CLAUDE.md](CLAUDE.md)
- Mitmachen: [CONTRIBUTING.md](CONTRIBUTING.md)
- Physikalisches Modell: [docs/physik.md](docs/physik.md)
- Parcours-Format und Import echter Orte: [docs/parcours.md](docs/parcours.md)
- Bildvorlagen und Lizenzen: [docs/bildquellen.md](docs/bildquellen.md)
- Aufträge für weitere KI-Sitzungen: [docs/handoffs/](docs/handoffs/README.md)
- Screenshots aller Tafeln: `node tools/screenshots.js` (braucht Playwright)
