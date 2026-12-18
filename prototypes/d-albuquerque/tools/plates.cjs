// Ein gemeinsames Verzeichnis für Ordner und Einzeldatei. Die Vorlagen bleiben in sandbox/.
globalThis.HB = { abq: {} };
require('../game/tuning.js');
module.exports = Object.values(HB.abq.tune.plates).map(name=>'sandbox/assets/plates/'+name+'.png');
