# Heißluftballon-Simulation

## Prototypen zum Vergleichen

Vier spielbare Varianten derselben Idee: Ein Ballon, der einfach aussieht, wird über große Diagramme gesteuert. Erst Spielspaß, Grafik kommt später.

| Variante | Worum es geht | Vorschau | Code |
|---|---|---|---|
| **Hauptspiel** | Sieben Lehrtafeln, danach drei Parcours (Wiese, Dorf, Stadt) mit Zeit, Medaillen, Knapp-vorbei-Bonus, Slapstick-Absturz und Klang | [öffnen](https://claude.ai/artifact/3hitkv9LNe7kVNLmbNnHkC) (`#alle` am Ende springt zu allen Tafeln) | Branch `claude/project-thread-v1hryi`, [PR 1](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/pull/1) |
| **A · Hangar & Bruchlandung** | Vor dem Start im Hangar Ballon und Ladung einstellen, dann fliegen, mit Absturz-Physik | [öffnen](https://claude.ai/artifact/CVR67vbB7fHUntzWkH7ANU) | `prototypes/a-loadout`, Branch `claude/project-thread-7p467p` |
| **B · Diagramm-Cockpit** | Gesteuert wird nur über die großen wissenschaftlichen Diagramme | [öffnen](https://claude.ai/artifact/461QCNze5kzDQGtsTTdt6r) | `prototypes/b-diagram-cockpit`, Branch `claude/project-thread-m6cedy` |
| **C · Windschicht-Lieferrennen** | Lieferungen gegen die Zeit, seitwärts nur über die Wahl der Windschicht | [öffnen](https://claude.ai/artifact/Xa4fNnNFLFf415PFVH4yC2) | `prototypes/c-wind-race`, Branch `claude/project-thread-4ah9po` |

Die Vorschau-Links öffnen nur, wenn die Besitzerin oder der Besitzer sie geteilt hat. Sonst den Branch auschecken und `index.html` im jeweiligen Ordner doppelklicken.

Interaktive Simulation eines Heißluftballons für ein Rhetorikseminar.

## Struktur

- `index.html` – Einstiegsseite (läuft direkt im Browser, kein Build nötig)
- `src/` – Simulationslogik und Darstellung

## Lokal starten

```sh
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```
