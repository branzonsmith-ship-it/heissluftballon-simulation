# HANDOFF · flight research

A cold session (any model, any account) can resume from this branch alone. Read this file, then `README.md` and `DIARY.md`.

- Branch: `fable/flight-research`, started from `codex/balloon-opening` at 9ae4acc. No pull request is open.
- Work folder: `docs/feel/opening/research/`. Nothing outside it was or may be modified (shared physics, prototypes, assets are read-only).
- Brief: computational game design, flight dynamics, reachability, puzzle generation, counterfactual replays, human-play models. Headless only. No UI, no art.
- Budget used: one hour, 2026-12-19 11:06 to about 12:00 UTC. The user set that limit; ask before spending more.

## State at handoff

| Deliverable | File | Status |
| --- | --- | --- |
| Deterministic research library | `lib/*.cjs`, `tuning.js` | done, 10 checks pass |
| CLI | `cli.cjs` | done: dynamics, recovery, skim, puzzles, select, report, box, counterfactual |
| Tests and quantitative results | `test/research.test.cjs`, `results/*.json`, `results/raw/*.json` | done; 2,320 generated tasks plus 12 box instances |
| 20+ candidate puzzles by insight | `PUZZLES.md` (generated) | done: 25 selected tasks, 12 box instances, skim table |
| First five stages | `STAGES.md` | done |
| Integration guide for Codex | `INTEGRATION.md` | done |
| Browser bundle of the library | `bundle.cjs` | done and tested; nothing in the game loads it yet |
| Research diary | `DIARY.md` | done |
| Model audit and proposals | `MODEL-AUDIT.md` | done; nothing applied to the model |

## Verified

- Fast engine equals the shared model bit for bit (terrain, wind layers, burner, vent, ballast; also once under the real `wind/` module).
- Envelopes contain all 240 test flights; no "impossible" verdict was escaped by random controls; every "possible" has a witness in the reference engine.
- Same seed gives the same flight and the same result files.
- The browser bundle runs in headless Chromium 158 from `file://` without errors (checked once by hand, not part of the test file). Table values and verdicts
  equal Node. Flights equal Node only up to rounding (1e-13 m after 200 s), because `Math.pow` differs in the last digit between the two engines.

## Not verified, be careful

- Player models are assumptions (see `tuning.js`, `players`). No human data.
- Success rates use 6 to 24 flights each.
- "Not found" tasks (glide 139, band 316, bag 348, hop 56, ring 51) are not proven impossible.
- Island counts over-count on thin solution sets.
- Closed-loop percentages depend on the hand-built pilot law in `lib/pilot.cjs`; the "expert" setting is sometimes worse than "regular" on window tasks (see `DIARY.md`, limits).
- Fuel limits are not part of the proofs.

## Rerun everything

```sh
node docs/feel/opening/research/test/research.test.cjs
node docs/feel/opening/research/cli.cjs all                      # dynamics, recovery, skim, box, counterfactual: about 1 minute
for t in hop ring glide band; do node docs/feel/opening/research/cli.cjs puzzles --type $t --n 360 --seed 1 & done; wait   # glide used --n 200, band --n 400
node docs/feel/opening/research/cli.cjs puzzles --type bag --n 1000 --seed 1
node docs/feel/opening/research/cli.cjs select && node docs/feel/opening/research/cli.cjs report
```

The puzzle batches take about 3 to 4 minutes each on one core. `select` reads `results/raw/<type>.json`, so a rerun with other counts replaces that type.
When starting batches in the background, use absolute paths; a relative path after `&` lost its directory once in this session.

## Next steps, most valuable first

1. Playtest stage 2 of `STAGES.md` (lowest sustained flight) and compare the measured mean height with the model table. One button, one number.
2. For Codex: load the browser bundle (`bundle.cjs`, see `INTEGRATION.md`) in the game, draw the committed-descent line and show the replay sentence. The bundle is built and tested; the game side is not started.
3. Replace random sampling for two-burn tasks with an optimiser on the pulse times; add a fuel-aware bound.
4. Map two-tool families (burn plus vent, burn plus bag) for genuinely different solutions to one task.
5. Rerun the candidates under the real wind module with gusts (`S.realWind`).
6. If the model owner accepts proposal P1 (heat-mixing lag), regenerate everything; all timings shift.
