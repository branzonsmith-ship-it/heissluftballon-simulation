# Research diary · flight dynamics and puzzles

2026-12-19, one working hour (11:06 to about 12:00 UTC). Model: the shared `src/physics/`, untouched. Balloon and wind numbers from Flug 07.
Every figure below is reproducible with the commands in `README.md`; the raw files are in `results/`.

## What was built, in the order it happened

1. `lib/sim.cjs`: a reference engine that calls the shared `step` and a fast replica of the same arithmetic. They agree bit for bit
   (18,000-step flights with burner, vent, ballast, terrain and wind layers). The replica flies 300 model seconds in under a millisecond.
2. `lib/bounds.cjs`: outer envelopes by interval arithmetic that hold for every control sequence, and from them a three-valued verdict.
3. `lib/pilot.cjs`: two anticipation tables (committed descent, committed climb) and a pilot model with human limits.
4. `lib/search.cjs`, `lib/puzzles.cjs`: exhaustive search in small control families, solution-set statistics, five generators, the box.
5. `lib/counterfactual.cjs`: smallest change to a recorded flight that makes it succeed, replayed in the reference engine.
6. `cli.cjs`, `test/research.test.cjs`: seven experiments, ten checks.
7. `bundle.cjs`: the same library as one classic script for the browser, checked against the Node library.

## Discoveries

**1. The balloon has no resting state and no preferred height.** Left alone it always comes down (first metre after 16 s, ground from 200 m after 121 s).
Started one metre higher it stays one metre higher. The pilot is the only thing that makes it stay anywhere. See `MODEL-AUDIT.md`.

**2. The delay is inertia.** 5.2 t of air move with a 545 kg payload. A 3 s burn lifts the basket 7 cm while the flame is on and 30 m in the minute after.
The response is steeply nonlinear: 2 s gives 11 m, 4 s gives 57 m, 8 s gives 189 m. Nobody can learn this as "one tap is so many metres".

**3. Time scale decides more than skill does.** Lowest sustained flight over flat ground, mean height over 300 model seconds (`results/skim.json`):

| Player model | ×1 | ×3 | ×8.5 |
| --- | --- | --- | --- |
| ideal (no human limits) | 4 m | 4 m | 4 m |
| expert | 10 m | 15 m | 47 m |
| regular | 19 m | 38 m | 89 m |
| novice | 52 m | 80 m | 232 m |

The same holds for holding a narrow band (regular model 100 % at ×3, 16 % at ×8.5) and for flying the box (25 to 100 % at ×3, no success at ×8.5 in 8 of 12 instances).
Height windows are the exception: 94 % against 75 %.
07 runs at 8.5 and ships an altitude assist; these numbers say why it needs one. A 200 ms slip is 1.7 model seconds at 8.5, the difference between a 15 m and a 55 m climb.

**4. Whether the ground can still be avoided is decidable.** The best rescue (burner on, all bags out) and the proof of impossibility meet within 0.15 m.
In 2,000 random flight states the verdict was "possible, here is how" 1,804 times, "impossible, proven" 196 times and "unknown" never.
From a hover at 60 m with no input the basket lands after 69.8 s; the last moment to save it with the burner is 57.8 s, twelve seconds earlier, at about 22 m.

**5. The latest possible rescue is the worst way to fly low.** See failed approach 1. Late and hard leaves the envelope hot; the balloon then climbs 100 m or more.
Early and small is the only way to stay near the ground. This asymmetry is the lesson the low-flying game teaches without a word.

**6. A tenth of a second, three minutes later.** Counterfactual for a novice-model flight that touched the ground at 218 s: "the same flight, only burn 1 lasts 0.1 s longer".
The inputs differ from 25.5 s on, the paths separate visibly 35 s after that, and at the moment of failure the changed flight is 4.9 m higher.
A player cannot connect that cause to that effect unaided. The replay sentence is not decoration, it is the missing feedback.

**7. Exactly-one-burn puzzles are needles unless selected.** Of 360 generated ridge hops 284 are solvable, but the median one tolerates 0.08 real seconds at ×3.
The best tolerate 0.43 s and survive ±200 ms slips every time. Solvability says almost nothing about playability; the generator plus the tolerance measure does.
Height windows are worse: 290 of 360 are solvable with one burn, 19 are fit for people.

**8. Feedback changes everything.** A fixed two-burn plan through a narrow band survives ±200 ms in 33 % of cases at ×3. The same task flown with corrections: 100 %.
Open-loop robustness is the right measure only when the rules forbid correction.

**9. In this model a sandbag is a burn.** 15 kg equal 1.7 s of flame, delivered at once and permanently. Its effect is not noticeably faster,
because the model has no heat-mixing lag. The single-bag puzzle is therefore forgiving in timing (median window 3.75 model seconds); its tension is that it cannot be undone.

**10. Two ways over the same ridge.** One-burn solutions form one connected family with a trade-off (start 1 s later, burn about 0.25 s longer).
In hop-81 a second, separate solution exists: wait, sink past the ridge and use the burn as a flare (top height 55 m instead of 116 m, landing at 1.6 instead of 2.9 m/s).

