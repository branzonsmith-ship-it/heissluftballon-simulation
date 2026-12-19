// Freigabeprobe, vom Spiel getrennt. Bestehende Bilder ohne Ausschnitt.
const fs=require('node:fs'),path=require('node:path');
const jobs=require('./jobs.json');
const [output='Auswahl-10.html',directory]=process.argv.slice(2);
const inventory=directory?fs.readdirSync(directory):[];
const available=process.argv.includes('--available');
const pictures=jobs.flatMap(([group,title,job,ratio])=>Array.from({length:4},(_,i)=>{
 const id=group+(i+1),origin='https://www.midjourney.com/jobs/'+job+'?index='+i;
 let src='https://cdn.midjourney.com/'+job+'/0_'+i+'.jpeg';
 if(directory){
   const file=inventory.find(s=>s===id+'.webp'||s===id+'.jpeg'||s.endsWith(job+'_'+i+'.png'));
   if(!file&&available){console.warn('Ausgelassen',id);return null}
   if(!file)throw Error('Fehlende Aufnahme '+id);
   src='data:image/'+file.split('.').pop()+';base64,'+fs.readFileSync(path.join(directory,file),'base64');
 }
 return {id,title,ratio,src,origin};
})).filter(Boolean);
if(!pictures.length)throw Error("Keine Bilder");
fs.writeFileSync(output,fs.readFileSync(path.join(__dirname,'sheet.html'),'utf8').replace('16 Aufnahmen',pictures.length+' Aufnahmen').replace('/*PICTURES*/',()=>JSON.stringify(pictures)));
console.log(output,pictures.length);
