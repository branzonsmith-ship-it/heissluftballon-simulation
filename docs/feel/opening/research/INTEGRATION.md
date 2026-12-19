# Integration guide for Codex

Everything here is headless, has no dependencies and changes nothing outside `docs/feel/opening/research/`.
It calls the shared model (`src/physics/`) unchanged. Node 22, CommonJS.

## What you can use today

```js
const S  = require('./docs/feel/opening/research/lib/sim.cjs');            // scenarios, engines, judge
const B  = require('./docs/feel/opening/research/lib/bounds.cjs');         // proofs: can the ground still be avoided?
const P  = require('./docs/feel/opening/research/lib/pilot.cjs');          // anticipation tables, pilot models
const Q  = require('./docs/feel/opening/research/lib/search.cjs');         // solution search, solution-set statistics
const Z  = require('./docs/feel/opening/research/lib/puzzles.cjs');        // generators and metrics
const CF = require('./docs/feel/opening/research/lib/counterfactual.cjs'); // smallest change that would have worked
```

| Need | Call | Returns |
| --- | --- | --- |
| Describe a level | `S.scenario({wind, terrain, start, fuel, ballast, horizon, goal, timeScale})` | plain object; defaults in `tuning.js` |
| Fly a plan | `S.fly(sc, {burns:[[t,len]], vents:[[t,len]], drops:[t]}, {engine:'real'})` | `{ok, reason, touch, minAgl, mask, end, rec}` |
| Fly a controller | `S.run(sc, obs => bits)` with bits `S.BURN=1`, `S.VENT=2`, `S.DROP=4` | same |
| Is a level solvable, and how fragile? | `Z.evaluate({sc, family, axes})` | `solvable, proof, area, islands, tolerance, p200, masher, human` |
| Can the player still avoid the ground? | `B.canAvoidGround(sc, state, bagsLeft, horizon)` | `'possible'` (with witness), `'impossible'` (proven) or `'unknown'` |
| When was the last chance? | `B.pointOfNoReturn(sc, run.rec)` | `{lastPossible, firstImpossible}` in model seconds |
| How much height is already lost? | `P.tables(sc, mass).loss(vy, dT)` and `.gain(vy, dT)` | metres |
| What should the player have done? | `CF.explain(sc, mask)` | `{sentence, why, edit, plan, compare}` |

Goal fields (`sc.goal`, all optional): `noTouch`, `land {x0,x1,soft}`, `ceiling`, `corridors [{x0,x1,lo,hi}]`, `reach [{x,dir}]`, `survive`.

Wind: pass any object with `wind(x,h,t) → {u,w}` as `sc.wind`, or a `{layers, blend}` profile. `await S.realWind('albuquerque')` loads `wind/` unchanged.

## Conventions you must match to reuse results

- SI units. Height `h` is above the launch datum; `agl` is above the terrain under the basket.
- Fixed step `dt = 1/60` model seconds. Control bits of step `i` act from `t_i` to `t_i + dt`. Wind is read at the start of the step.
- 07 currently varies the step with the frame time and reads the wind one tick later. The trajectories differ by millimetres,
  but a recording replays exactly only with a fixed step. For counterfactual replays of real play, record one byte per physics step
  (the bits above) and step with an accumulator at 1/60. That byte array is the whole recording.
- Model time = real time × `timeScale`. All player limits in `tuning.js` are in real seconds.

## Three hooks worth building

1. **The line you can no longer avoid.** `loss(vy, dT)` is the height the balloon will still lose even if the player holds the burner now.
   Drawn as a faint line below the basket it is the whole anticipation lesson in one mark, with no number. Cost: one table lookup per frame
   (tables build in about 0.25 s per mass; build once per load and after each bag).
2. **The replay sentence.** After a failure call `CF.explain`. It returns one sentence ("Derselbe Flug, nur: Heizstoß 1 dauert 0.5 s länger.")
   and the corrected plan. Fly both in the game engine side by side. About 1 to 5 s of search for a 300 s flight; run it during the result screen.
3. **Level check in CI.** `Z.evaluate` on every level file: fail the build when `solvable` is false, when `idle` is true, or when the tolerance
   at the level's time scale is under 0.2 real seconds.

## Browser use

The libraries use `require` only to load each other and the shared physics. They touch no Node API apart from that (the CLI and `S.realWind` do).
To ship the anticipation tables or the proof in the game, concatenate `tuning.js`, `lib/sim.cjs`, `lib/pilot.cjs`, `lib/bounds.cjs` behind a small
`require` shim, the way `start.cjs` already inlines scripts. This is not done here; it is about twenty lines.

## Design numbers to carry over

- First visible response to a burn: 8 model seconds. Hover duty: 8 %. Vent is 1.9 times the burner. One 15 kg bag = 1.7 s of burner.
- At time scale 8.5 a 200 ms slip is 1.7 model seconds, enough to turn a 30 m climb into 15 m or 55 m. At 3 it is 0.6 s. See `STAGES.md`.
- Level files should state their time scale. Difficulty figures in `PUZZLES.md` are only valid for the scale they name.
