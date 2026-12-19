// Standalone im Browser ohne Netzwerk. Echte Maus-, Tastatur- und Touchereignisse.
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--mute-audio']});
 try{
 for(const [w,h,reduced] of [[1280,800,false],[390,844,false],[844,390,true]]){
   const page=await browser.newPage({offline:true,viewport:{width:w,height:h},hasTouch:w!==1280,
     reducedMotion:reduced?'reduce':'no-preference'});
   const errors=[],net=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   page.on('request',req=>{if(/^https?:/.test(req.url()))net.push(req.url())});
   page.setDefaultTimeout(20000);
   const get=s=>page.locator(s),key=k=>page.keyboard.press(k),click=s=>w===1280?get(s).click():get(s).tap();
   const wait=phase=>get('main[data-shot="'+phase+'"]').waitFor();
   async function shot(key){
     if(!process.env.PRINT_FRAMES||reduced)return;
     const jpg=await page.screenshot({type:'jpeg',quality:80,fullPage:true});
     for(const chunk of jpg.toString('base64').match(/.{1,4096}/g))console.log('frame-'+key+w+' '+chunk);
   }
   async function layout(){
     const rects=await page.evaluate(()=>[...document.querySelectorAll('header button,footer>*:not([hidden]),canvas')].filter(e=>e.offsetWidth).map(e=>{
       const b=e.getBoundingClientRect();return [e.id||e.textContent,b.x,b.y,b.right,b.bottom];
     }));
     for(const [id,x,y,right,bottom] of rects)assert(x>=-.5&&y>=-.5&&right<=w+.5&&bottom<=h+.5,'Außerhalb '+id+' '+JSON.stringify(rects));
     for(const [i,[id,x,y,r,b]] of rects.entries())for(const [other,a,c,u,v] of rects.slice(i+1)){
       assert(r<=a+1||u<=x+1||b<=c+1||v<=y+1,'Überlappung '+id+' '+other+' '+JSON.stringify(rects));
     }
   }
   await page.goto(pathToFileURL(path.resolve(process.argv[2])).href);await wait('inside');
   await layout();await shot('inside');
   await click('#verb');await wait('wide');await wait('lifted');await layout();await shot('wide');
   await key('r');await wait('inside');await key('p');await wait('ridge');
   await key('ArrowRight');await key('h');assert(await get('header').isHidden());await key('h');
   await click('[data-tab=sonde]');await wait('fill');await layout();await shot('ready');
   await click('#about');assert.match(await get('#population').textContent(),/173,7/);
   await click('#about');await get('#helium').focus();await key('Home');await click('#verb');await wait('ground');await layout();
   await click('#verb');await wait('fill');
   for(let i=0;i<35;i++)await key('ArrowRight');
   assert.equal(await get('#helium').inputValue(),'1.5');
   await click('#verb');await wait('ascent');await layout();
   if(w!==844){
     await page.waitForFunction(()=>document.querySelector('#alt').textContent.startsWith('29,'));
     await shot('aloft');await wait('burst');
     await get('#verb').waitFor();
     assert.match(await get('#note').textContent(),/33 km gemessen/);await layout();
     await click('#about');assert.match(await get('#population').textContent(),/1,7 /);
     await shot('sample');await click('#about');
     await click('#verb');await wait('fill');
   }else{await click('#again');await wait('fill')}
   await key('s');await wait('inside');assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
   console.log('OK',w,h,{reduced});await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
