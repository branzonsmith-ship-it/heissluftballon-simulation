#!/usr/bin/env python3
"""Stellt generierte Bildplatten frei: Himmel bzw. weißer Grund wird durchsichtig, die Silhouette wird zur Trefferform.

    python3 sandbox/tools/cutout.py            # liest sandbox/assets/plates.json, schreibt sandbox/assets/plates/

Braucht opencv-python und numpy (nur für dieses Werkzeug, das Spiel selbst bleibt ohne Abhängigkeiten).
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1] / "assets"


def key_mask(img, kind, tol=18, min_sat=18):
    """True = Hintergrund."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0].astype(int), hsv[..., 1].astype(int), hsv[..., 2].astype(int)
    if kind == "sky":      # Blau bis Türkis, hell und farbig
        return (h >= 70) & (h <= 130) & (((s > 60) & (v > 105)) | ((s > 22) & (v > 165)))
    if kind in ("skyline", "skyholes"):
        # Verlaufshimmel mit Filmkorn. 1) Je Spalte von oben bis zur ersten Kante laufen = sicherer Himmel.
        # "skyline": mehr nicht – Berge, Dünen, Tafelberge sind massiv, ihre blauen Schatten bleiben stehen.
        # "skyholes": zusätzlich Himmel zwischen Ästen und Pflanzen wegnehmen, verglichen mit der Himmelsfarbe
        # in der Nachbarschaft – türkise Häuser weichen davon ab und bleiben stehen.
        rough = ((h >= 42) & (h <= 135) & (s > min_sat) & (v > 55)).astype(np.uint8)
        rough = cv2.medianBlur(rough * 255, 5) > 0
        vtop = np.median(v[:24], axis=0)
        nonsky = (~rough) | (v < 0.55 * vtop[None, :])
        run = cv2.erode(nonsky.astype(np.uint8), np.ones((4, 1), np.uint8), anchor=(0, 0)) > 0
        skyline = np.where(run.any(axis=0), run.argmax(axis=0), img.shape[0])
        skyline = cv2.medianBlur(skyline.astype(np.float32).reshape(1, -1), 5).ravel() if kind == "skyline" else skyline
        sure = np.arange(img.shape[0])[:, None] < skyline[None, :]
        if kind == "skyline":
            return sure
        lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
        w = sure.astype(np.float32)
        num = cv2.GaussianBlur(lab * w[..., None], (0, 0), 40); den = cv2.GaussianBlur(w, (0, 0), 40)
        ref = num / np.maximum(den[..., None], 1e-3)
        ok = den > 0.05
        for y in range(1, img.shape[0]):               # unterhalb der Kante: Himmelsfarbe von oben weiterreichen
            miss = ~ok[y]
            ref[y][miss] = ref[y - 1][miss]; ok[y] |= ok[y - 1]
        dist = np.linalg.norm(lab - ref, axis=2)
        near = ((dist < tol) & rough) | sure
        n, lab_cc = cv2.connectedComponents(near.astype(np.uint8), connectivity=8)
        top = np.unique(lab_cc[sure])
        linked = np.isin(lab_cc, top[top > 0])
        return sure | linked | ((dist < 0.55 * tol) & rough)
    if kind == "white":    # heller, fast farbloser Grund – nur was mit dem Bildrand zusammenhängt
        cand = ((s < 70) & (v > 185)).astype(np.uint8)
        n, lab = cv2.connectedComponents(cand, connectivity=4)
        edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        return np.isin(lab, list(edge)) & (cand > 0)
    raise SystemExit(f"unbekannter Schlüssel: {kind}")


