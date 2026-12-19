# HANDOFF · resume from this branch alone

Branch `fable/atmosphere-research`, based on `codex/balloon-opening`. Work folder `docs/feel/opening/air/weather/`. Nothing outside this folder was touched. Last update 2026-12-19, about 11:52 UTC, end of a one hour session.

## State

Finished and pushed:
- Data: 79 measured radiosonde soundings (NOAA IGRA), 665 measured KABQ surface observations, 252 HRRR analysis columns. Provenance in `data/PROVENANCE.md`.
- Library: `lib/` and `tuning.js`. 15 tests pass.
- Results: box climatology of 80 mornings, two morning pairs, pilot balloon study, replays through the unmodified game flight model, radiosonde check, validation against KABQ, physics audit.
- Documents: README (integration guide, architecture), BOX, AUDIT, PHENOMENA, DIARY.

## Verified

- `node --test docs/feel/opening/air/weather/test/weather.test.js` → 15 pass.
- `node docs/feel/opening/air/weather/tools/replay.js --check` → four replay files identical.
- Every number in BOX.md and AUDIT.md was read from `results/*.json`, `results/replay.md` or the tool output.
- The IGRA parser was written against the official format description and tested on real records.
- Both mornings of pair 1 (2021-10-04, 2023-10-06) are confirmed by radiosonde.

## Not verified, say so when quoting

- Literature references are from memory. Check titles, years and pages before publishing.
- The explanation of the hydrostatic residual in HRRR levels is a hypothesis.
- The gust model has no measurement behind it.
- The sonde flies at the airport, 17 km from the launch field, two hours before launch. The air above the field itself is analysis only.
- The box climatology (31 %) and the pilot balloon study use the analysis. Against the sonde the analysis is unbiased but about 2 m/s off on a single morning.

## Next steps, in order

1. Restrict the pair search in `tools/box_analysis.js` to mornings where sonde and analysis agree on the pattern (`results/igra.json`, 48 of 79). Report whether pair 1 stays the best pair.
2. Fly the replays on the measured soundings directly: `columnFromIgra(...)` gives a record that `createWindField` accepts. Compare with the analysis replays in `results/replay.md`.
3. Closed-loop pilot: let the planner re-plan from its own drift every few minutes and compare with the open-loop numbers in BOX.md.
4. Two-node heat model (fabric and gas) with sun, as in AUDIT.md proposal 3. Keep it in this folder.
5. Thermals after sunrise as stream-function cells in `lib/windfield.js`, so they stay divergence free.
6. More mornings or other months: `python3 tools/fetch_hrrr.py --out data/hrrr --levels 14 --pres 2023-10-21T13 …` (needs `pip install pygrib numpy`), extend the date filter in `tools/extract_igra.py`, then rerun `box_analysis.js`, `replay.js`, `igra_compare.js`, `validate.js`, `audit.js`.

## Things that bite

- `lib/load.js` and `lib/aircraft.js` are Node only. The rest runs in a browser.
- `lib/aircraft.js` replaces `HB.physics.atmosphere` inside its own process. Do not load it in the game.
- Local time is MDT (UTC−6) for every date in the data set. 13 UTC is 07:00.
- Sign convention: `axisDeg: 0`, plus x is north.
- `results/` is generated. Rerun the tools after changing `tuning.js`.
- IGRA: the nominal hour of the morning sounding is 11 or 12. Heights are missing on most levels of GTS-format soundings, and `columnFromIgra` needs `stationElevation`.
- Network: `www.ncei.noaa.gov` was allowed by the user on 2026-12-19 for the Default environment. The NOAA buckets on AWS need no permission.
