// node tools/archive.mjs /pfad/zu/docs/feel/opening/air/weather [--check]
// Aus fable/atmosphere-research, 57d4c56b90195fb7cb2a1b08b80673c35edd6cf5.
// Die Umrechnung der Lambert-Gitterwinde bleibt im Importer der Atmosphärenstudie.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const dir=process.argv[2];
if(!dir)throw Error('Pfad zum weather-Verzeichnis der Atmosphärenstudie fehlt.');
const {columnFromHrrr}=await import(pathToFileURL(resolve(dir,'lib/hrrr.js')));
const dates=['2023-10-17','2024-10-13'];
const round=n=>+n.toFixed(3);
const profiles=dates.map(date=>{
  const file=resolve(dir,'data/hrrr/hrrr_'+date.replaceAll('-','')+'_13z.json');
  const column=columnFromHrrr(JSON.parse(readFileSync(file,'utf8')),'fiesta_park');
  assert.equal(column.valid_utc,date+'T13:00:00Z');
  const ground=column.site.elevation_gpm;
  assert(Number.isFinite(ground));
  const north=column.levels.map(l=>[round(l.h-ground),round(l.v)]);
  assert(north.every(([z,u],i)=>Number.isFinite(z+u) && z>(north[i-1]?.[0]??0)));
  const temp=round(column.levels[0].T);
  const [year,month,day]=date.split('-');
  return {date,label:day+'.'+month+'.'+year,temp,north};
});
if(process.argv.includes('--check')) {
  globalThis.HB={abq:{}};
  await import('../game/tuning.js');
  assert.deepEqual(HB.abq.tune.mornings.filter(m=>m.date),profiles);
  console.log('HRRR · beide Modelle, alle Windwerte und Temperaturen stimmen überein.');
} else for(const row of profiles)console.log('      '+JSON.stringify(row)+',');