**11. Smaller notes.** The vent is 1.9 times as strong as the burner. A balloon that lands hot lifts off again. The integrator is benign: step sizes from 1/15 to 1/600 s move the apex by 8 mm.

**12. The same flight differs between JavaScript engines, in the last digit.** Found while checking the browser bundle. `Math.pow` in the pressure formula
returns a different final bit in Node 22 and in Chromium 158 for 59 of the 12,000 heights of one test flight. After 200 model seconds the two flights are
1e-13 m apart in position; table values and verdicts were equal. Inside one engine the two simulators still agree bit for bit (checked in Chromium too).
Irrelevant for play and for every number here, but a ghost or replay stored as inputs only is exact only in the engine that recorded it.

## Failed approaches

1. **Riding the rescue boundary.** First pilot: burn only when the rescue table says it is the last moment. It never touched the ground and flew at a mean of 168 m. Replaced by a tracker that keeps acceleration small.
2. **Linear sliding surface.** From the ground it asked for 0.4 m/s², overheated by 24 K and overshot to 319 m; the box had 0 of 56 working plans. Fixed by limiting demanded acceleration to 0.06 m/s² and stopping the burn once the committed climb reaches the target. The box then had 4 to 12 working plans of 56 in all twelve instances.
3. **Counting solution islands as diversity.** A thin diagonal solution line on a coarse grid breaks into one-cell "islands" (ring-221 shows seven, it is one line). The count is kept but must be read with the cell sizes.
4. **Soft landing as a universal success rule.** With the 2.5 m/s limit of 07 single-burn hops were almost unsolvable and single-bag flights not at all (0 of 6), because a balloon that has climbed 30 m comes down at about 3 m/s. Hop and bag now use 4 m/s ("firm"); the fuel-limited glide keeps 2.5.
5. **Random sampling for four-parameter plans.** 500 random two-burn plans found a solution in 60 of 200 glide tasks and 84 of 400 band tasks. The rest are "not found", not "impossible" (only one glide task was proven impossible). A real optimiser belongs here.

## Why these methods

Measured, not assumed. The envelope proof left no state undecided for ground avoidance, so a value-iteration grid over (height, speed, temperature) was not needed.
One flight costs 0.2 to 1 ms, so a 1,150-cell grid over one burn takes half a second and is exhaustive at its resolution. In total 2,320 generated tasks and 12 box instances were evaluated, about 1.6 million simulated flights in about 17 processor minutes.
Dynamic programming, shooting methods and sampling planners (RRT) were considered and not built in this hour; where they would pay is listed under open questions.

## Limits

- **Player models are assumptions.** Reaction delay, attention interval, shortest press and misjudgement come from generic reaction-time ranges (`tuning.js`), not from playtests. They rank tasks and expose scale effects. They do not predict a person's success rate and say nothing about enjoyment.
- **The pilot model is one hand-built controller, and its numbers move with it.** Changing its law (failed approach 2) moved window success at ×8.5 from 21 % to 75 % and left the "expert" worse than the "regular" on windows (83 % against 94 %): the expert setting climbs more gently and can arrive late (`ring-95`: expert 0 of 6, regular 6 of 6). That is an artefact of the controller, not a statement about experts. The time-scale effect for low flight and band-holding survived the change of law; the box only works with the new law.
- Success rates rest on 6 to 24 simulated flights each; read them to about ±15 points.
- Wind is the steady layered stand-in of 07. The real module was checked once through `S.realWind('albuquerque')`: both engines still agree bit for bit and the pilot model flies the box under it (landing 40 m from launch after 495 s). No generator experiment used it; gusts and time-varying wind are untested.
- The proofs hold for the discrete simulator at 1/60 s, ignore floating-point rounding (about 1e-12 m) and assume unlimited fuel, so fuel-limited impossibility is proven only loosely. Over terrain they use the lowest and highest ground.
- One spatial dimension, one balloon, no vertical wind (the model ignores it).
- The `quality` measure used for selection encodes a judgement (tolerable for humans at ×3, not winnable by accident). Change it and the shortlist changes.

## Open questions

1. Does a real player's lowest sustainable height follow the table in discovery 3? This is the cheapest and most informative playtest: one button, one number.
2. Does the "line you can no longer avoid" (see `INTEGRATION.md`) let novices fly like the regular model? The model's `belief` parameter says it should.
3. Which time scale feels right? The numbers favour 3 for anything precise. Perhaps the scale should fall near the ground and rise in cruise.
4. Two-tool diversity: with vent or ballast added, are there genuinely different solutions to one task? Only the one-burn families were mapped.
5. A proper optimiser (CMA-ES or multiple shooting on the pulse times) for the "not found" tasks, and a fuel-aware bound.
6. Heat-mixing lag (proposal P1): would it make the burner and the bag feel as different as the brief assumes?
7. How do the candidates behave under the real wind module with gusts?
