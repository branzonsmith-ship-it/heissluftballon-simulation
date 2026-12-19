# The Albuquerque Box in real data

All winds below come from HRRR analyses (model output, not measurement) at the grid point nearest Balloon Fiesta Park, 13 UTC = 07:00 MDT, about sunrise. Sign: plus is toward the north (up the valley), minus is toward the south. Heights are above ground. Surface observations at KABQ are measured. Tables: `results/box.md`, `results/replay.md`.

## Mechanism

On clear, calm nights the ground cools by radiation. The air touching it becomes colder and denser than the air above, so a temperature inversion forms. Cold air then flows downhill: off the slopes and down the Rio Grande valley, which falls toward the south at Albuquerque. This drainage flow is shallow and blows from the north. Above the inversion the air is decoupled from the ground and follows the regional pressure pattern, which in autumn often gives a southerly wind. A balloon can ride south near the ground, climb, ride back north and descend: the box. After sunrise the ground warms, convection mixes the layers and the box breaks down during the morning (Whiteman 2000, chapters on drainage and valley winds; Stull 1988, stable boundary layer).

What the 80 mornings show:

| Pattern at 07:00 MDT | Mornings | Share |
|---|---|---|
| Box: southward below 150 m (1 m/s or more), northward above (1 m/s or more) | 25 | 31 % |
| Southward at every level | 20 | 25 % |
| Northward at every level | 14 | 18 % |
| Calm near the ground | 15 | 19 % |
| Reversed box | 6 | 8 % |

- By year: 6, 8, 5 and 6 box mornings out of 20.
- On box mornings the median low-level flow is 3.1 m/s southward. The wind turns at a median height of 360 m (range 200 to 880 m). The return flow peaks at a median of 4.0 m/s near 820 m.
- The inversion is the engine. Median surface inversion on box mornings: 4.6 K. On other mornings: 1.7 K.
- After sunrise (four days with hourly data): on 2021-10-04 the 2 m temperature rises from 283.0 K at 07:00 to 290.4 K at 10:00 MDT while the air at 300 m stays near 288.5 K. The inversion is gone by 10:00.

## Pair 1: the box that closes and the box that does not (recommended)

| | 2021-10-04 | 2023-10-06 |
|---|---|---|
| KABQ measured 12:52 UTC | wind from 350° at 2.1 m/s, 284.25 K | wind from 360° at 2.6 m/s, 285.35 K |
| Launch field, 10 m (analysis) | 2.6 m/s southward, 283.0 K | 2.6 m/s southward, 283.4 K |
| 20 to 150 m (analysis) | 4.8 m/s southward | 4.9 m/s southward |
| Strongest northward wind, 200 to 1200 m | 0.4 m/s at 610 m | 4.0 m/s at 810 m |
| Best possible return to the field in 40 min | misses by 1.1 km | lands 75 m from the field |

A player standing on the field sees the same morning twice. The decision differs: on 2023-10-06 the right move is to drift south for 15 minutes and then climb to 900 m. On 2021-10-04 no altitude brings the balloon back, and the best choice is to stay near 600 m where the air barely moves and accept a landing 1.1 km south.

Through the unmodified game flight model (`node tools/replay.js`):

| Recorded inputs | Flown on | Landing |
|---|---|---|
| best flight of 2023-10-06 | 2023-10-06 | 75 m south of the field |
| the same inputs | 2021-10-04 | 5.0 km south |
| best flight of 2021-10-04 | 2021-10-04 | 1.1 km south |
| the same inputs | 2023-10-06 | 3.1 km north |
| best flight of 2023-10-06, one burn 1 s late | 2023-10-06 | moves the landing by 5 m |
| the same, 5 s late | 2023-10-06 | moves the landing by 27 m |

Weather moves the landing by 4 to 5 km. One second of timing moves it by metres. With identical inputs the two flights become distinguishable after 190 s, first in altitude (16 m apart) because the air temperature above the field differs.

The difference is stable through the morning. Northward wind at 900 m from 05:00 to 10:00 MDT: 0.4, 0.4, −0.8, −1.8, −1.4, −0.9 m/s on 2021-10-04 and 3.0, 2.3, 3.3, 4.0, 2.4, 3.8 m/s on 2023-10-06.

## Pair 2: the same box, one floor higher

