// Nur für die Entwicklung. Das Spiel ist die innere Vorlage, nie die umgebende Seite.
const fs=require('node:fs'),path=require('node:path');
const player=require('../pass/build.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const split='PRIVATEAUDIOBYTES';
const parts=player(split).split(split);
if(parts.length!==2)throw Error('Tonspur nicht eindeutig.');
const html=read('export.html').replace('/*PLAYER*/',()=>JSON.stringify(parts).replace(/</g,'\\u003c'))
  .replace(/__PLATE_(mesas|flanke)__/g,(_,name)=>'data:image/webp;base64,'+
    fs.readFileSync(path.join(__dirname,'../art',name+'.webp'),'base64'));
const dest=path.resolve(process.argv[2]||'dist/Tonspur.html');
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html);
console.log(dest);
