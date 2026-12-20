# Heißluftballon · What to keep

**20 December · [Playable journey](../../prototypes/d-albuquerque/README.md) · `codex/albuquerque-finale`**

Build with `node prototypes/d-albuquerque/tools/bundle.js Albuquerque.html` from the repository root. Start in side view on the salt flats. **F** opens all nine stages, practice and free flight. **K** shows the measured curve or the flight plan. The older handoff below records the starting point. [New screenshots and verification](LOG.md#vom-salzsee-bis-in-die-wolken).

**Direction handoff · 19 December 2026 · Prototype D · `codex/slow-liftoff`**

The player should be able to predict something about a balloon that surprised them on the previous flight. The pleasure is in making the correction a little earlier each time, watching the basket skim the ground, and knowing why it worked.

**Start with the whole balloon in side view, resting on the ground.** The interior view and title card are out. Keep the slow departure. Make its first few centimetres legible.

## Where the levels went

| Source | What exists | What to take forward |
| --- | --- | --- |
| [Original site](../../index.html) | Seven lessons and three courses. [Progress](../../src/lessons/registry.js) is saved. | One idea at a time. A completed exercise has a next step. |
| [Albuquerque 07](../../prototypes/d-albuquerque/README.md) | The last connected flight game. **F** opens **Flüge**. **1–3** are lift, wind reversal and ballast. **4–6** are Albuquerque, the California coast and Cappadocia. | Recover the sequence, probe, route planning, distinct weather and replay. The exercises are optional and easy to miss. |
| [Studies 08–10](opening/README.md) | Arrival, loading, first mountain, takeoff, separate helium sonde experiment. | Keep useful experiments. Retire the driving sequence and the mandatory setup. |
| [11](11/flug-nach.jpg) | Low flight under a five-metre ceiling. The target changes from 50 to 200 metres. | The tension of flying close to the surface. Drop the moving finish line. |
| [12](12/vergleich.jpg) | One flight with a short burner pulse, vent, pause, a draggable forecast and a recorded flight. | Keep direct input, the comparison and the ability to look back through a decision. |

The [12 exporter](opening/pass/build.cjs) imports the shared physics, wind, level data and balloon art. It never loads 07’s flight selection, exercises or journey. **The six flights are still in this checkout.** The 60-second, three-metre, three-pulse challenge was an idea in chat. The file neither tells you about it nor scores it. It is an optional later challenge if all three conditions are visible and checked.

## What the first minute should communicate

**Proposed first field, still to be playtested.** A pale strip of salt lies between two short windsocks, downwind of the basket. Both ends are in shot from the first frame. One line is enough if the image needs it.

> Lande zwischen den beiden Windsäcken.

This gives away the destination. The player gets to discover when to act. It is worth trying silently first. A newcomer should be able to point to the landing field within ten seconds.

- **See lift.** Hold the ground still. Put a taut launch line or a short marked stake immediately beside the basket. A bright slit opens between wicker and contact shadow. The basket passes a fixed mark. A nearby bank slides across the frame on the climb. Keep the distant mountain nearly still. Check the image with sound, text, instruments and graph hidden.
- **Feel delay.** Fire, fabric light and sound respond on contact. Air temperature changes, then the basket moves. The flame can be out and the static lift insufficient while the basket is still climbing. A vent tap can arrive long before the highest point.
- **Recognise an outcome.** Use the actual first touchdown after liftoff. Inside the strip, the next flight becomes available. Outside it, leave the basket where it landed. Show which side of the strip it missed. Offer a deliberate retry in the same weather. No automatic reset and no surprise second target.
- **Test a hunch.** After a miss, let the player shift the time of their last action over their own flight. Keep the original trace visible and recompute the alternative with identical conditions. This extends [12’s replay](12/rueckblick.jpg), which currently lets you inspect the past but only plan a future burner pulse. No optimal path or button prompts.

### Why these distances are worth trying

In 12, after five seconds the basket has risen 18 cm. That is **2.43 CSS pixels at 1280 × 800 and 1.61 at 390 × 844**. Distant scenery alone cannot show it. Test the reference beside the basket before changing the physics or adding scenery.

Using the current model, a candidate strip **14–22 m downwind** produces three distinct outcomes with the same initial pulse. These are developer measurements, never instructions shown to the player.

| One change | Touchdown downwind | Result |
| --- | ---: | --- |
| Vent at 4 s | 9.07 m | Short |
| Vent at 10 s | 16.96 m | Inside |
| No second input | 33.96 m | Long |

At every half-second sample from 8 to 14.5 s, a single vent tap lands inside. At 10 s the basket is still climbing and only 1.71 m from launch. It keeps rising for about eight more seconds after that tap. The meaningful discovery is how far ahead of the field the decision happens. [Reproduce the calculation](12/field-study.cjs) with Node 24. This proves a solution exists. A human first attempt remains untested.

## One journey, separate decisions

This is a proposed order for the next integrated game. The six playable entries in 07 are the starting material. Let each landing close one question. Keep the controls and atmosphere continuous within a flight. A change of place can be a clean cut after the player chooses to continue.

| Flight | What the player wants | What the world reveals |
| --- | --- | --- |
| 1 · The landing strip | Set down on the pale ground between the socks. | Temperature changes first. The basket keeps going. |
| 2 · Skimming | Clear a low bank, then stay close to the ground without touching it. | Act before the danger. A narrow, optional mark can show how far the basket would still sink with heat applied now. |
| 3 · One bag | Save a descent with one irreversible decision. | Weight changes immediately. Velocity stays continuous. Replay the same approach with the bag still aboard. |
| 4 · Albuquerque | Drop the marker on the X and return to the launch field. | Release a pilot balloon. Its track bends. Low and high winds can carry you in opposite directions. There is no steering wheel. |
| 5 · California | Make a drop in a sea breeze, then land farther inland. | The marker drifts too. A successful drop can happen before the basket reaches the X. |
| 6 · Cappadocia | Reach the landing field across the valley. | Overshoot in the upper flow, then let colder valley air carry you back. |
| Later · A different morning | Decide whether to attempt the return at all. | The same surface wind can hide a completely different sky. A safe alternate field can be the right answer. |

The longer journey can borrow the economy of *Around the World in Eighty Days*. Each place earns its place through a different physical decision. Reserve “The Big Ship” for the eventual long-distance finale. No final flight or album recording is bundled.

## Ideas that belong together

- **Graphs as instruments.** Drag the cause, such as the timing of heat or venting. Physics draws the consequence. In 12 the controlled forecast knows the simulated future. In weather puzzles use [07’s measured layers](../../prototypes/d-albuquerque/game/plan.js) and stop the prediction at the edge of knowledge. Compare the plan with the real drift on landing.
- **The atmosphere as the puzzle.** A ground windsock and a ribbon on a moving basket measure different things. A probe fills only the heights it has sampled. Let a player repeat one morning, then fly the same plan under a different wind. A new landscape should change the problem.
- **The science behind pause.** Compare equal volumes of warm and outside air, the mass difference and the suspended load. Optional preparation can swap one physical load and repeat the same burn. A hangar is unnecessary. The helium probe at 33 km is a separate experiment about expansion and burst limits.
- **Art.** Keep the first sunlit mountainside and its own shadow on one plate. Large fields of colour, hard light, a small human scale without visible people. Ground contact, shadows, flame and fabric share one lighting direction. Give foreground, bank and distant ridges distinct depth. No floating buildings, key, mandatory car, ornamental HUD or unapproved generated art. Schnack selects new Midjourney assets before integration.
- **Restraint.** Quiet sans-serif instruments. Eye hides them all. Let the landscape do most of the explaining. Humour can come from the physical outcome, a little settling of the basket or the envelope after an inelegant arrival. Keep sound sparse. Save the wide view for seeing the flight you just made.

## For the next session

Read [CLAUDE.md](../../CLAUDE.md), then [07’s controls](../../prototypes/d-albuquerque/README.md) and [12’s controls](opening/README.md). Work from the connected game for progression. Reuse 12’s hand controls and graph selectively. **There is a real conflict.** In 07 the arrows can select assisted heights, P reads wind and M drops a marker. In 12 the arrows fire fixed pulses, P pauses and M mutes. Set one control scheme across flights before joining them. Never silently change what a familiar input does.

| Developer evidence | What it is good for |
| --- | --- |
| [Fable flight experiments](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/blob/ac96980f20b6e38efe4ea86207f69fe5abb8c945/docs/feel/opening/research/STAGES.md) | Recovery distance, feasible timing windows, one-change replays. The pilots are simulations. Their long holds and time scales require recalibration for taps. |
| [Fable weather pair](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/blob/57d4c56b90195fb7cb2a1b08b80673c35edd6cf5/docs/feel/opening/air/weather/BOX.md) | On two modelled mornings, the same inputs landed 75 m and about 5 km from home. Field winds are analysis data. Airport observations are separate. |
| [Fable QA](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/blob/fa355d11853b83dd70186805a866e01e88c3e148/docs/qa/DEFECTS.md) | The older opening looped. The site, opening and game were separate exports. Recheck the actual delivered file all the way from launch to the second playable flight. |
| [Flight log](LOG.md) · [art](opening/art/SESSION.md) · [music](opening/sound/SESSION.md) | Earlier captures, source selection and soundtrack planning. These stay outside the player interface. Older staging ideas are historical. |

All three Fable branches are research, separate from the player. Keep shared physics intact. Preserve `createWindField(profile).wind(x,h,t)` and `createScene(canvas,sceneJSON)`. Put adjustments in `tuning.js`. Keep work on its own branch, leave other prototypes alone, commit and push meaningful steps, record before and after in `docs/feel/` and update the log. Test locally before publication.

**Next review.** One local entry point. The whole balloon is already visible. A new player can show where to land, see lift with the HUD hidden, try an earlier correction and reach the second flight on purpose. The rest of the route stays accessible. Verify this on desktop and phone, then observe an unbriefed person. Automated flights cannot answer whether someone understood the game.
