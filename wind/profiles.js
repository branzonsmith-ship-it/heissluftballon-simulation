// Lädt die handgebauten Profile (JSON) – im Browser per fetch, in Node per Dateisystem.
export const PROFILE_IDS = ['albuquerque', 'coast', 'cappadocia'];

export async function loadProfile(id) {
  if (!PROFILE_IDS.includes(id)) throw new Error(`Unbekanntes Profil: ${id}`);
  const url = new URL(`./profiles/${id}.json`, import.meta.url);
  if (url.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises');
    return JSON.parse(await readFile(url, 'utf8'));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Profil ${id}: HTTP ${res.status}`);
  return res.json();
}
