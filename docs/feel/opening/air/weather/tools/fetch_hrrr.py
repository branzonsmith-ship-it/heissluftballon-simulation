#!/usr/bin/env python3
"""Fetch single-column profiles from NOAA HRRR analyses (native hybrid levels) on AWS Open Data.

Source bucket (public, no credentials): https://noaa-hrrr-bdp-pds.s3.amazonaws.com/
File pattern: hrrr.YYYYMMDD/conus/hrrr.tHHz.wrfnatf00.grib2 (+ .idx for byte offsets)

HRRR is a 3 km data-assimilating MODEL ANALYSIS. Nothing in the output is a direct
measurement. Every value written here carries kind="analysis".

Usage:
  python3 tools/fetch_hrrr.py --out data/hrrr --levels 14 2023-10-07T13 2023-10-08T13 ...
Requires: pygrib, numpy, curl on PATH (curl is used so the session proxy settings apply).
"""
import argparse, json, os, subprocess, sys, tempfile, hashlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np, pygrib

BUCKET = "https://noaa-hrrr-bdp-pds.s3.amazonaws.com"
SITES = {
    # name: (lat, lon) in degrees north / east, WGS84
    "fiesta_park": (35.196, -106.597),   # Balloon Fiesta Park launch field (repo wind profile uses the same point)
    "kabq": (35.0419, -106.6155),        # Albuquerque International Sunport, ISD 723650-23050
}
FIELDS = ["HGT", "TMP", "SPFH", "UGRD", "VGRD"]
_grid_cache = {}

def curl(url, rng=None):
    cmd = ["curl", "-sS", "--fail", "--retry", "4", "--retry-delay", "1", "--max-time", "180"]
    if rng: cmd += ["-r", f"{rng[0]}-{rng[1]}"]
    return subprocess.run(cmd + [url], check=True, capture_output=True).stdout

def parse_idx(text):
    rows = []
    for line in text.strip().splitlines():
        n, off, date, var, level, fc = line.split(":")[:6]
        rows.append({"n": int(n), "offset": int(off), "var": var, "level": level, "fc": fc})
    for a, b in zip(rows, rows[1:]): a["end"] = b["offset"] - 1
    rows[-1]["end"] = None
    return rows

def nearest(lat2d, lon2d, lat, lon):
    # great-circle-adequate for a 3 km grid: equirectangular distance
    d = ((lat2d - lat) ** 2 + ((lon2d - lon) * np.cos(np.radians(lat))) ** 2)
    j, i = np.unravel_index(np.argmin(d), d.shape)
    return int(j), int(i)

def decode(blob):
    with tempfile.NamedTemporaryFile(suffix=".grib2") as f:
        f.write(blob); f.flush()
        g = pygrib.open(f.name)
        out = []
        for m in g:
            out.append((m.shortName, m.parameterName, m.typeOfLevel, m.level, m.values, m))
            if "ll" not in _grid_cache:
                lat, lon = m.latlons()
                _grid_cache["ll"] = (lat, np.where(lon > 180, lon - 360, lon))
        g.close()
        return out

def fetch(stamp, nlev, outdir, with_pres):
    date, hour = stamp.split("T")
    ymd = date.replace("-", "")
    key = f"hrrr.{ymd}/conus/hrrr.t{int(hour):02d}z.wrfnatf00.grib2"
    url = f"{BUCKET}/{key}"
    dest = os.path.join(outdir, f"hrrr_{ymd}_{int(hour):02d}z.json")
    if os.path.exists(dest):
        return dest
    idx = parse_idx(curl(url + ".idx").decode())
    jobs = []  # (label, first_byte, last_byte, [message numbers])
    for lev in range(1, nlev + 1):
        sel = [r for r in idx if r["level"] == f"{lev} hybrid level" and r["var"] in FIELDS]
        sel.sort(key=lambda r: r["n"])
        assert [r["var"] for r in sel] == FIELDS, (lev, [r["var"] for r in sel])
        assert sel[-1]["n"] - sel[0]["n"] == len(FIELDS) - 1, "fields not contiguous"
        jobs.append((f"L{lev}", sel[0]["offset"], sel[-1]["end"], [r["n"] for r in sel]))
        if with_pres:
            p = [r for r in idx if r["level"] == f"{lev} hybrid level" and r["var"] == "PRES"][0]
            jobs.append((f"P{lev}", p["offset"], p["end"], [p["n"]]))
    for var in ("HGT", "PRES"):
        s = [r for r in idx if r["level"] == "surface" and r["var"] == var]
        if s: jobs.append((f"S{var}", s[0]["offset"], s[0]["end"], [s[0]["n"]]))
    with ThreadPoolExecutor(8) as ex:
        blobs = list(ex.map(lambda j: curl(url, (j[1], j[2])), jobs))
    sites = {name: {"levels": {}} for name in SITES}
    prov = []
    for job, blob in zip(jobs, blobs):
        prov.append({"label": job[0], "bytes": [job[1], job[2]], "messages": job[3],
                     "sha256_16": hashlib.sha256(blob).hexdigest()[:16]})
        for short, pname, tol, level, values, m in decode(blob):
            lat2d, lon2d = _grid_cache["ll"]
            for name, (la, lo) in SITES.items():
                if "ji" not in sites[name]:
                    j, i = nearest(lat2d, lon2d, la, lo)
                    sites[name].update(ji=[j, i], grid_lat=float(lat2d[j, i]), grid_lon=float(lon2d[j, i]))
                j, i = sites[name]["ji"]
                block = values[j - 1:j + 2, i - 1:i + 2]
                rec = {"v": float(values[j, i]), "sd3x3": float(np.std(block))}
                if tol == "surface":
                    sites[name]["surface_" + job[0][1:].lower()] = rec
                else:
                    sites[name]["levels"].setdefault(str(level), {})[pname] = rec
    out = {
        "schema": "hb-weather/hrrr-column/1",
        "kind": "analysis",
        "note": "NOAA HRRR 3 km model analysis (f00), native hybrid levels. Not a measurement. sd3x3 = standard deviation over the 3x3 grid neighbourhood (about 9 km square), a representativeness measure, not an analysis error.",
        "source": {"bucket": BUCKET, "key": key, "url": url, "idx_url": url + ".idx", "ranges": prov},
        "valid_utc": f"{date}T{int(hour):02d}:00:00Z",
        "units": {"HGT": "geopotential metres above mean sea level", "TMP": "K", "SPFH": "kg/kg",
                  "UGRD": "m/s eastward, grid-relative", "VGRD": "m/s northward, grid-relative", "PRES": "Pa"},
        "wind_rotation_note": "HRRR winds are relative to the Lambert grid. At -106.6E the grid is rotated about -5.6 degrees from true north (cone 0.6226, central meridian -97.5). The JS loader rotates to earth-relative components.",
        "sites": sites,
    }
    os.makedirs(outdir, exist_ok=True)
    with open(dest, "w") as f: json.dump(out, f, separators=(",", ":"))
    return dest

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("stamps", nargs="+", help="UTC analysis times, e.g. 2023-10-07T13")
    ap.add_argument("--out", default="data/hrrr")
    ap.add_argument("--levels", type=int, default=14)
    ap.add_argument("--pres", action="store_true", help="also fetch level pressure (bigger download)")
    a = ap.parse_args()
    for s in a.stamps:
        try:
            print(fetch(s, a.levels, a.out, a.pres), flush=True)
        except Exception as e:  # keep going: a missing file is a result, not a crash
            print(f"FAILED {s}: {e}", file=sys.stderr, flush=True)
