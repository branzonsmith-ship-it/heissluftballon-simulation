// Beim Doppelklick auf die Quelldatei bleiben die lokalen Ersatzmodule aktiv.
// In der Einzeldatei sind die Originalmodule und die Aufnahme des Bergrückens eingebettet.
const HB = globalThis.HB;
const root = new URL(globalThis.HB_ROOT || '../../', location.href).href;
const pack = globalThis.HB_PACKAGE;
const source = path => pack ? pack[path] : root + path;
try {
  const ids=Object.keys(HB.abq.tune.regions.places);
  const [W,P,importer,profiles]=await Promise.all([
    import(source('wind/index.js')),import(source('parallax/index.js')),import(source('wind/importer.js')),
    Promise.all(ids.map(async id=>{
      const path='wind/profiles/'+id+'.json';
      return [id,pack?pack[path]:await fetch(source(path)).then(r=>r.json())];
    })),
  ]);
  HB.abq.parallax=P;
  HB.abq.profiles=Object.fromEntries(profiles);
  HB.abq.convertWeather=importer.convertOpenMeteo;
  HB.abq.createWindField = function(profile) {
    const standard=profile===HB.abq.level.windProfile;
    const field=W.createWindField(standard?HB.abq.profiles.albuquerque:profile);
    const start=(standard?HB.abq.tune.wind.hour:(profile.t0??HB.abq.tune.wind.hour))*3600;
    return {real:true,wind:(x,h,t)=>field.wind(x,h,start+(t||0)),layers:()=>field.layers(start)};
  };
} catch (e) {
  console.warn('Ersatzwind und lokale Projektion aktiv', e);
}
HB.abq.start();
