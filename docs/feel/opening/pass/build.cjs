// Eine Datei für file://, keine Server-Abhängigkeiten.
const fs=require('node:fs'),path=require('node:path');
const abs=f=>path.resolve(__dirname,f);
const read=f=>fs.readFileSync(abs(f),'utf8');
const root='../../../../',game=root+'prototypes/d-albuquerque/game/';
const pictures=Object.fromEntries(['mesas','flanke'].map(id=>[id,'data:image/webp;base64,'+
  fs.readFileSync(abs('../art/'+id+'.webp'),'base64')]));
const profile=JSON.parse(read(root+'wind/profiles/albuquerque.json'));
const script=(body,module=false)=>'<script'+(module?' type="module"':'')+'>'+body.replace(/<\/script/gi,'<\\/script')+'</script>';
const local=files=>files.map(f=>script(read(f+'.js')));
// Der normale Export kennt weder eine Dateiauswahl noch einen Musikpfad.
function player(music=''){
 if(music&&!/^[A-Za-z0-9+/]+={0,2}$/.test(music))throw Error('Ungültige Audiodaten.');
 const scripts=[script('const studioData='+JSON.stringify({pictures,profile})+';'),
  ...local([root+'src/state',root+'src/physics/constants',root+'src/physics/atmosphere','../tuning','../air/column','../air/site']),
  ...local([root+'src/physics/balloon',game+'wind',game+'tuning',game+'level']),
  script('Object.assign(HB.abq.tune.envelope3d,{pixels:TakeSettings.fabricPixels,panels:TakeSettings.gores});'),
  ...local([game+'envelope','../art/material','../art/cloth','../art/lift','../sound/foley','flight','view','graph','play']),
  ...(music?local(['../sound/score']):[]),
  script(read(root+'wind/index.js')+'\nplayPass(createWindField'+
    (music?',flightScore("'+music+'",PassSettings.music)':'')+');',true)];
 return read('index.html').replace('<!--SCRIPTS-->',()=>scripts.join('\n'));
}
module.exports=player;
if(require.main===module){
 const output=path.resolve(process.argv[2]||'Abheben-12.html');
 fs.mkdirSync(path.dirname(output),{recursive:true});
 fs.writeFileSync(output,player());
 console.log(output);
}
