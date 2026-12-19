# Fable · Can a player tell two Albuquerque mornings apart?

Work in [heissluftballon-simulation](https://github.com/branzonsmith-ship-it/heissluftballon-simulation) on a fresh branch from `codex/balloon-opening`. Read `CLAUDE.md`, `docs/feel/opening/air/README.md`, the code alongside it, `src/physics/balloon.js`, `wind/index.js` and the D prototype's `game/plan.js`. Work in `docs/feel/opening/air/weather/`. Leave the visual direction, existing flight, physics and wind interfaces intact. Keep adjustable game parameters together in `tuning.js`. Commit and push each meaningful step.

## The question

A player launches a small probe, watches it bend, then decides when to heat a much larger balloon. Can one observation genuinely change the best decision? Find two actual mornings with similar surface winds where a different choice matters. If the evidence does not support a reversal, report that result. Never invent a wind reversal to rescue a level.

There is already a second question to test. How much helium should the instrument carry to measure at 33 km above sea level within two hours? With our idealised gas and 7 m burst diameter, a large fill climbs quickly and bursts early. A small fill may time out. Wind shear can change the landing site even if the successful fill range barely changes.

## Reproduce the baseline

Run these commands from the repository root with Node 22 or later.

```sh
node docs/feel/opening/air/column.test.cjs
node docs/feel/opening/air/sweep.cjs --json
node docs/feel/opening/rise.cjs Abheben-10.html
```

The sweep covers 91 initial diameters × 3 instrument masses × 3 burst diameters × 3 drag coefficients. Each case is a sensitivity test. They have no assigned likelihood. In the baseline, 1.42 through 1.56 m work on the 1 cm grid. Across all 27 cases, 1.48 m alone works. In the tightest case the highest pre-cutoff observation is only about 34 m beyond the target. Test convergence before claiming a reversal. Never treat a game parameter as a measured material property.

## First deliverable

1. Obtain a reproducible subset of the [NOAA IGRA archive](https://www.ncei.noaa.gov/products/weather-balloon/integrated-global-radiosonde-archive). Verify station history, elevation, launch date and UTC. Retain the source URL, raw record identifiers, quality flags, elapsed time and native units. Reserve whole days for validation. Ship small offline fixtures with provenance.
2. Expose a pure atmospheric sampler returning geometric height above mean sea level, temperature in K, pressure in Pa, density, east and north wind, and a per-field indication of measured, estimated or missing values. Use the original measurement levels as anchors. Account for moisture and distinguish geopotential metres from height above the field. Interpolate components across north. Test 359° to 1°, missing levels, pressure inversions and station elevation. Check hydrostatic consistency. End observation support explicitly at the last usable level. A drifting sonde samples a moving path over time. One profile cannot resolve a three-dimensional wind field.
3. Replay each morning through the same aircraft model. The simulator may read the weather profile. The planner may read only measurements available up to the decision time. Test this boundary by changing the unseen layers and confirming that the visible forecast stays identical. Quantify how much the first probe changes estimated drift over a fixed horizon. Compare against just carrying the ground wind upward. Keep a day-by-day error table including failures.
4. Deliver one pair of deterministic replay files and a small CLI that reproduces both from scratch. Change a single choice. For example, shift the same burner pulse by one second, keep its duration and all other controls fixed, and compare the marker impact. Separate sensitivity to the control from sensitivity to weather. Provide a timestamp at which the two flights first become distinguishable. The player should be able to see the reason in the probe's path.

## Further experiments, in order

- Reconstruct an uncertain wind profile from sparse probe positions and their timing. Compare a second measurement taken immediately with one released later. Score on held-out drift, including how often the prediction intervals cover the observation.
- Give the gas and membrane separate heat budgets. Compare a sunlit and a shaded flight, including solar absorption, infrared losses, expansion work and convection. Fit only parameters that independent measurements can constrain. Report how much the uncertainty moves burst height and whether it changes a player's choice.
- After landing, search the actual control history for the smallest timing change that saves the marker drop. Replay it through the same integrator with the same weather. Return no solution where appropriate. This is a retrospective experiment. Keep it out of the live controls.

Return the branch name, test commands, source records, one surprising outcome, and the strongest reason that outcome might disappear on another day.
