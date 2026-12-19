# Recommendation · the first five stages

Based on `results/` (see `PUZZLES.md` for every candidate and `DIARY.md` for the reasoning). Model numbers are from simulated player models;
they rank and warn, they do not prove that people will enjoy a stage.

## Three decisions before any stage

1. **Run precise stages at time scale 3, not 8.5.** At 8.5 the regular player model rarely holds a band (16 % against 100 % at 3) and flies the box
   not at all in 8 of 12 instances (25 to 100 % at 3). If 8.5 stays for pacing, the altitude assist of 07 must stay with it.
2. **One instrument: the line you can no longer avoid.** The height the balloon will still lose even with the burner held now
   (`P.tables(...).loss`). It turns the hidden delay into one visible mark and needs no number.
3. **Every failure ends with one sentence and two paths.** "Derselbe Flug, nur: Heizstoß 1 dauert 0,5 s länger." (`CF.explain`). Cause and effect
   are 30 s or more apart in this model; without the replay the player cannot find the cause.

## The five stages

| # | Stage | Controls | The one thing it teaches | Candidate | What the models say |
| --- | --- | --- | --- | --- | --- |
| 1 | **One burn over the ridge.** Sinking gently towards a 27 m ridge, a wide meadow behind it. Hold the burner once. | Burner, one press | Act before you need it. Nothing happens for eight seconds, then everything does. | `hop-15` (alternatives `hop-65`, `hop-72`) | Witness: start at 4 s, hold 8.5 s. Every timing may be off by 0.42 real s. Regular 88 %, novice 54 %. A second burn rescues every spoiled first one, so allow two presses for a lesser medal. |
| 2 | **As low as you dare.** Flat ground, 100 real seconds, never touch. Score is mean height. | Burner | Small and early beats late and hard. The ground is not the danger, the delay is. | Skim, flat (`results/skim.json`) | Mean height held: novice model 80 m, regular 38 m, expert 15 m, no human limits 4 m. Use these as bronze, silver, gold and as the ghost. Regular model: 4 burns per real minute, expert 9. |
| 3 | **Stop before you are there.** From 48 m, climb into a window between 85 and 153 m that the wind reaches in about 75 s. | Burner | The climb continues after the flame. Overshoot is the price of a long burn. | `ring-95` (alternative `ring-119`) | Witness: start at 2 s, hold 11.5 s. As exactly one burn every timing may be off by 0.25 real s; regular 67 %, novice 50 %. With corrections allowed the regular model passes it every time at ×3. |
| 4 | **One bag.** The burner is out, the basket sinks from 64 m. One 60 kg sandbag, a low ridge, a field behind it. | One drop | Weight is a control too, and the only one that cannot be taken back. | `bag-25` (alternatives `bag-31`, `bag-82`) | Window of 0.58 real s at ×3: easy to hit, hard to commit to. Doing nothing fails. Long wait, single irreversible act. |
| 5 | **The box.** Out with the low wind, up, back with the high wind, land where you started. | Burner, vent | Height is direction. Descend before the field comes back, not when it does. | `box-500` (wide field), later `box-509` (narrow) | 12 of 56 flight plans work. Expert 100 %, regular 100 % at ×3, regular 38 % at ×8.5. About 44 s of burner in 494 model seconds (165 real s at ×3). Narrow field (`box-509`): regular 38 % at ×3. |

Order of tools: burner (1 to 3), ballast (4), vent and wind layers (5). Each stage adds one fact and at most one control.
Stage 2 is the one the player already enjoyed in play, and it is the cheapest to build: no goal, no obstacle, one number.

## After the five

- **Down on nine seconds of fuel** (`glide-6`, `glide-58`): two burns a long wait apart, wind changing on the way down. Regular 71 to 96 % at ×3 for the fixed plan. Good stage 6.
- **Through the band** (`band-262`, `band-210`): with corrections the regular model passes every time at ×3 and about half the time at ×8.5. A fixed two-burn plan survives ±200 ms in 38 to 96 % of cases at ×3. A skill check, not a puzzle.
- **Low over hills**: the same as stage 2 with terrain; mean heights rise to 52 to 87 m for the human models at ×3.

## What not to build

- Exactly-one-burn tasks taken unselected. The median generated one tolerates 0.08 real seconds at ×3. Only about 110 of 284 solvable ridge hops are fit for people.
- Narrow bands or the box at ×8.5 without an assist.
- A soft-landing rule (2.5 m/s) on single-burn or single-bag stages. A balloon that climbed 30 m comes down at about 3 m/s. Use 4 m/s there and keep 2.5 for fuel-managed landings.
- Timing as the difficulty of the bag stage. Its window is wide by nature; its tension is the commitment.

## Ideas found on the way (not evaluated)

- **Limbo.** Stage 2 with a ceiling that lowers until the player touches. Difficulty scales itself; the result is one height.
- **Call the landing.** One burn, then hands off: mark where it will come down. The delay becomes a guessing game; `S.fly` is the referee.
- **Fewest presses.** Fly stage 2 or 5 with a press budget. Economy as score, in the spirit of the game's own constraint.
- **Do what the replay said.** Show the counterfactual sentence, then let the player fly exactly that change.
- **Stay down.** Land and remain landed: a hot balloon lifts off again, so the vent has to be pulled on touchdown. Needs proposal P3 in `MODEL-AUDIT.md`.

## What only people can answer

1. Whether real players' lowest sustainable height matches the model table (stage 2 is the measurement).
2. Whether the line makes the delay learnable or merely avoidable.
3. Whether 100 real seconds of stage 2 is tense or tedious, and at which time scale.
4. Whether the eight silent seconds of stage 1 read as suspense or as a broken button.
