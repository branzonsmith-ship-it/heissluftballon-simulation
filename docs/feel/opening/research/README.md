# Flight research · headless

A research environment for the mathematics of balloon flight and for the quality of flight puzzles.
No interface, no art, no dependencies. It calls the shared model in `src/physics/` unchanged and writes only inside this folder.

Start with [DIARY.md](DIARY.md) for what was found, [STAGES.md](STAGES.md) for the recommendation,
[HANDOFF.md](HANDOFF.md) to continue the work.

## Run

From the project root, Node 22 or newer:

```sh
node docs/feel/opening/research/test/research.test.cjs          # 10 checks, about 3 s
node docs/feel/opening/research/cli.cjs dynamics                # response curves, time constants, numerics
node docs/feel/opening/research/cli.cjs recovery                # point of no return, proofs
node docs/feel/opening/research/cli.cjs skim                    # lowest sustained flight by player model and time scale
node docs/feel/opening/research/cli.cjs box                     # return to launch through opposing layers
node docs/feel/opening/research/cli.cjs counterfactual          # smallest change that would have worked
node docs/feel/opening/research/cli.cjs puzzles --type hop --n 360 --seed 1   # also ring, glide, bag, band
node docs/feel/opening/research/cli.cjs select && node docs/feel/opening/research/cli.cjs report
node docs/feel/opening/research/bundle.cjs flight-research.js      # the library as one classic script for the browser
```

Same arguments, same files: every random draw comes from a seed. Results are JSON in `results/`; `report` rewrites `PUZZLES.md`.

## Files

| File | Content |
| --- | --- |
| `tuning.js` | Every parameter, with units and the time convention |
| `lib/sim.cjs` | Scenario, reference engine (shared model), fast replica (bit-identical), goal judge, recording as one byte per step |
| `lib/bounds.cjs` | Envelopes that hold for every control sequence; `canAvoidGround`, `pointOfNoReturn`, `boxUnreachable` |
| `lib/pilot.cjs` | Anticipation tables (committed descent and climb), pilot model with human limits, noisy plan execution, random presser |
| `lib/search.cjs` | Exhaustive grids and samples over small control families, islands, robust radius |
| `lib/puzzles.cjs` | Generators (ridge hop, window, glide, single bag, band, box), metrics, selection measure |
| `lib/counterfactual.cjs` | Minimal edit search and side-by-side replay in the reference engine |
| `cli.cjs` | Experiments and the report writer |
| `bundle.cjs` | Packs `tuning.js` and the libraries (without the generators) into one classic script that sets `globalThis.FlightResearch` |
| `test/research.test.cjs` | Engine equality, determinism, envelope soundness on 240 flights, proofs, search, counterfactual, browser bundle |
| `MODEL-AUDIT.md` | What the model does, numerical behaviour, proposed improvements (none applied) |
| `PUZZLES.md` | Candidate puzzles by insight, generated from results |
| `STAGES.md` | Recommendation for the first five stages |
| `INTEGRATION.md` | How Codex can use this, conventions, three hooks |
| `DIARY.md` | Discoveries, failed approaches, limits, open questions |

## Three kinds of answer

The brief asks to separate proven impossibility from failure to find a solution. Every solver here returns one of three things:

- **Witness.** A control sequence that does it, flown in the simulator. This is a proof that it can be done.
- **Proof of impossibility.** The upper envelope (burner always on, least cooling, lightest possible balloon, most favourable air over the whole
  reachable height band) still fails. No control sequence can do better than the envelope, so none succeeds.
- **Not found.** The search space was exhausted at its resolution and no proof applies. This says nothing certain.

For "can the ground still be avoided" the first two meet within 0.15 m, so the third practically never occurs. For target tasks the
envelope is loose (it assumes every wind at once), so most unsolved generated tasks are "not found".

## Headline results

- The model has no equilibrium and no preferred height; the pilot is the only stabiliser.
- A burn shows after 8 s and pays out over a minute. 2 s of flame is 11 m, 4 s is 57 m.
- From an innocent hover at 60 m the last chance to avoid the ground comes 12 s before the ground.
- Time scale matters more than skill: the regular player model holds 19 m at ×1, 38 m at ×3, 89 m at ×8.5.
- 2,320 generated tasks: of 360 one-burn ridge hops 284 are solvable and 112 are fit for people; of 360 height windows 290 and 19. Solvable is not playable.
- A flight lost at 218 s is saved by a burn 0.1 s longer at 25 s. Only a replay can show that.

The player models are assumptions, not measurements. Nothing here establishes that a human enjoys a level.
