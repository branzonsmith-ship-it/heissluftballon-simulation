// Beim Doppelklick auf die Quelldatei bleiben die lokalen Ersatzmodule aktiv.
// In der Einzeldatei sind die Originalmodule und die Aufnahme des Bergrückens eingebettet.
const HB = globalThis.HB;
const root = new URL(globalThis.HB_ROOT || '../../', location.href).href;
const pack = globalThis.HB_PACKAGE;
const source = path => pack ? pack[path] : root + path;
try {
  const name = 'wind/profiles/albuquerque.json';
  const [W, P, profile] = await Promise.all([
    import(source('wind/index.js')), import(source('parallax/index.js')),
    pack ? pack[name] : fetch(source(name)).then(r => r.json()),
  ]);
  const start = HB.abq.tune.wind.hour * 3600;
  HB.abq.parallax = P;
  HB.abq.createWindField = function () {
    const field = W.createWindField(profile);
    return { real: true, wind: (x, h, t) => field.wind(x, h, start + (t || 0)), layers: () => field.layers(start) };
  };
} catch (e) {
  console.warn('Ersatzwind und lokale Projektion aktiv', e);
}
HB.abq.start();