| | 2021-10-17 | 2023-10-14 |
|---|---|---|
| KABQ measured 12:52 UTC | from 030° at 2.1 m/s, 278.15 K | from 010° at 3.1 m/s, 281.45 K |
| Launch field, 10 m (analysis) | 1.8 m/s southward, 277.4 K | 1.7 m/s southward, 278.5 K |
| Wind turns at | 340 m | 440 m |
| Northward wind at 600 m | 3.0 m/s | 1.7 m/s |
| Best plan | low for 15 min, then 700 m | 150 m for 10 min, then 900 m |
| Own plan, own morning | 244 m from the field | 65 m from the field |
| Own inputs flown on the other morning | 2.7 km south | 4.2 km north |

Caveat: the measured temperatures differ by 3.3 K and the measured wind by 20° and 1 m/s. This pair is weaker than pair 1 on "identical ground".

## How the pairs were found

All 3160 pairs of mornings were tested. A pair qualified when the analysed 10 m wind at the field differed by at most 0.7 m/s, the analysed temperature by at most 2.5 K, the 20 to 150 m wind by at most 0.8 m/s and the measured KABQ wind vector by at most 1.6 m/s. Five pairs passed. They were ranked by how far each morning's best plan misses when flown on the other morning.

## What a pilot balloon can tell

A small balloon rising at 2.5 m/s reaches 1200 m in 8 minutes. The observer reads its horizontal position every 10 s with an assumed error of 8 m (a game parameter, not an instrument specification).

| Smoothing window | Height resolution | Wind error from reading | Drift error on a fixed 40 min flight, RMS over 80 mornings |
|---|---|---|---|
| 10 s | 25 m | 1.13 m/s | 1308 m |
| 30 s | 50 m | 0.57 m/s | 980 m |
| **60 s** | **150 m** | **0.15 m/s** | **187 m** |
| 120 s | 300 m | 0.06 m/s | 396 m |
| 240 s | 600 m | 0.02 m/s | 749 m |

- Carrying the ground wind upward instead gives a drift error of 9.1 km. One pilot balloon removes 98 % of that.
- There is a best window. Short windows are noisy, long windows smear the turning height.
- The two mornings of pair 2 separate after 100 s, when the pilot balloon is at 250 m and the tracks are 36 m apart (three times the reading error).
- Return task (land within 400 m of the field after 40 min, open-loop plan): possible with perfect knowledge on 47 of 80 mornings. With a plan made from one pilot balloon it succeeds on 26 mornings in the median case and on 2 mornings in the unlucky tenth. With the ground wind alone: 3. The main limit is the assumed 15 % uncertainty of the rise rate, which shifts every height. A pilot who corrects during the flight will do better. That closed-loop case is not modelled.
- The reading goes stale. Between two analyses one hour apart the wind changes by 1.1 m/s RMS below 500 m and 0.8 m/s above (four days, 20 intervals). Two columns 17 km apart differ by 1.5 to 1.7 m/s RMS. Both are much larger than the 0.15 m/s reading error, so the worth of a pilot balloon is limited by when and where it flew, not by how well it was read.

## Limits

- No radiosonde has checked these analyses yet (IGRA host blocked). The turning height could be off by one model layer, which is 100 to 250 m at these heights.
- At KABQ the analysed 10 m wind is on average 1.4 m/s weaker than the measurement and differs by 2.4 m/s RMS as a vector (79 mornings). Analysed temperature agrees within 0.8 K RMS. Surface wind in the analysis is the least trustworthy quantity used here.
- The plan search moves the balloon with the mean wind and ignores inertia. The replay through the game model confirms the result within 250 m.
- Simulated plans show that decisions diverge. They say nothing about whether a human player enjoys finding that out.

## Sources

Bibliographic details are from memory and were not re-checked in this session.
- Whiteman, C. D. (2000). *Mountain Meteorology: Fundamentals and Applications*. Oxford University Press.
- Stull, R. B. (1988). *An Introduction to Boundary Layer Meteorology*. Kluwer.
- Dowell, D. C., and coauthors (2022). The High-Resolution Rapid Refresh (HRRR), Part I. *Weather and Forecasting* 37, 1371–1395.
- Smith, A., Lott, N., Vose, R. (2011). The Integrated Surface Database. *Bull. Amer. Meteor. Soc.* 92, 704–708.
