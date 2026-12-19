// Nur für Node: liest die mitgelieferten Dateien. Im Browser dieselben JSON-Dateien per fetch laden
// und columnFromHrrr()/createWindField() direkt aufrufen.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { columnFromHrrr } from './hrrr.js';
import { WeatherSettings as K } from '../tuning.js';

export const DATA = fileURLToPath(new URL('../data/', import.meta.url));
export const UTC_OFFSET_H = -6; // Mountain Daylight Time, gilt für alle Oktobertage des Datensatzes (Umstellung erst im November)

export function listHrrr() {
  return readdirSync(DATA + 'hrrr').filter((f) => f.endsWith('.json')).sort().map((f) => {
    const m = /hrrr_(\d{4})(\d{2})(\d{2})_(\d{2})z/.exec(f);
    return { file: f, date: `${m[1]}-${m[2]}-${m[3]}`, hourUtc: Number(m[4]) };
  });
}
export function readHrrr(date, hourUtc) {
  return JSON.parse(readFileSync(`${DATA}hrrr/hrrr_${date.replaceAll('-', '')}_${String(hourUtc).padStart(2, '0')}z.json`, 'utf8'));
}
export const localSeconds = (hourUtc) => ((hourUtc + UTC_OFFSET_H + 24) % 24) * 3600;

/** Profil für createWindField aus einer oder mehreren Analysezeiten eines Tages. */
export function profileFor(date, hoursUtc = [13], o = {}) {
  const site = o.site ?? 'fiesta_park';
  return {
    id: `abq-${date}`, name: `Albuquerque ${date}`, seed: o.seed ?? Number(date.replaceAll('-', '')) % 100000,
    axisDeg: o.axisDeg ?? K.site.axisDeg, t0: localSeconds(hoursUtc[0]), utcOffsetHours: UTC_OFFSET_H,
    columns: hoursUtc.map((h) => ({ t: localSeconds(h), record: columnFromHrrr(readHrrr(date, h), site) })),
    turbulence: o.turbulence, surface: o.surface, terrain: o.terrain,
  };
}
export function readIsd() { return JSON.parse(readFileSync(DATA + 'isd/kabq_october_mornings.json', 'utf8')); }

/** IGRA-Morgenaufstiege (Rohzeilen) der Station Albuquerque, nominell 11 oder 12 UTC. */
export function readIgra() { return JSON.parse(readFileSync(DATA + 'igra/USM00072365_october_mornings.json', 'utf8')); }
