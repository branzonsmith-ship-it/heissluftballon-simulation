# Wiederholbare Flüge: gleiche Eingaben, anderes Wetter

Erzeugt von `node tools/replay.js`. Flugmodell: `src/physics/balloon.js` unverändert, Schrittweite 1/60 s. Wetter: HRRR-Analyse 13 UTC (Modell).
x: + = nach Norden. Landung = erstes Aufsetzen. "Unterscheidbar" = Bahnen weichen um mehr als 30 m waagrecht oder 15 m senkrecht ab.

## 2021-10-04 und 2023-10-06

| Lauf | Eingaben | Wetter | Landung x m | Zeit s | Gipfel m | Brennzeit s |
|---|---|---|---|---|---|---|
| Plan 2021-10-04 | Autopilot, Plan {"h1":250,"t1":300,"h2":600} | 2021-10-04 | -1140 | 2419 | 611 | 269 |
| gleiche Eingaben | Aufzeichnung 2021-10-04 | 2023-10-06 | 3146 | 2568 | 1253 | 269 |
| ein Heizstoß 1 s später | Aufzeichnung 2021-10-04, Stoß 28 | 2021-10-04 | -1138 | 2420 | 609 | 269 |
| ein Heizstoß 5 s später | Aufzeichnung 2021-10-04, Stoß 28 | 2021-10-04 | -1290 | 2465 | 709 | 269 |
| alle Heizstöße 1 s später | Aufzeichnung 2021-10-04 | 2021-10-04 | -1221 | 2412 | 607 | 268 |

Gleiche Eingaben auf dem anderen Morgen werden nach 190 s unterscheidbar (Δx 0.8 m, Δh 15.6 m). Wetter verschiebt die Landung um 4286 m, ein um 1 s verschobener Heizstoß um 3 m, um 5 s um -150 m.

| Lauf | Eingaben | Wetter | Landung x m | Zeit s | Gipfel m | Brennzeit s |
|---|---|---|---|---|---|---|
| Plan 2023-10-06 | Autopilot, Plan {"h1":250,"t1":900,"h2":900} | 2023-10-06 | -75 | 2416 | 916 | 266 |
| gleiche Eingaben | Aufzeichnung 2023-10-06 | 2021-10-04 | -5004 | 2392 | 797 | 260 |
| ein Heizstoß 1 s später | Aufzeichnung 2023-10-06, Stoß 82 | 2023-10-06 | -81 | 2417 | 913 | 266 |
| ein Heizstoß 5 s später | Aufzeichnung 2023-10-06, Stoß 82 | 2023-10-06 | -102 | 2419 | 912 | 266 |
| alle Heizstöße 1 s später | Aufzeichnung 2023-10-06 | 2023-10-06 | -106 | 2415 | 911 | 266 |

Gleiche Eingaben auf dem anderen Morgen werden nach 190 s unterscheidbar (Δx 0.7 m, Δh -16.3 m). Wetter verschiebt die Landung um -4929 m, ein um 1 s verschobener Heizstoß um -5 m, um 5 s um -27 m.

## 2021-10-17 und 2023-10-14

| Lauf | Eingaben | Wetter | Landung x m | Zeit s | Gipfel m | Brennzeit s |
|---|---|---|---|---|---|---|
| Plan 2021-10-17 | Autopilot, Plan {"h1":50,"t1":900,"h2":700} | 2021-10-17 | 244 | 2424 | 715 | 262 |
| gleiche Eingaben | Aufzeichnung 2021-10-17 | 2023-10-14 | -2690 | 2428 | 723 | 262 |
| ein Heizstoß 1 s später | Aufzeichnung 2021-10-17, Stoß 76 | 2021-10-17 | 234 | 2424 | 714 | 262 |
| ein Heizstoß 5 s später | Aufzeichnung 2021-10-17, Stoß 76 | 2021-10-17 | 185 | 2423 | 709 | 262 |
| alle Heizstöße 1 s später | Aufzeichnung 2021-10-17 | 2021-10-17 | 118 | 2421 | 712 | 262 |

Gleiche Eingaben auf dem anderen Morgen werden nach 120 s unterscheidbar (Δx 31.7 m, Δh 9.4 m). Wetter verschiebt die Landung um -2935 m, ein um 1 s verschobener Heizstoß um -10 m, um 5 s um -59 m.

| Lauf | Eingaben | Wetter | Landung x m | Zeit s | Gipfel m | Brennzeit s |
|---|---|---|---|---|---|---|
| Plan 2023-10-14 | Autopilot, Plan {"h1":150,"t1":600,"h2":900} | 2023-10-14 | 65 | 2418 | 915 | 262 |
| gleiche Eingaben | Aufzeichnung 2023-10-14 | 2021-10-17 | 4175 | 2494 | 1201 | 262 |
| ein Heizstoß 1 s später | Aufzeichnung 2023-10-14, Stoß 50 | 2023-10-14 | 57 | 2418 | 914 | 262 |
| ein Heizstoß 5 s später | Aufzeichnung 2023-10-14, Stoß 50 | 2023-10-14 | 22 | 2417 | 908 | 261 |
| alle Heizstöße 1 s später | Aufzeichnung 2023-10-14 | 2023-10-14 | -26 | 2416 | 911 | 261 |

Gleiche Eingaben auf dem anderen Morgen werden nach 120 s unterscheidbar (Δx -17.9 m, Δh -17.8 m). Wetter verschiebt die Landung um 4110 m, ein um 1 s verschobener Heizstoß um -8 m, um 5 s um -43 m.

