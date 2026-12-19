// NOAA IGRA v2.2 Radiosondenaufstiege: Rohzeilen → Normalform für createColumn. Das sind Messungen.
// Spalten nach igra2-data-format.txt (Stand 19.01.2023). Fehlwerte −9999 (fehlt) und −8888 (von der Prüfung entfernt) werden null.
// Rohzeile, Niveautyp, verstrichene Zeit und Prüfkennzeichen bleiben an jedem Niveau erhalten.
import * as th from './thermo.js';

const num = (s) => { const v = Number(s.trim()); return v === -9999 || v === -8888 || s.trim() === '' ? null : v; };

export function parseHeader(line) {
  if (line[0] !== '#') throw new Error('IGRA: Kopfzeile beginnt nicht mit #');
  const rel = line.slice(27, 31).trim();
  return {
    id: line.slice(1, 12), year: +line.slice(13, 17), month: +line.slice(18, 20), day: +line.slice(21, 23), hour: +line.slice(24, 26),
    release: rel === '9999' ? null : { hour: +rel.padStart(4, '0').slice(0, 2), minute: rel.padStart(4, '0').slice(2) === '99' ? null : +rel.padStart(4, '0').slice(2) },
    numLevels: +line.slice(32, 36), pSource: line.slice(37, 45).trim(), npSource: line.slice(46, 54).trim(),
    lat: +line.slice(55, 62) / 10000, lon: +line.slice(63, 71) / 10000, raw: line,
  };
}

export function parseLevel(line) {
  const etime = num(line.slice(3, 8)), p = num(line.slice(9, 15)), gph = num(line.slice(16, 21));
  const t = num(line.slice(22, 27)), rh = num(line.slice(28, 33)), dpdp = num(line.slice(34, 39)), wdir = num(line.slice(40, 45)), wspd = num(line.slice(46, 51));
  return {
    type1: +line[0], type2: +line[1], surface: line[1] === '1',
    etime: etime == null ? null : Math.floor(etime / 100) * 60 + (etime % 100),   // s seit dem Start (Format MMMSS)
    p, pFlag: line[15].trim(), gph, zFlag: line[21].trim(),                          // Pa, geopotentielle m ü. M.
    T: t == null ? null : t / 10 + 273.15, tFlag: line[27].trim(),                   // K (gemeldet in Zehntel °C)
    rh: rh == null ? null : rh / 10, dewpointDepression: dpdp == null ? null : dpdp / 10, // %, K
    windDir: wdir, windSpeed: wspd == null ? null : wspd / 10, raw: line,            // Grad "weht aus", m/s
  };
}

/**
 * sounding: { header: Rohzeile, levels: [Rohzeilen] } → Säulenrekord (kind 'radiosonde').
 * Höhen: gemeldete geopotentielle Höhen bleiben. Fehlt die Höhe (ältere GTS-Meldungen nennen sie nur auf Hauptdruckflächen),
 * wird sie vom Boden aus hypsometrisch aus Druck, Temperatur und Feuchte berechnet (heightKind 'modelled') und an jeder
 * gemeldeten Höhe neu verankert. Windniveaus ohne Temperatur erhalten ihre Höhe durch Interpolation in ln p.
 * stationElevation (m): aus der Stationsliste, nötig, wenn das Bodenniveau keine Höhe trägt.
 */