def cut(spec):
    img = cv2.imread(str(ROOT / spec["src"]), cv2.IMREAD_COLOR)
    if img is None:
        raise SystemExit(f"nicht lesbar: {spec['src']}")
    if spec.get("roll"):                              # Kachel waagrecht verschieben: die Naht in eine Lücke legen
        img = np.roll(img, spec["roll"], axis=1)
    if "crop" in spec:
        x0, y0, x1, y1 = spec["crop"]
        img = img[y0:y1, x0:x1]
    if spec.get("autoBase"):                          # dunkles Bodenband unten abschneiden: die Platte endet am Fuß der Form
        v = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[..., 2]
        dark = (v < spec.get("baseDark", 60)).mean(axis=1) > 0.9
        y = img.shape[0]
        while y > img.shape[0] * 0.6 and dark[y - 1]:
            y -= 1
        img = img[: y + spec.get("basePad", 0)]
    bg = key_mask(img, spec["key"], spec.get("tol", 18), spec.get("minSat", 18))
    for x0, y0, x1, y1 in spec.get("clear", []):      # Reste wegnehmen (angeschnittene Bäume usw.)
        bg[y0:y1, x0:x1] = True
    for x0, y0, x1, y1 in spec.get("keep", []):       # hier nie freistellen (Fenster, Glanzlichter)
        bg[y0:y1, x0:x1] = False
    solid = (~bg).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))   # Krümel weg
    if spec.get("shrink", 1):                         # hellen Saum am Rand abnehmen
        solid = cv2.erode(solid, np.ones((3, 3), np.uint8), iterations=spec.get("shrink", 1))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, connectivity=8)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < spec.get("minArea", 60):
            solid[lab == i] = 0
    # Farbe am Rand von innen nach außen ziehen, damit kein Himmelsblau im halbdurchsichtigen Saum steckt
    core = cv2.erode(solid, np.ones((3, 3), np.uint8), iterations=2)
    col = img.copy(); known = core.copy()
    for _ in range(6):
        grown = cv2.dilate(col * known[..., None], np.ones((3, 3), np.uint8))
        gk = cv2.dilate(known, np.ones((3, 3), np.uint8))
        new = (gk > 0) & (known == 0)
        col[new] = grown[new]; known = gk
    alpha = cv2.GaussianBlur(solid * 255, (0, 0), 0.8)
    out = np.dstack([col, alpha])
    ys, xs = np.nonzero(solid)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    if spec.get("trim", True):
        if spec.get("fullWidth"): x0, x1 = 0, out.shape[1]
        out = out[y0:y1, x0:x1]; solid = solid[y0:y1, x0:x1]
    if spec.get("mirrorTile"):                         # Platte + Spiegelbild = nahtlos kachelbar
        out = np.hstack([out, out[:, ::-1]]); solid = np.hstack([solid, solid[:, ::-1]])
    results = {}
    variants = {"": 0, **spec.get("hueVariants", {})}
    for suffix, shift in variants.items():
        o = out
        if shift:
            hsv = cv2.cvtColor(out[..., :3], cv2.COLOR_BGR2HSV)
            hsv[..., 0] = (hsv[..., 0].astype(int) + shift) % 180
            o = np.dstack([cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR), out[..., 3]])
        name = spec["out"].replace(".png", f"{suffix}.png")
        cv2.imwrite(str(ROOT / "plates" / name), o)
        results[name] = None
    # Trefferform: äußerer Umriss, vereinfacht; Koordinaten 0..1 der Bildbreite, y nach oben ab Unterkante
    hgt, wid = solid.shape
    cs, _ = cv2.findContours(solid, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    polys = []
    for c in sorted(cs, key=cv2.contourArea, reverse=True)[: spec.get("hitParts", 1)]:
        ap = cv2.approxPolyDP(c, spec.get("hitTolerance", 0.004) * wid, True)[:, 0, :]
        polys.append([[round((x - wid / 2) / wid, 4), round((hgt - y) / wid, 4)] for x, y in ap])
    low = out[-6:-1]; m = low[..., 3] > 200
    foot = [int(c) for c in np.median(low[..., :3][m], axis=0)[::-1]] if m.any() else [40, 30, 30]
    info = {"width": wid, "height": hgt, "aspect": round(hgt / wid, 4), "foot": "#%02x%02x%02x" % tuple(foot), "hit": polys}
    return {name: info for name in results}


def main():
    specs = json.loads((ROOT / "plates.json").read_text())["plates"]
    (ROOT / "plates").mkdir(exist_ok=True)
    index = {}
    for spec in specs:
        index.update(cut(spec))
        print("✓", spec["out"])
    (ROOT / "plates" / "index.json").write_text(json.dumps(index, indent=1) + "\n")


if __name__ == "__main__":
    main()
