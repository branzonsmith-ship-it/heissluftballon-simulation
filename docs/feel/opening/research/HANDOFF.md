# HANDOFF · flight research

A cold session can resume from this branch alone. Read this file first, then `DIARY.md`.

- Branch: `fable/flight-research` (started from `codex/balloon-opening` at 9ae4acc).
- Work folder: `docs/feel/opening/research/`. Nothing outside it may be modified (shared physics, prototypes and assets are read-only).
- Brief: computational game design, flight dynamics, reachability, puzzle generation, counterfactual replays, human-play models. Headless only.
- Budget: one hour of work, started 2026-12-19 11:06 UTC. Commit and push after every step.

## State

| Step | Status |
| --- | --- |
| `tuning.js` all parameters, time and unit conventions | done |
| `lib/sim.cjs` real engine (calls shared `HB.physics.balloon.step` unchanged) and fast replica | done, bit-identical over an 18,000-step mixed flight |
| everything else | see the table at the end of this file, updated with every commit |

## Rerun

```sh
node docs/feel/opening/research/test/research.test.cjs      # once it exists
node docs/feel/opening/research/cli.cjs help                # once it exists
```

## Next steps (in order)

1. `lib/bounds.cjs` sound outer envelopes (proof of impossibility) and three-valued verdicts.
2. `lib/pilot.cjs` anticipation tables, ideal and noisy pilots.
3. `lib/search.cjs` pulse-family search, solution-set statistics.
4. `lib/puzzles.cjs` generators A–F and metrics; `lib/counterfactual.cjs`.
5. `cli.cjs`, `test/research.test.cjs`, results, `PUZZLES.md`, `STAGES.md`, `INTEGRATION.md`, `MODEL-AUDIT.md`, `DIARY.md`.
