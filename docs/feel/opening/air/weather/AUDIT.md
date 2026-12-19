# Audit of the existing physics

Subject: `src/physics/constants.js`, `atmosphere.js`, `balloon.js` and `docs/physik.md`. Nothing there was changed. Numbers come from `node tools/audit.js` (`results/audit.json`), for the standard balloon (2800 m³, 590 kg with three people) and the median of 80 analysed October mornings at the launch field: 846 hPa, 284.9 K, 5 g/kg humidity.

## What is right

- **Open envelope.** Inner density uses outside pressure and inner temperature. Buoyancy, inertia and heating all use the current inner air mass. The heating rate P/(m·cp) is exact for an ideal gas in a rigid, open envelope at constant pressure.
- **Added mass** of half the displaced air is the potential-flow value for a sphere.
- **Vent as extra cooling.** 0.035 /s equals an exchange of about 98 m³/s of hot for cold air, by my own estimate a plausible flow for a partly opened parachute valve.
- **Climb rates.** 50 kg of excess lift gives 2.8 m/s with the model's drag coefficient of 0.5 and 3.6 m/s with 0.3. Both match the climb rates I know for real balloons (not re-checked).

## What changes a player's decisions, ranked

| # | Assumption | Effect at Albuquerque | Matters for |
|---|---|---|---|
| 1 | Pressure at the launch field is fixed at 1013 hPa | Real air is 16.5 % thinner (1.035 instead of 1.239 kg/m³). Hover temperature rises from 343 K to 358 K. The load the envelope can carry at 120 °C falls from 955 kg to 798 kg, and to 623 kg on a 303 K afternoon, which leaves 33 kg of margin. | whether the balloon can fly at all, passengers, heat reserve |
| 2 | Temperature always falls by 6.5 K per km | Real mornings: the median gradient between 50 and 300 m is a **rise** of 4.8 K per km, the strongest a rise of 24 K per km. Each kelvin of warmer outside air costs 10 kg of lift. | every climb through the inversion |
| 3 | Consequence of 2 for stability | Lift lost per 100 m of climb: 0.5 kg in the model's own atmosphere (neutral), 12 kg on the median real morning, 32 kg in the strongest inversion. In a dry-adiabatic layer the model gains 2.9 kg per 100 m, a runaway. | holding a height, flying low, how forgiving a level feels |
| 4 | Inner air keeps its temperature while the balloon climbs | Real inner air cools by expansion, 1.23 K per 100 m of climb. With that term the balloon loses 8.4 kg per 100 m in a standard atmosphere and stays stable even in a dry-adiabatic layer (5.0 kg per 100 m). | sign of the stability in well-mixed daytime air |
| 5 | Heat loss is linear, 0.0016 /s | 270 kW at hover, a burner duty of 9 % and 21 kg of propane per hour. Real loss is mostly radiation and convection from the fabric and grows faster than linearly with temperature. Fuel-use figures I recall for balloons of this size are higher (not re-checked), so the model may lose heat too slowly, perhaps by a factor of up to two. This cannot be settled without a measured fuel flow. | how often the player must burn, sun and shade |
| 6 | No fuel mass | 21 kg or more leaves the balloon per hour. Negligible in a ten minute level, a full passenger over a three hour journey. | long flights only |
| 7 | Dry air | Humidity removes 8.9 kg of lift on the median morning. | nothing a player would notice |
| 8 | Drag coefficient 0.5 | A value of 0.3 raises climb and sink rates by 29 %. The true value for a real envelope is uncertain. | anticipation distance |
| 9 | Wind is a power law or hand-made layers | Replaced by this folder. | everything horizontal |

Gravity is 9.81 instead of 9.79 m/s² at the field. It cancels between lift and weight.

## Two experiments

**Same burn, different morning** (unmodified model, sea level, balloon starts 35 K warmer than the air, one 30 s burn): at 268 K it climbs to 304 m, at 283 K to 89 m, at 303 K it never leaves the ground. The model already contains this discovery.

**Same recorded flight, two real mornings** (`results/replay.md`): the burner record that peaks at 611 m on 2021-10-04 peaks at 1253 m on 2023-10-06. Ground temperature differs by 0.4 K. The cause is row 3: with real temperature profiles the height a burn buys depends on the air above.

## Proposed improvements, none applied

1. Read pressure and temperature from a column (pattern in `lib/aircraft.js`). Fixes rows 1 to 3 without touching the equations.
2. Add expansion cooling of the inner air: dT = −(g/cp)·(T_in/T_out)·dz per step. One line. Fixes row 4.
3. Replace linear loss by fabric radiation plus convection, with a sun term, once a measured fuel flow is available to fit it. Fixes row 5 and enables sun and cloud-shadow effects.
4. Burn fuel mass while the burner runs.

## Numerical notes

- The time step of 1/60 s is far below every time scale of the model. Shifting all burner inputs by 1 s moves a 40 minute landing by 30 to 130 m, shifting one burn by 1 s moves it by 3 to 10 m.
- The equilibrium is nearly neutral in the model's own atmosphere, so small differences in heat history grow into large altitude differences. This is a property of the equations and not an integration error.

## Sources

From memory, not re-checked in this session.
- U.S. Standard Atmosphere, 1976. NOAA, NASA, USAF.
- Stefan, K. (1979). Performance theory for hot air balloons. *Journal of Aircraft* 16, 539–542.
- Carlson, L. A., Horn, W. J. (1983). New thermal and trajectory model for high-altitude balloons. *Journal of Aircraft* 20, 500–507.
- Bolton, D. (1980). The computation of equivalent potential temperature. *Mon. Wea. Rev.* 108, 1046–1053.
- Mahoney, M. J. (2001). A discussion of various measures of altitude. Jet Propulsion Laboratory.
- Louis, J.-F. (1979). A parametric model of vertical eddy fluxes in the atmosphere. *Boundary-Layer Meteorol.* 17, 187–202.
- Blackadar, A. K. (1962). The vertical distribution of wind and turbulent exchange in a neutral atmosphere. *J. Geophys. Res.* 67, 3095–3102.
- Kraichnan, R. H. (1970). Diffusion by a random velocity field. *Phys. Fluids* 13, 22–31.
