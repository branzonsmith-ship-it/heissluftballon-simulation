// End-to-End-Prüfung mit echten Zeiger-, Tastatur- und Touchereignissen im Offline-Browser.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--mute-audio']});
 try{
 for(const [w,h,reduce] of [[1280,800,false],[390,844,false],[844,390,true]]){
   const file=pathToFileURL(path.resolve(process.argv[2])).href;
   const page=await browser.newPage({viewport:{width:w,height:h},offline:true,hasTouch:w!==1280,
     reducedMotion:reduce?'reduce':'no-preference'});
   const errors=[],net=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   page.on('request',req=>{if(/^https?:/.test(req.url()))net.push(req.url())});
   page.setDefaultTimeout(10500);
   const get=s=>page.locator(s),key=k=>page.keyboard.press(k);
   async function shot(key){
     if(!process.env.PRINT_FRAMES||reduce)return;
     const jpg=await page.screenshot({type:'jpeg',quality:81,fullPage:true});
     for(const chunk of jpg.toString('base64').match(/.{1,4096}/g))console.log('frame-'+key+w+' '+chunk);
   }
   const wait=phase=>get('main[data-shot="'+phase+'"]').waitFor();
   const phrase=(sel,part)=>page.waitForFunction(([s,p])=>document.querySelector(s).textContent.includes(p),[sel,part]);
   async function layout(){
     const rects=await page.evaluate(()=>[...document.querySelectorAll('#controls>*:not([hidden]),canvas')].map(e=>{
       const b=e.getBoundingClientRect();return [e.id,b.x,b.y,b.right,b.bottom];
     }));
     for(const [id,x,y,right,bottom] of rects)assert(x>=-.5&&y>=-.5&&right<=w+.5&&bottom<=h+.5,'Außerhalb '+id+' '+JSON.stringify(rects));
     const buttons=rects.filter(([id])=>id!=='view');
     for(const [i,[id,x,y,r,b]] of buttons.entries())for(const [other,a,c,u,v] of buttons.slice(i+1)){
       assert(r<=a+1||u<=x+1||b<=c+1||v<=y+1,'Überlappung '+id+' '+other+' '+JSON.stringify(rects));
     }
   }
   await page.goto(file);await wait('strap');await layout();await shot('first');
   assert.equal(await get('#verb').textContent(),'Ballon verladen');
   if(w===1280)await get('#action').click();else await get('#action').tap();
   await wait('bed');await shot('rear');await layout();
   assert.ok(await get('#action').isHidden());
   const bounds=await get('#view').boundingBox();
   const xy=(x,y)=>[bounds.x+bounds.width*x/1600,bounds.y+bounds.height*y/800];
   if(w===1280){
     await page.mouse.move(...xy(374,454));await page.mouse.down();await page.mouse.move(...xy(605,330));await key('Escape');await page.mouse.up();
     assert.ok(await get('#action').isHidden());
     await page.mouse.move(...xy(374,454));await page.mouse.down();await page.mouse.move(...xy(662,300),{steps:6});await shot('drag');await page.mouse.up();
   }else await page.touchscreen.tap(...xy(375,440));
   await phrase('#label','520 kg');await layout();
   await page.waitForTimeout(250);await shot('packed');
   await get('#action').click();
   if(!reduce){await wait('drive');await shot('road')}
   await wait('field');await layout();await shot('ground');
   assert.equal(await get('#weight').textContent(),'520 kg');
   await get('#action').click();await phrase('#verb','Heizt');await shot('fire');
   await phrase('#verb','Wiederholen');await layout();await shot('after');
   await key('h');await get('#controls').waitFor({state:'hidden'});await key('h');
   await get('#again').click();await wait('bed');await key('2');await phrase('#label','545 kg');
   await get('#action').click();await wait('field');assert.equal(await get('#weight').textContent(),'545 kg');
   await key('Space');await phrase('#verb','Heizt');await phrase('#verb','Ein Heizstoß');await layout();
   assert.equal(await get('#view').getAttribute('aria-label'),'Der Korb ruht auf dem Boden.');
   await key('Space');await phrase('#verb','Wiederholen');
   await key('r');await wait('strap');await key('Space');await wait('bed');
   assert.ok(await get('#action').isHidden());assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
   console.log(w,h,'px · beide Lasten, Rückkehr, Luftspalt, Tastatur, Einzeldatei, Bedienelemente im Bild');
   await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
