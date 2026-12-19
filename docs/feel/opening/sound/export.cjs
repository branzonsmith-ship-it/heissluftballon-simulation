// Nur für die Entwicklung. Der Spielbau kennt weder die Albumauswahl noch deren Links.
const fs=require('node:fs'),path=require('node:path');
const player=require('../pass/build.cjs');
const {places,plan,cueAt,url}=require('./album.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const parts=player('PRIVATEAUDIOBYTES').split('PRIVATEAUDIOBYTES');
if(parts.length!==2)throw Error('Tonspur nicht eindeutig.');
const data={
  places,plan:plan.map(t=>({...t,url:url(t)})),
  first:cueAt('albuquerque','lift').number,plain:player(),parts
};
const html=read('export.html').replace('/*DATA*/',()=>JSON.stringify(data).replace(/</g,'\\u003c'))
  .replace(/__PLATE_(mesas|flanke)__/g,(_,name)=>'data:image/webp;base64,'+
    fs.readFileSync(path.join(__dirname,'../art',name+'.webp'),'base64'));
const dest=path.resolve(process.argv[2]||'dist/Tonspur.html');
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html);
console.log(dest);
