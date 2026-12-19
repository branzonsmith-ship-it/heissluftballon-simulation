# Data provenance

Nothing in this folder is invented. Two sources, both public NOAA archives on AWS Open Data, fetched 2026-12-19.

## 1. HRRR analysis columns · `data/hrrr/hrrr_YYYYMMDD_HHz.json` · kind: `analysis`

- Product: NOAA High-Resolution Rapid Refresh, 3 km, analysis time (`f00`), native hybrid levels 1 to 14 (about 10 m to 2.5 km above model ground).
- Source file per column: `https://noaa-hrrr-bdp-pds.s3.amazonaws.com/hrrr.YYYYMMDD/conus/hrrr.tHHz.wrfnatf00.grib2`. Each JSON file stores this URL, the byte ranges and GRIB message numbers that were read, and the first 16 hex digits of the SHA-256 of every range.
- Fields: geopotential height, temperature, specific humidity, grid-relative wind, pressure, plus surface height and surface pressure. Native units are kept. `sd3x3` is the spread over the 3 by 3 grid neighbourhood. It measures representativeness and is not an error estimate.
- Points: `fiesta_park` (requested 35.196 N, 106.597 W; grid point 35.1917 N, 106.5840 W, model ground 1575.5 gpm) and `kabq` (requested 35.0419 N, 106.6155 W; grid point 35.0524 N, 106.6332 W, model ground 1563.1 gpm).
- Coverage: 1 to 20 October of 2021, 2022, 2023 and 2024 at 13 UTC (07:00 MDT), 80 mornings. For 2021-10-04, 2021-10-17, 2023-10-06 and 2023-10-14 also 11, 12, 14, 15 and 16 UTC. No request failed.
- **This is model output.** HRRR assimilates radiosondes, aircraft and surface stations, but a 3 km model cannot resolve the valley in detail. Model ground at the launch field is not the real field elevation.
- Reproduce: `pip install pygrib numpy`, then `python3 tools/fetch_hrrr.py --out data/hrrr --levels 14 --pres 2023-10-06T13`.

## 2. KABQ surface observations · `data/isd/kabq_october_mornings.json` · kind: `measured`

- Product: NOAA Integrated Surface Database, global hourly, station 723650-23050, Albuquerque International Sunport. Coordinates and elevation as in the rows: 35.04189 N, 106.61545 W, 1618.4 m.
- Source: `https://noaa-global-hourly-pds.s3.amazonaws.com/<year>/72365023050.csv` for 2021 to 2024.
- Selection: 1 to 20 October, 10 to 17 UTC, METAR and SPECI reports. 665 rows. The raw ISD strings and quality codes are stored next to the decoded SI values.
- Precision: wind direction in 10 degree steps, speed in whole knots. Decoded tenths of m/s are unit conversions and carry no extra precision.
- Reproduce: download the four CSV files into one folder, then `python3 tools/extract_isd.py <folder> data/isd/kabq_october_mornings.json`.

## Not obtained

- **NOAA IGRA radiosondes** (station USM00072365). The host `www.ncei.noaa.gov` is blocked in this environment, and no official mirror was found on an allowed host. No IGRA parser is shipped, because it could not be tested against a real file. This is the most important gap. See HANDOFF.md.
- ERA5 was located (reachable) but not used.
