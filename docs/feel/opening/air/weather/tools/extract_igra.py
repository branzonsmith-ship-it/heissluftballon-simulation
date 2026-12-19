#!/usr/bin/env python3
"""Cut the study soundings out of the NOAA IGRA v2.2 station file for Albuquerque. Raw records are kept verbatim.

Source: https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/access/data-por/USM00072365-data.txt.zip
Format: https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/doc/igra2-data-format.txt
Station list: https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/doc/igra2-station-list.txt
These are DIRECT MEASUREMENTS by radiosonde. Nothing is decoded here: lib/igra.js parses the raw lines.

Usage: python3 tools/extract_igra.py <USM00072365-data.txt.zip> <igra2-station-list.txt> data/igra/USM00072365_october_mornings.json
"""
import json, sys, zipfile, hashlib, os
zpath, stations, dest = sys.argv[1:4]
ID = "USM00072365"
station_line = next(l.rstrip("\n") for l in open(stations, encoding="latin-1") if l.startswith(ID))
with zipfile.ZipFile(zpath) as z:
    name = z.namelist()[0]
    text = z.read(name).decode("ascii")
out, cur = [], None
for line in text.splitlines():
    if line.startswith("#"):
        y, m, d, h = int(line[13:17]), int(line[18:20]), int(line[21:23]), int(line[24:26])
        # Morgenaufstieg: nominelle Stunde 11 oder 12 UTC. Der Anbieter vergibt die Stunde uneinheitlich (2021-10-04 trägt 11, Start 10:59).
        cur = {"header": line, "levels": []} if (2021 <= y <= 2024 and m == 10 and 1 <= d <= 20 and h in (11, 12)) else None
        if cur: out.append(cur)
    elif cur is not None:
        cur["levels"].append(line)
doc = {
    "schema": "hb-weather/igra-raw/1", "kind": "measured",
    "station": {"id": ID, "list_record": station_line,
                "note": "Station list columns: ID, latitude, longitude, elevation (m), state, name, first year, last year, number of soundings."},
    "source": {"url": "https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/access/data-por/" + os.path.basename(zpath),
               "member": name, "zip_sha256": hashlib.sha256(open(zpath, "rb").read()).hexdigest(),
               "format": "https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/doc/igra2-data-format.txt (IGRA v2.2, last updated 19 January 2023)",
               "fetched": "2026-12-19", "selection": "October 1-20 of 2021-2024, nominal hour 11 or 12 UTC (the morning sounding), all levels, records verbatim"},
    "soundings": out,
}
os.makedirs(os.path.dirname(dest), exist_ok=True)
json.dump(doc, open(dest, "w"), separators=(",", ":"))
print(len(out), "soundings,", sum(len(s["levels"]) for s in out), "level records ->", dest)
