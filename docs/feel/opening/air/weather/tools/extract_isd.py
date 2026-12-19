#!/usr/bin/env python3
"""Extract KABQ surface observations (NOAA Integrated Surface Database, "global hourly") for the
study mornings. Source (public): https://noaa-global-hourly-pds.s3.amazonaws.com/<year>/72365023050.csv
These are DIRECT MEASUREMENTS at Albuquerque International Sunport (ASOS). Raw ISD strings are kept
next to decoded SI values so every number can be traced. Missing codes (999, 9999, +9999) become null.

Usage: python3 tools/extract_isd.py <dir with year.csv files> data/isd/kabq_october_mornings.json
"""
import csv, json, sys, os
src, dest = sys.argv[1], sys.argv[2]
rows = []
for year in (2021, 2022, 2023, 2024):
    with open(os.path.join(src, f"{year}.csv"), newline="") as f:
        for r in csv.DictReader(f):
            d = r["DATE"]  # UTC
            if d[5:7] != "10" or not ("01" <= d[8:10] <= "20") or not ("10" <= d[11:13] <= "17"):
                continue
            if r["REPORT_TYPE"].strip() not in ("FM-15", "FM-16"):
                continue
            wd, wq, wt, ws, wsq = r["WND"].split(",")
            t, tq = r["TMP"].split(","); td, tdq = r["DEW"].split(",")
            slp, slpq = r["SLP"].split(",")
            ma = r.get("MA1", "")
            alt = stp = None
            if ma:
                a, aq, s, sq = ma.split(",")
                alt = None if a == "99999" else int(a) * 10.0      # Pa (altimeter setting)
                stp = None if s == "99999" else int(s) * 10.0      # Pa (station pressure)
            rows.append({
                "utc": d + "Z", "report": r["REPORT_TYPE"].strip(),
                "raw": {"WND": r["WND"], "TMP": r["TMP"], "DEW": r["DEW"], "SLP": r["SLP"], "MA1": ma},
                "wind_dir_from_deg": None if wd == "999" else int(wd),
                "wind_type": wt,  # C calm, N normal, V variable
                "wind_speed_ms": None if ws == "9999" else int(ws) / 10.0,
                "temp_K": None if t == "+9999" else round(int(t) / 10.0 + 273.15, 2),
                "dewpoint_K": None if td == "+9999" else round(int(td) / 10.0 + 273.15, 2),
                "slp_Pa": None if slp == "99999" else int(slp) * 10.0,
                "altimeter_Pa": alt, "station_pressure_Pa": stp,
                "quality": {"wind_dir": wq, "wind_speed": wsq, "temp": tq, "dew": tdq, "slp": slpq},
            })
out = {
    "schema": "hb-weather/isd-surface/1", "kind": "measured",
    "station": {"usaf_wban": "723650-23050", "call": "KABQ", "name": "ALBUQUERQUE INTERNATIONAL AIRPORT, NM US",
                "lat": 35.04189, "lon": -106.61545, "elevation_m": 1618.4,
                "note": "Coordinates and elevation as given in the ISD rows themselves."},
    "source": {"urls": [f"https://noaa-global-hourly-pds.s3.amazonaws.com/{y}/72365023050.csv" for y in (2021, 2022, 2023, 2024)],
               "format": "NOAA ISD global-hourly CSV; WND=dir,quality,type,speed(0.1 m/s),quality; TMP/DEW in 0.1 degC; SLP in 0.1 hPa; MA1=altimeter(0.1 hPa),q,station pressure(0.1 hPa),q",
               "selection": "October 1-20, 10-17 UTC, METAR/SPECI (FM-15/FM-16) only"},
    "precision_note": "ASOS wind direction is reported to 10 degrees, speed to whole knots (decoded 0.1 m/s values are conversions, not extra precision), temperature to 0.1 degC in these rows.",
    "obs": rows,
}
os.makedirs(os.path.dirname(dest), exist_ok=True)
json.dump(out, open(dest, "w"), separators=(",", ":"))
print(len(rows), "observations ->", dest)
