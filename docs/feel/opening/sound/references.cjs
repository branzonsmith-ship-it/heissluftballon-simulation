// Nur für lokale Arbeitskopien. Kein Aufruf aus dem Spiel oder aus einem Build.
// Die ausdrücklich ausgewählten Referenzen landen ausschließlich unter dist/.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {plan,cueAt,url}=require('./album.cjs');
const player=require('../pass/build.cjs');
const root=path.resolve(__dirname,'../../../../dist/tonspur');
const filename=t=>String(t.number).padStart(2,'0')+' '+t.title.replace('/',' - ')+'.m4a';
function prepare(directory,download){
 const recordings=path.join(directory,'album');
 const first=cueAt('albuquerque','lift');
 const missing=[];
 fs.mkdirSync(recordings,{recursive:true});
 // Ein erneuter Lauf ergänzt nur Lücken. Die Kopie für den Tiefflug entsteht unabhängig vom Rest.
 for(const t of plan){
   const file=path.join(recordings,filename(t));
   try{
     if(!fs.existsSync(file))download(t,file);
     if(!fs.statSync(file).size)throw Error('Leere Aufnahme');
     if(t.number===first.number){
       const single=player(fs.readFileSync(file,'base64'));
       fs.writeFileSync(path.join(directory,'Flug.html'),single);
     }
   }catch(err){
     if(err.code==='ENOENT'&&err.syscall?.startsWith('spawn'))throw err;
     missing.push(t.title);
   }
 }
 return missing;
}
function getRecording(t,file){
 execFileSync('yt-dlp',['--ignore-config','--no-playlist','--no-overwrites',
   '--abort-on-unavailable-fragments','-f','bestaudio[ext=m4a]','-o',file,'--',url(t)],{stdio:'inherit'});
}
module.exports={prepare,filename};
if(require.main===module){
 if(process.argv[2]!=='--yt-dlp'){
   console.log('Lokaler Abruf der 14 Referenzen mit: node '+path.basename(__filename)+' --yt-dlp');
 }else{
   try{
     execFileSync('yt-dlp',['--ignore-config','--version'],{stdio:'inherit'});
     const missing=prepare(root,getRecording);
     if(missing.length){console.error('Fehlende Aufnahmen:',missing.join(', '));process.exitCode=1}
     console.log('Arbeitsordner:',root);
   }catch(err){
     console.error(err.code==='ENOENT'?'yt-dlp ist auf diesem Rechner nicht verfügbar.':err.message);
     process.exitCode=1;
   }
 }
}
