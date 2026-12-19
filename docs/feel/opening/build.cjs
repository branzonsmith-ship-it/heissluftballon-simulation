// Bindet nur lokale Vorlagen ein. Kein Zugriff aufs Netz beim Abspielen.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../..');
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8');
const game='../../../prototypes/d-albuquerque/game/';
const files={ridge:'ridge',freight:'art/freight',truck:'art/truck',wheel:'art/wheel',front:'art/front'};
const pictures=Object.fromEntries(Object.entries(files).map(([id,f])=>[id,'data:image/webp;base64,'+
  fs.readFileSync(path.resolve(__dirname,game+f+'.webp'),'base64')]));
const names=['direction','art','lift','wind','sound'];
const briefs=names.map(n=>read(n+'/SESSION.md'));
const sources=['../../../src/state','../../../src/physics/constants','../../../src/physics/atmosphere','../../../src/physics/balloon',game+'wind',game+'tuning',game+'level','direction/beats','lift/model','wind/model','sound/study','tuning',
  'art/draw','direction/shot','lift/view','lift/flight','wind/view','frame','studio'];
const wrap=(body,module=false)=>'<script'+(module?' type="module"':'')+'>'+body.replace(/<\/script/gi,'<\\/script')+'</script>';
const scripts=[wrap('const studioData='+JSON.stringify({pictures,names,briefs,profile:JSON.parse(read('../../../wind/profiles/albuquerque.json'))})+';'),
  ...sources.map(f=>wrap(read(f+'.js'))),wrap(read('../../../wind/index.js')+'\nlaunchStudio(createWindField);',true)];
const output=path.resolve(process.argv[2]||path.join(root,'prototypes/d-albuquerque/dist/Regie-08.html'));
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,read('studio.html').replace('<!--SCRIPTS-->',()=>scripts.join('\n')));
console.log(output);
