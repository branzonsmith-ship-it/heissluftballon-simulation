// Export des spielbaren Auftakts. Die Regiestudien aus 08 bleiben separat über build.cjs verfügbar.
const fs=require('node:fs'),path=require('node:path');
const abs=f=>path.resolve(__dirname,f);
const read=f=>fs.readFileSync(abs(f),'utf8');
const game='../../../prototypes/d-albuquerque/game/';
const files={ridge:'ridge',truck:'art/truck',freight:'art/freight',wheel:'art/wheel',front:'art/front'};
const pictures=Object.fromEntries(Object.entries(files).map(([id,f])=>[id,'data:image/webp;base64,'+
  fs.readFileSync(abs(game+f+'.webp'),'base64')]));
const profile=JSON.parse(read('../../../wind/profiles/albuquerque.json'));
const script=(body,module=false)=>'<script'+(module?' type="module"':'')+'>'+body.replace(/<\/script/gi,'<\\/script')+'</script>';
const local=files=>files.map(f=>script(read(f+'.js')));
const scripts=[script('const studioData='+JSON.stringify({pictures,profile})+';'),
  ...local(['../../../src/state','../../../src/physics/constants','../../../src/physics/atmosphere','../../../src/physics/balloon',game+'wind',game+'tuning',game+'level','tuning']),
  // Höhere Rasterauflösung der Stoffbahnen nur im Einzeldatei-Export.
  script('Object.assign(HB.abq.tune.envelope3d,{pixels:TakeSettings.fabricPixels,panels:TakeSettings.gores});'),
  ...local([game+'envelope','wind/model','lift/launch','direction/cuts','art/draw','art/material','art/strap','art/bed','art/cylinder','art/field','direction/render','sound/foley','start']),
  script(read('../../../wind/index.js')+'\nlaunchOpening(createWindField);',true)];
const output=path.resolve(process.argv[2]||abs(game+'../dist/Start-09.html'));
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,read('start.html').replace('<!--SCRIPTS-->',()=>scripts.join('\n')));
console.log(output);
