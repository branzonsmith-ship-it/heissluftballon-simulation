// Zwei Eingaben (2172 × 724 px). Das erste Bild liefert den ganzen Berg
// samt seiner Eigenschatten. Nur der verdeckte Fernblick wird ergänzt.
const sharp=require('sharp');
const path=require('node:path');
const W=2172,H=724,base=699;
const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(t){t=clamp(t);return t*t*(3-2*t)}
async function rgb(name){
 const {data,info}=await sharp(name).removeAlpha().raw().toBuffer({resolveWithObject:true});
 if(info.width!==W||info.height!==H||info.channels!==3)throw Error('Format 2172 × 724 RGB erwartet');
 return data;
}
function plate(name,w,top,pixel,alpha=true){
 const channels=alpha?4:3,height=base-top;
 const data=Buffer.alloc(w*height*channels);
 for(let y=top,d=0;y<base;y++)for(let x=0;x<w;x++){
   const [src,other,mix,opacity]=pixel(x,y);
   const p=(Math.min(y,H-1)*W+x)*3;
   for(let j=0;j<3;j++)data[d++]=Math.round(src[p+j]*(1-mix)+other[p+j]*mix);
   if(alpha)data[d++]=Math.round(opacity*255);
 }
 return sharp(data,{raw:{width:w,height,channels}})
   .webp({quality:94,alphaQuality:100,smartSubsample:true,effort:5})
   .toFile(path.join(__dirname,name+'.webp'));
}
(async()=>{
 const [photo,far]=await Promise.all(process.argv.slice(2).map(rgb));
 if(!far)throw Error('split.cjs original.png mesas.png');
 const crest=[];
 for(let x=0;x<W;x++){
   let y=330;
   // Warmer Fels vor kalterem Himmel, bis zum Einsetzen der Dunstzone.
   while(y<base){
     const p=3*(y*W+x);
     if(photo[p]-photo[p+2]>=35&&photo[p+1]<=180)break;
     y++;
   }
   if(x>1248)y=640.2+(x-1248)*.173;
   crest.push(y);
 }
 const lift=(x,y)=>smooth((y-crest[x]+32)/29)*(1-smooth((x-1300)/220));
 await plate('mesas',W,0,(x,y)=>[photo,far,lift(x,y),1],false);
 await plate('flanke',1620,370,(x,y)=>{
   const a=smooth((y-crest[x]+.9)/1.9)*(1-smooth((x-1380)/236));
   return [photo,photo,0,a];
 });
})().catch(err=>{console.error(err);process.exitCode=1});
