// Standalone. Nur diese HTML-Datei erhält den Höhenbezug von KABQ.
const fs=require('node:fs'),path=require('node:path');
const abs=f=>path.resolve(__dirname,f);
const read=f=>fs.readFileSync(abs(f),'utf8');
const game='../../../prototypes/d-albuquerque/game/';
const pictures=Object.fromEntries(['mesas','flanke'].map(id=>[id,'data:image/webp;base64,'+
  fs.readFileSync(abs('art/'+id+'.webp'),'base64')]));
const profile=JSON.parse(read('../../../wind/profiles/albuquerque.json'));
const script=(body,module=false)=>'<script'+(module?' type="module"':'')+'>'+body.replace(/<\/script/gi,'<\\/script')+'</script>';
const local=files=>files.map(f=>script(read(f+'.js')));
const scripts=[script('const studioData='+JSON.stringify({pictures,profile})+';'),
  ...local(['../../../src/state','../../../src/physics/constants','../../../src/physics/atmosphere','tuning','air/column','air/sonde','air/site']),
  ...local(['../../../src/physics/balloon',game+'wind',game+'tuning',game+'level']),
  script('Object.assign(HB.abq.tune.envelope3d,{pixels:TakeSettings.fabricPixels,panels:TakeSettings.gores});'),
  ...local([game+'envelope','lift/launch','art/material','art/range','art/cloth','art/lift','sound/foley','air/view','rise']),
  script(read('../../../wind/index.js')+'\nlaunchTen(createWindField);',true)];
const output=path.resolve(process.argv[2]||'Abheben-10.html');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,read('rise.html').replace('<!--SCRIPTS-->',()=>scripts.join('\n')));
console.log(output);
