// Lädt die Archivfotos aus sandbox/assets/manifest.json nach sandbox/assets/photos/ und schreibt die Quellenliste.
//   node sandbox/tools/fetch-assets.mjs [--width 1024] [--force]
// Braucht Netz zu www.loc.gov, tile.loc.gov (und commons.wikimedia.org für Einträge mit "commons").
// ACHTUNG: Dieses Skript wurde ohne Netzzugang geschrieben und ist gegen die echten Server noch nicht gelaufen.
// Es lädt nur, was laut Katalog frei ist; alles andere wird übersprungen und gemeldet.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(new URL('../assets/', import.meta.url));
const manifest = JSON.parse(await readFile(join(here, 'manifest.json'), 'utf8'));
const want = Number(process.argv.includes('--width') ? process.argv[process.argv.indexOf('--width') + 1] : 1024);
const force = process.argv.includes('--force');
const UA = { 'user-agent': 'heissluftballon-simulation asset fetch (Seminarprojekt)' };
const allowed = (text) => manifest.allowedLicenses.some((a) => String(text || '').toLowerCase().includes(a));
const exists = (f) => access(f).then(() => true, () => false);

// Library of Congress: Katalogeintrag als JSON → beste JPEG-Adresse nahe der Wunschbreite + Rechtevermerk
async function fromLoc(entry) {
  const u = new URL(entry.loc); u.searchParams.set('fo', 'json');
  const res = await fetch(u, { headers: UA });
  if (!res.ok) throw new Error(`Katalog HTTP ${res.status}`);
  const data = await res.json();
  const item = data.item || {};
  const rights = item.rights_advisory || item.rights_information || (data.resource && data.resource.rights_advisory) || '';
  const files = [];
  for (const r of data.resources || []) for (const group of r.files || []) for (const f of group) if (f.mimetype === 'image/jpeg' && f.url) files.push(f);
  for (const p of data.page || []) if (p.mimetype === 'image/jpeg' && p.url) files.push(p);          // /resource/-Seiten
  for (const s of item.image_url || []) { const m = /#h=(\d+)&w=(\d+)/.exec(s); files.push({ url: s.split('#')[0], width: m ? Number(m[2]) : 0 }); }
  if (!files.length) throw new Error('kein JPEG im Katalogeintrag gefunden');
  files.sort((a, b) => Math.abs((a.width || 0) - want) - Math.abs((b.width || 0) - want));
  return { url: files[0].url, rights, title: item.title, creator: (item.contributor_names || []).join('; '), date: item.date };
}

// Wikimedia Commons: Lizenz aus den Metadaten lesen
async function fromCommons(entry) {
  const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=${want}&titles=${encodeURIComponent(entry.commons)}`;
  const res = await fetch(api, { headers: UA });
  if (!res.ok) throw new Error(`Commons HTTP ${res.status}`);
  const page = Object.values((await res.json()).query.pages)[0];
  const info = page.imageinfo && page.imageinfo[0];
  if (!info) throw new Error('Datei nicht gefunden');
  const m = info.extmetadata || {};
  return { url: info.thumburl || info.url, rights: (m.LicenseShortName || {}).value, title: page.title, creator: String((m.Artist || {}).value || '').replace(/<[^>]+>/g, ''), date: (m.DateTimeOriginal || {}).value };
}

await mkdir(join(here, 'photos'), { recursive: true });
const rows = [], problems = [];
for (const e of manifest.photos) {
  const target = join(here, 'photos', e.file);
  try {
    const meta = e.commons ? await fromCommons(e) : await fromLoc(e);
    if (!allowed(meta.rights)) throw new Error(`Rechtevermerk nicht auf der Erlaubt-Liste: „${meta.rights || 'leer'}“`);
    if (force || !(await exists(target))) {
      const img = await fetch(e.url && e.verified ? e.url : meta.url, { headers: UA });
      if (!img.ok) throw new Error(`Bild HTTP ${img.status}`);
      await writeFile(target, Buffer.from(await img.arrayBuffer()));
    }
    rows.push(`| \`${e.file}\` | ${meta.title || e.title} | ${meta.creator || e.creator || ''} | ${meta.date || e.year || ''} | ${meta.rights} | ${e.loc || 'https://commons.wikimedia.org/wiki/' + e.commons} | ${e.use || ''} |`);
    console.log('✓', e.file);
  } catch (err) {
    problems.push(`${e.file}: ${err.message}`);
    console.log('✗', e.file, '–', err.message);
  }
}
await writeFile(join(here, 'CREDITS.md'), `# Bildquellen der Kulissen\n\nAutomatisch geschrieben von \`sandbox/tools/fetch-assets.mjs\`. Rechtevermerk wie im Katalog der Quelle angegeben.\nLibrary of Congress: „No known restrictions“ ist die Einschätzung der Bibliothek, keine Garantie.\n\n| Datei | Titel | Urheber:in | Datum | Rechte | Quelle | Verwendung |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n${problems.length ? '\n## Nicht geladen\n\n' + problems.map((p) => '- ' + p).join('\n') + '\n' : ''}`);
if (problems.length) process.exitCode = 1;
