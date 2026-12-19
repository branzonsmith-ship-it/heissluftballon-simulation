// Echtes Windfeld und dieselbe Ladereihenfolge wie im Browser. Node 22.12+.
const root='../../../../',d=root+'prototypes/d-albuquerque/game/';
for(const p of [root+'src/state',root+'src/physics/constants',root+'src/physics/atmosphere',
  '../tuning','../air/column','../air/site',root+'src/physics/balloon',d+'wind',d+'tuning',d+'level','./flight'])require(p+'.js');
const {createWindField}=require(root+'wind/index.js');
const profile=require(root+'wind/profiles/albuquerque.json');
module.exports=()=>lowPass(createWindField(profile));
