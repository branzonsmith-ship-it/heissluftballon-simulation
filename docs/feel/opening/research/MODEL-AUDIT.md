# Model audit · what the shared flight model actually does

Scope: `src/physics/` as called by Flug 07 (`prototypes/d-albuquerque/game/sim.js`). Nothing in the model was changed.
All numbers come from `node docs/feel/opening/research/cli.cjs dynamics` and `recovery` (files in `results/`), for the 07 balloon:
2,800 m³, 545 kg payload including three sandbags, 8 °C at the ground. Times are model seconds.

The atmosphere itself (lapse rate, humidity, heat-transfer physics) belongs to the atmosphere session. This file covers what a pilot feels.

## 1. The balloon in five numbers

| Quantity | Value | Meaning for play |
| --- | --- | --- |
| Hover temperature | 59.3 °C at 200 m | Nearly the same at every altitude (59.6 °C at 0 m, 58.3 °C at 1,000 m) |
| Burner | +1.03 K/s | One second of flame is worth 8.7 kg of lift |
| Natural cooling | −0.084 K/s at hover | Hovering needs the burner 8.2 % of the time |
| Vent | −1.92 K/s | Almost twice as strong as the burner |
| Moving mass | 5,170 kg | 9.5 times the payload: 2.6 t of air inside plus 1.7 t of air dragged along |

Control acts on jerk, not on speed: burner +0.017 m/s³, vent −0.032 m/s³, doing nothing −0.0014 m/s³.
The burner is 12 times stronger than the cooling it fights. Going up is a decision, going down is a wait.

## 2. Findings that matter for design

**There is no equilibrium.** A balloon left alone always comes down. From a hover at 200 m it loses the first metre after 16 s,
10 m after 36 s, 50 m after 65 s and reaches the ground after 121 s at 3.2 m/s. Every "hover" is a sawtooth the pilot draws.

**Altitude is neutral.** Nothing pulls the balloon back to a height. A balloon started 1 m higher is still 1.00 m higher after a minute.
The hover temperature even falls slightly with altitude (1.6 mK per metre), so the model is very weakly unstable, not stable.
The pilot is the only stabiliser. This is why holding a height is a skill and why wind layers can be "chosen" at all.

**The delay is inertia, not heat.** The model heats all 2.6 t of envelope air uniformly and instantly, so buoyancy rises while the flame burns.
What the player experiences as delay is the 5.2 t of moving mass. A 3 s burn from hover lifts the basket 7 cm by the time the flame stops
and 30 m over the following 63 s. The first metre takes 8 s.

| Burn (s) | Rise when flame stops (m) | First metre after (s) | Top speed (m/s) | Total gain (m) | Apex after (s) |
| --- | --- | --- | --- | --- | --- |
| 1 | 0.00 | 15.1 | 0.09 | 1.5 | 24 |
| 2 | 0.02 | 9.4 | 0.35 | 10.7 | 46 |
| 3 | 0.07 | 8.1 | 0.71 | 30.3 | 66 |
| 4 | 0.17 | 7.6 | 1.08 | 57.2 | 82 |
| 6 | 0.56 | 7.3 | 1.73 | 120.6 | 109 |
| 8 | 1.33 | 7.3 | 2.26 | 189.4 | 132 |
| 12 | 4.41 | 7.3 | 3.08 | 338.6 | 176 |

**The response is steeply nonlinear.** Doubling a burn from 2 s to 4 s multiplies the climb by 5.3. Below about 1.5 s a burn only pays the cooling bill.
A player cannot learn "one tap = so many metres"; they have to learn the curve.

**Ballast is not faster than fire in this model.** A 15 kg bag equals 1.72 K, that is a 1.7 s burn delivered at once and never cooling away.
After that both wait on the same inertia (0.12 m/s after 5 s). The brief's premise "ballast has an immediate effect, heating a delayed one"
holds in reality but only weakly here, because the model has no heat-mixing lag. See proposal P1.

**Small errors grow, but smoothly.** 0.1 K too warm (0.1 s of burner) is 2.5 m after one minute and 7.7 m after two.
0.1 m/s of extra climb is 5.3 m after one minute. Growth is polynomial (a chain of integrators), not chaotic. The flight is predictable but unforgiving.

**Committed descent.** Even with the burner held down from now on, a sinking balloon keeps sinking (`results/dynamics.json`, `anticipation`):

