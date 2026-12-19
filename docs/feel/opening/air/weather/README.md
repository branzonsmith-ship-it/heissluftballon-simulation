# weather/ · a real atmosphere for Albuquerque

Headless research library. No dependencies, no DOM, no changes to shared physics, wind or prototypes.
Everything here is reproducible from public NOAA data with the commands below.

**Read first:** [HANDOFF.md](HANDOFF.md) (state and next steps) · [BOX.md](BOX.md) (the two morning pairs) · [AUDIT.md](AUDIT.md) (physics audit) · [PHENOMENA.md](PHENOMENA.md) (ranked catalogue) · [DIARY.md](DIARY.md) · [data/PROVENANCE.md](data/PROVENANCE.md)

## What is in the box

| Path | Purpose |
|---|---|
| `tuning.js` | every adjustable parameter of this folder (`WeatherSettings`) |
| `lib/thermo.js` | moist-air thermodynamics, geopotential and geometric height, wind vectors |
| `lib/column.js` | `createColumn(record)`: one air column; original levels stay anchors, every value is tagged `measured`, `analysis`, `interpolated`, `modelled` or `missing` |
| `lib/hrrr.js` | HRRR column file to column record, rotates grid winds to true north |
| `lib/igra.js` | NOAA IGRA radiosonde records to column record (`kind: 'radiosonde'`, values tagged `measured`) |
| `lib/windfield.js` | `createWindField(profile)` with the existing interface plus `sample()` |
| `lib/pibal.js` | pilot balloon track, noisy observation, wind estimate with uncertainty |
| `lib/aircraft.js` | Node only: loads the unmodified `src/physics/balloon.js` and feeds it real weather |
| `lib/load.js` | Node only: reads the bundled data |
| `tools/` | `fetch_hrrr.py`, `extract_isd.py`, `extract_igra.py` (data), `box_analysis.js`, `replay.js`, `igra_compare.js`, `validate.js`, `audit.js` |
| `data/` | 79 measured radiosonde soundings, 665 measured KABQ surface observations, 252 HRRR analysis columns, with provenance |
| `results/` | generated tables: `box.md`, `box.json`, `replay.md`, `replay/*.json`, `igra.md`, `igra.json`, `validation.json`, `audit.json` |

## Commands (Node 22, from the repository root)

```sh
node --test docs/feel/opening/air/weather/test/weather.test.js   # 15 tests
node docs/feel/opening/air/weather/tools/box_analysis.js         # 80 mornings, pair search, pilot balloon study
node docs/feel/opening/air/weather/tools/replay.js               # both pairs through src/physics/balloon.js
node docs/feel/opening/air/weather/tools/replay.js --check       # recompute and compare with stored replay files
node docs/feel/opening/air/weather/tools/igra_compare.js         # radiosonde (measured) against analysis
node docs/feel/opening/air/weather/tools/validate.js             # analysis against KABQ measurements, staleness, benchmark
node docs/feel/opening/air/weather/tools/audit.js                # numbers behind AUDIT.md
```

## Integration guide for Codex

The field keeps the contract of `wind/index.js`: `createWindField(profile).wind(x, h, t)` returns `{u, w}` in m/s, `x` and `h` in metres (`h` above the launch field), `t` in seconds since local midnight. Same profile and seed give the same output. There is no inner state.

```js
import { createWindField } from './docs/feel/opening/air/weather/lib/windfield.js';
import { columnFromHrrr } from './docs/feel/opening/air/weather/lib/hrrr.js';

const file = await (await fetch('docs/feel/opening/air/weather/data/hrrr/hrrr_20231006_13z.json')).json();
const field = createWindField({
  id: 'abq-2023-10-06', seed: 1006, axisDeg: 0,            // +x points north along the valley
  t0: 7 * 3600,                                            // 07:00 MDT = 13 UTC
  columns: [{ t: 7 * 3600, record: columnFromHrrr(file, 'fiesta_park') }], // several hours: add more entries
  turbulence: { enabled: true },                           // optional, see tuning.js
});
field.wind(x, h, t);        // { u, w }
field.layers(t);            // [{ from, to, speed, … }] fits state.params.windLayers of the main game as it is
field.sample(x, h, t);      // { u, w, mean: {along, cross}, gust, sigma, T, p, rho, q, support, kind }
```

- `support: false` means the request is outside the data (above the top level or outside the covered time). Mean values are then held from the nearest edge and must be shown as unknown.
- The gust part is a procedural approximation. Its strength follows the shear and stability of the column, its shape is seeded noise. It is divergence free in the picture plane, so air never appears or vanishes.
- Below the lowest analysis level (about 10 m) the wind follows a logarithmic wall law and reaches zero at the ground. That part is modelled.
- For the real temperature and pressure in the flight model, `lib/aircraft.js` shows the pattern: replace `HB.physics.atmosphere.outsideTemp` and `.pressure` before `balloon.js` loads, as `air/site.js` already does. Nothing in `src/` needs to change.
- Recommended first scene: the pair 2021-10-04 and 2023-10-06 in [BOX.md](BOX.md). Both mornings are confirmed by radiosonde.
- A measured sounding works the same way: `columnFromIgra(sounding, { stationElevation: 1619 })` from `lib/igra.js` gives a record for `columns`. Note that the sonde flies at the airport, 17 km from the launch field.

## Architecture for the long run

1. **Data layer.** Small JSON columns with source URL, byte ranges and checksums. One file per place and time. Adding a place means adding a point to `SITES` in `tools/fetch_hrrr.py`. HRRR covers the contiguous United States. ERA5 on Google Cloud (`gcp-public-data-arco-era5`) is reachable from this environment and is the route to arbitrary places and to history before 2014. It has not been used yet.
2. **Column layer.** One format for radiosonde, analysis and standard atmosphere. Provenance travels with every sampled value.
3. **Field layer.** Time interpolation between columns today. The same interface can later read several columns along a route for long journeys. One column cannot describe a three dimensional wind field, and two analysed columns 17 km apart differ by 1.5 to 1.7 m/s RMS.
4. **Instruments.** The pilot balloon is implemented. A radiosonde is `air/sonde.js` flown through a column.
5. **Two resolutions.** Browser: table lookup, 1.9 ms to build a field, about 5.5 million mean wind samples per second, 1.0 million with gusts. Offline: Python for download and decoding, Node for analysis.
6. **Molecules or continuum.** The flight needs nothing below the continuum. A molecular picture earns its place only as a view of the same numbers, as `air/view.js` already does with p/(kT). Simulating molecules would add cost and no new behaviour at these scales.
