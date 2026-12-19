## 3. Radiosonde soundings · `data/igra/USM00072365_october_mornings.json` · kind: `measured`

- Product: NOAA Integrated Global Radiosonde Archive, version 2.2, station USM00072365, Albuquerque. The station list record is stored verbatim: 35.0378 N, 106.6219 W, 1619.0 m, 1931 to 2026, 86112 soundings.
- Source: `https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/access/data-por/USM00072365-data.txt.zip`. The SHA-256 of the zip is stored in the JSON file. Format: `doc/igra2-data-format.txt` in the same archive, last updated 19 January 2023.
- Selection: 1 to 20 October of 2021 to 2024, the morning sounding (nominal hour 11 or 12 UTC). 79 soundings, 17048 level records. Header and level records are stored **verbatim**. `lib/igra.js` decodes them and keeps level type, elapsed time, quality flags and the raw line on every level.
- Missing: 2024-10-14 has no morning sounding in the archive. 2021-10-04 is filed under hour 11.
- Heights: 58 soundings report geopotential height on every level. 21 soundings (GTS source) report it only on mandatory pressure levels and at fixed wind heights. For 20 of them `lib/igra.js` computes the other heights hypsometrically from the station elevation and tags them `heightKind: 'modelled'`. Computed and reported heights agree within 25.3 m. The wind value on such a level is measured, its height is computed. The remaining sounding (2023-10-08) reports only wind below 700 hPa.
- Precision as reported: temperature 0.1 K, height 1 m. Wind in the high-resolution records 0.1 m/s and 1 degree. In the GTS records the values step in whole knots and 5 degrees (seen in the records: 2.6, 4.6, 5.7 m/s).
- Reproduce: download the zip and `doc/igra2-station-list.txt`, then `python3 tools/extract_igra.py <zip> <station list> data/igra/USM00072365_october_mornings.json`.

## Not obtained

- ERA5 was located (reachable on Google Cloud and AWS) but not used.