| Sink rate | Envelope at hover temperature | 5 K too cold | 10 K too cold |
| --- | --- | --- | --- |
| 1 m/s | 7 m in 11 s | 14 m in 17 s | 29 m in 24 s |
| 2 m/s | 17 m in 15 s | 27 m in 20 s | 43 m in 26 s |
| 3 m/s | 28 m in 17 s | 39 m in 21 s | 55 m in 27 s |
| 5 m/s | 47 m in 19 s | 59 m in 23 s | 75 m in 28 s |

Dropping all three bags at the same moment buys 3 to 17 m of that. Example: hover at 60 m and do nothing. The basket lands after 69.8 s.
With the burner alone the last moment to act is 57.8 s, that is 12 s before the ground. With the bags as well it is 61.8 s.

**Committed climb.** After the flame stops the balloon keeps rising: at 1 m/s and 5 K above hover temperature it gains another 120 m.
Overshoot is the larger danger of the two for anyone who waits and then holds the burner down.

## 3. Numerical behaviour

- The semi-implicit Euler step is benign at 1/60 s. Between dt = 1/15 s and 1/600 s the apex of a test flight moves by 8 mm (288.427 to 288.435 m)
  and the touchdown speed by 0.001 m/s. No instability, no visible frame-rate dependence of the physics.
- 07 varies the step with the frame time (`h = simDt / n`). Given the line above this is harmless for the trajectory.
- What is not harmless is input quantisation. At time scale 8.5 one 60 Hz frame is 0.142 model seconds, so the shortest possible burn adds 0.15 K
  and a 200 ms human timing error is 1.7 model seconds. See `DIARY.md`, finding 3. This is a property of the time scale, not of the integrator.
- `wind(x,h,t).w` (vertical wind) is returned by the wind module but never used by `balloon.step`. Drag is computed against still air vertically.
- On touchdown `vx` is set to 0 in the next step and `vy` to 0 at once. There is no bounce and no drag along the ground, so wind speed at landing does not matter yet.
- A balloon that lands hot lifts off again by itself, because touchdown does not remove lift. Measured: sinking at 3 m/s from 30 m, 5 K too cold, burner held for 20 s. It touches down after 12 s at 1.8 m/s with the envelope 6 K above hover temperature, is airborne again within two seconds and passes 290 m two minutes later. 07 answers this with its settle rule (a landing counts only after seven seconds on the ground with the burner off).
- The model is not bit-reproducible across JavaScript engines. Only + − × ÷ and the square root are exactly specified. `Math.pow` (pressure, `atmosphere.js`)
  differs by one unit in the last place between Node 22 (V8 12.4) and Chromium 158 for 59 of 12,000 heights of a test flight; the same 200 s flight then
  ends 1e-13 m apart. `Math.cbrt` (envelope radius, `balloon.js`) differs for some arguments too, though not for the 2,800 m³ envelope. Harmless for play.
  It matters only if a recording of inputs is to replay exactly in another browser; then store states along with the inputs.
- `MAX_INNER_TEMP` is a hard clamp. Burning at the limit wastes fuel without any signal in the state.
- `equilibriumTemp` becomes `Infinity` when the load cannot be carried. Code that subtracts it needs a guard.
- The research engine reads the wind at the start of a step (time `t_i`); 07 reads it at `t_i + dt`. Irrelevant for steady profiles, one tick of difference for time-varying ones.

## 4. Proposed improvements (not applied)

| Id | Proposal | Why | Cost and risk |
| --- | --- | --- | --- |
| P1 | Add a heat-mixing lag: the flame heats a small "crown" store that feeds the bulk with a time constant of 3 to 6 s | Makes "fire is delayed, ballast is immediate" true and teachable. Real burners behave this way | One extra state variable. Shifts every tuned timing in 07 |
| P2 | Use `w` from the wind field: drag against `vy − w` | Thermals, ridge lift and sink become playable without new rules | Two lines. Needs the atmosphere session's wind to supply `w` |
| P3 | Let venting on the ground kill lift (or treat a touchdown with the vent open as final) | Removes the hot-landing bounce honestly; teaches what the rip line is for | Small. Changes the landing rule in 07 |
| P4 | Report `overheated` as wasted burner seconds | The clamp becomes visible to instruments and to this research | Trivial |
| P5 | Fuel as mass: propane burned makes the balloon lighter (about 0.065 kg per burner second at 3 MW) | Long flights get the real "lighter and lighter" effect. Negligible below ten minutes | Needs a fuel state; owned by the atmosphere session's audit |
| P6 | Ground drag instead of instant stop | Wind at landing starts to matter (drag landings) | Medium; new failure mode |

Order of value for the game as it stands: P1, P3, P2.
