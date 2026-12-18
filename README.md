# Wie fliegt ein Heißluftballon?

## Prototypen zum Vergleichen

Vier spielbare Varianten derselben Idee: Ein Ballon, der einfach aussieht, wird über große Diagramme gesteuert. Erst Spielspaß, Grafik kommt später.

| Variante | Worum es geht | Vorschau | Code |
|---|---|---|---|
| **Hauptspiel** | Sieben Lehrtafeln, danach drei Parcours (Wiese, Dorf, Stadt) mit Zeit, Medaillen, Knapp-vorbei-Bonus, Slapstick-Absturz und Klang | [öffnen](https://claude.ai/artifact/3hitkv9LNe7kVNLmbNnHkC) (`#alle` am Ende springt zu allen Tafeln) | Branch `claude/project-thread-v1hryi`, [PR 1](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/pull/1) |
| **A · Hangar & Bruchlandung** | Vor dem Start im Hangar Ballon und Ladung einstellen, dann fliegen, mit Absturz-Physik | [öffnen](https://claude.ai/artifact/CVR67vbB7fHUntzWkH7ANU) | `prototypes/a-loadout`, Branch `claude/project-thread-7p467p` |
| **B · Diagramm-Cockpit** | Gesteuert wird nur über die großen wissenschaftlichen Diagramme | [öffnen](https://claude.ai/artifact/461QCNze5kzDQGtsTTdt6r) | `prototypes/b-diagram-cockpit`, Branch `claude/project-thread-m6cedy` |
| **C · Windschicht-Lieferrennen** | Lieferungen gegen die Zeit, seitwärts nur über die Wahl der Windschicht | [öffnen](https://claude.ai/artifact/Xa4fNnNFLFf415PFVH4yC2) | `prototypes/c-wind-race`, Branch `claude/project-thread-4ah9po` |

Die Vorschau-Links öffnen nur, wenn die Besitzerin oder der Besitzer sie geteilt hat. Sonst den Branch auschecken und `index.html` im jeweiligen Ordner doppelklicken.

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
