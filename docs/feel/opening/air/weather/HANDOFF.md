# HANDOFF · resume from this branch alone

Branch `fable/atmosphere-research`, based on `codex/balloon-opening`. Work folder `docs/feel/opening/air/weather/`. Nothing outside this folder was touched. Last update 2026-12-19, about 11:40 UTC, end of a one hour session.

## State

Finished and pushed:
- Data: 100 HRRR analysis columns, 665 measured KABQ observations, provenance in `data/PROVENANCE.md`.
- Library: `lib/` and `tuning.js`. 13 tests pass.
- Results: box climatology of 80 mornings, two morning pairs, pilot balloon study, replays through the unmodified game flight model, validation against KABQ, physics audit.
- Documents: README (integration guide, architecture), BOX, AUDIT, PHENOMENA, DIARY.

## Verified

- `node --test docs/feel/opening/air/weather/test/weather.test.js` → 13 pass.
- `node docs/feel/opening/air/weather/tools/replay.js --check` → four replay files identical.
- Every number in BOX.md and AUDIT.md was read from `results/*.json` or `results/replay.md`.

## Not verified, say so when quoting

- No radiosonde comparison. All upper-air values are model analyses.
- Literature references are from memory. Check titles, years and pages before publishing.
- The explanation of the hydrostatic residual is a hypothesis.
- The gust model has no measurement behind it.

## Next steps, in order

1. **IGRA.** Ask the user to allow `www.ncei.noaa.gov` (a request was sent at the end of this session). Then fetch `https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/access/data-por/USM00072365-data.txt.zip`, read `doc/igra2-data-format.txt` there before writing the parser, and emit column records with `kind: 'radiosonde'`. `createColumn` already tags those as `measured`. Compare the 12 UTC soundings of 2021-10-04, 2023-10-06, 2021-10-17 and 2023-10-14 with `data/hrrr/hrrr_<date>_12z.json` at site `kabq`. Report turning height and return flow side by side. If the soundings contradict pair 1, say so in BOX.md.
2. Extend the climatology to 12 UTC and to whole Octobers: `python3 tools/fetch_hrrr.py --out data/hrrr --levels 14 --pres 2023-10-21T13 …` (needs `pip install pygrib numpy`), then rerun `box_analysis.js`, `replay.js`, `validate.js`, `audit.js`.
3. Closed-loop pilot: let the planner re-plan from its own drift every few minutes and compare with the open-loop numbers in BOX.md.
4. Two-node heat model (fabric and gas) with sun, as in AUDIT.md proposal 3. Keep it in this folder.
5. Thermals after sunrise as stream-function cells in `lib/windfield.js`, so they stay divergence free.

## Things that bite

- `lib/load.js` and `lib/aircraft.js` are Node only. The rest runs in a browser.
- `lib/aircraft.js` replaces `HB.physics.atmosphere` inside its own process. Do not load it in the game.
- Local time is MDT (UTC−6) for every date in the data set. 13 UTC is 07:00.
- Sign convention: `axisDeg: 0`, plus x is north.
- `results/` is generated. Rerun the tools after changing `tuning.js`.