export function columnFromIgra(sounding, source = {}) {
  const head = parseHeader(sounding.header), parsed = sounding.levels.map(parseLevel);
  if (parsed.length !== head.numLevels) throw new Error(`IGRA: ${parsed.length} Niveaus, Kopf nennt ${head.numLevels}`);
  const sfc = parsed.find((l) => l.surface);
  const ground = sfc?.gph ?? source.stationElevation ?? null;
  const tv = (l) => { // virtuelle Temperatur eines Niveaus mit T und p
    let q = 0;
    if (l.rh != null) { const e = (l.rh / 100) * th.saturationVapourPressure(l.T); q = (th.EPS * e) / (l.p - (1 - th.EPS) * e); }
    else if (l.dewpointDepression != null) q = th.specificHumidityFromDewpoint(l.T - l.dewpointDepression, l.p);
    return { q: l.rh != null || l.dewpointDepression != null ? q : null, Tv: th.virtualTemperature(l.T, q) };
  };
  // 1) Höhen der Temperaturniveaus: gemeldet oder hypsometrisch fortgesetzt
  const thermo = parsed.filter((l) => l.p != null && l.T != null).sort((a, b) => b.p - a.p);
  let prev = null; const check = [];
  for (const l of thermo) {
    const m = tv(l); l._q = m.q; l._Tv = m.Tv;
    if (l === sfc && l.gph == null && ground != null) { l._h = ground; l._hk = 'station-list'; }
    else if (prev && prev._h != null) {
      const calc = prev._h + th.hypsometricThickness(prev.p, l.p, 0.5 * (prev._Tv + l._Tv));
      if (l.gph != null) { check.push(l.gph - calc); l._h = l.gph; l._hk = 'measured'; } else { l._h = calc; l._hk = 'modelled'; }
    } else if (l.gph != null) { l._h = l.gph; l._hk = 'measured'; }
    if (l._h != null) prev = l;
  }
  // 2) übrige Niveaus: gemeldete Höhe, sonst ln-p-Interpolation zwischen Temperaturniveaus
  const known = thermo.filter((l) => l._h != null);
  for (const l of parsed) {
    if (l._h != null) continue;
    if (l.gph != null) { l._h = l.gph; l._hk = 'measured'; continue; }
    if (l.p == null) continue;
    let a = null, b = null;
    for (const k of known) { if (k.p >= l.p) a = k; else if (!b) b = k; }
    if (a && b) { const w = Math.log(a.p / l.p) / Math.log(a.p / b.p); l._h = a._h + (b._h - a._h) * w; l._hk = 'modelled'; }
  }
  const levels = [];
  let skipped = 0, modelled = 0;
  for (const l of parsed.filter((x) => x._h != null).sort((a, b) => a._h - b._h)) {
    const w = l.windDir != null && l.windSpeed != null ? th.componentsFromWind(l.windSpeed, l.windDir) : { u: null, v: null };
    const last = levels[levels.length - 1];
    if (last && l._h - last.h < 0.5) { // gleiche Höhe: Temperatur- und Windmeldung desselben Niveaus zusammenführen
      for (const [k, v] of [['p', l.p], ['T', l.T], ['q', l._q ?? null], ['u', w.u], ['v', w.v]]) if (last[k] == null && v != null) last[k] = v;
      skipped++; continue;
    }
    if (l._hk !== 'measured') modelled++;
    levels.push({ h: l._h, p: l.p, T: l.T, q: l._q ?? null, u: w.u, v: w.v, etime: l.etime, heightKind: l._hk, flags: { p: l.pFlag, z: l.zFlag, T: l.tFlag }, type: [l.type1, l.type2], raw: l.raw,
      kind: { q: l._q == null ? undefined : 'modelled' } }); // Feuchte ist aus relativer Feuchte oder Taupunktdifferenz umgerechnet
  }
  const iso = `${head.year}-${String(head.month).padStart(2, '0')}-${String(head.day).padStart(2, '0')}`;
  return {
    id: `igra-${head.id}-${iso}T${String(head.hour).padStart(2, '0')}`, kind: 'radiosonde',
    valid_utc: `${iso}T${String(head.hour).padStart(2, '0')}:00:00Z`, release_utc: head.release && head.release.minute != null ? `${iso}T${String(head.release.hour).padStart(2, '0')}:${String(head.release.minute).padStart(2, '0')}:00Z` : null,
    site: { name: head.id, lat: head.lat, lon: head.lon, elevation_gpm: ground ?? levels[0].h, surface_pressure: sfc?.p ?? null },
    source: { ...source, header: head.raw, pSource: head.pSource, npSource: head.npSource },
    mergedLevels: skipped, modelledHeights: modelled, heightCheck: check, // heightCheck: gemeldete minus berechnete Höhe an Hauptdruckflächen (m)
    levels,
  };
}
