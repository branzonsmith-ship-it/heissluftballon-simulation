# Mitmachen

Jede:r arbeitet mit dem **eigenen GitHub-Konto** und, wer mag, dem **eigenen Claude-Konto**.
Niemand muss Zugangsdaten teilen.

## Einmalig einrichten

1. Die Repo-Inhaberin/der Inhaber lädt dich ein: *Settings → Collaborators → Add people*. Einladung per Mail annehmen.
2. Repo klonen (oder in GitHub Desktop / VS Code öffnen):
   `git clone https://github.com/branzonsmith-ship-it/heissluftballon-simulation.git`
3. Optional mit Claude: In deinem eigenen Claude-Konto GitHub verbinden und dieses Repo auswählen
   (Claude Code im Web, Desktop oder Terminal). Claude liest automatisch `CLAUDE.md`.

## Arbeitsablauf

1. **Aktuell werden:** `git checkout main && git pull`
2. **Eigener Branch pro Aufgabe:** `git checkout -b <name>/<thema>`, z. B. `lena/luft-lupe-design`.
   Nie direkt auf `main` arbeiten.
3. **Ausprobieren:** `index.html` im Browser öffnen, nach Änderungen neu laden.
   `index.html#alle` schaltet alle Tafeln frei.
4. **Committen & pushen:** kleine Commits, Nachricht sagt *was* und *warum*.
   `git push -u origin <name>/<thema>`
5. **Pull Request** nach `main` öffnen. Vorlage ausfüllen, bei sichtbaren Änderungen Screenshot.
6. Die andere Person schaut kurz drüber; Tests laufen automatisch. Dann **Squash & Merge**.
   Nach dem Merge ist die Änderung in ein, zwei Minuten online (GitHub Pages).

## Damit wir uns nicht in die Quere kommen

- Absprechen, wer woran sitzt: **Issue anlegen und sich selbst zuweisen.**
- Die Bereiche sind getrennte Dateien (Physik, Szene, Nebenfiguren, Tafelrahmen, Erzähler, je eine Tafel,
  Design-Tokens). Zwei Personen an derselben Datei gleichzeitig? Kurz absprechen.
- `index.html` und `src/state.js` nur ergänzen, nicht umsortieren.
- Lange Branches vermeiden: lieber oft kleine PRs. Bei Konflikten `git pull origin main` in deinen
  Branch und die markierten Stellen auflösen (beide Ergänzungen behalten).

## Prüfen vor dem PR

```sh
node tests/structure.test.js   # alle Skripte in index.html eingebunden?
node tests/physics.test.js     # Physik plausibel?
node tests/lessons.test.js     # Tafeln lösbar, Erzähler spricht?
```
