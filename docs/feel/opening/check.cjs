// Prüfung der exportierten Einzeldatei. Chromium startet ohne Netz und ohne Systemton.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const file=pathToFileURL(path.resolve(process.argv[2])).href;
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--mute-audio']});
 try{
 for(const [w,h] of [[1280,920],[390,844]]){
   const page=await browser.newPage({viewport:{width:w,height:h},offline:true,hasTouch:w<500});
   const errors=[],net=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   page.on('request',req=>{if(/^https?:/.test(req.url()))net.push(req.url())});
   page.setDefaultTimeout(7500);
   const get=s=>page.locator(s);
   async function shot(key){
     if(!process.env.PRINT_FRAMES)return;
     const jpg=await page.screenshot({type:'jpeg',quality:74,fullPage:true});
     for(const chunk of jpg.toString('base64').match(/.{1,4096}/g))console.log('frame-'+key+' '+chunk);
   }
   await page.goto(file);
   await get('#play:enabled').waitFor();
   const tab=j=>get('#tabs button').nth(j).click();
   const mark=j=>get('#marks button').nth(j).click();
   const read=()=>get('#reading').textContent();
   async function width(){
     const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     assert(overflow<=1,'Überbreite '+overflow+' px');
   }
   await shot('start'+w);await mark(3);await width();await shot('flanke'+w);
   const old=await get('#clock').textContent();
   const stage=()=>get('canvas').evaluate(el=>el.toDataURL('image/jpeg',.25));
   const a=await stage();await tab(1);assert.equal(await get('#clock').textContent(),old);assert.equal(await stage(),a);
   assert.equal(await get('[data-id=B]').count(),0);
   await get('[data-id="A"]').click();assert.equal(await stage(),a);
   await get('#review summary').click();await get('#votes select').first().selectOption({index:1});
   await width();await tab(2);await mark(3);assert.match(await read(),/Höhe 0,00/);
   await get('#loads button').nth(1).click();await mark(3);assert.match(await read(),/Höhe 2,18/);
   await get('#loads button').first().click();await mark(5);assert.match(await read(),/28,90/);
   await width();await shot('lift'+w);
   await get('#pulse').selectOption('1.5');await mark(5);
   await tab(3);await mark(1);assert.match(await read(),/Band –/);
   await get('#second').uncheck();await mark(3);assert.match(await read(),/119 m/);await mark(5);await width();
   await tab(4);await get('#mute').click();await mark(4);await get('#play').click();
   await page.waitForFunction(()=>document.querySelector('#reading').textContent==='Stille');await get('#play').click();
   await width();await get('#plain').click();await get('#restore').click();
   await get('#note').click();await get('#feedback').fill('Tonprobe');
   await tab(2);await tab(4);assert.equal(await get('#feedback').inputValue(),'Tonprobe');
   await get('#copy').click();assert.match(await get('#text').inputValue(),/Tonprobe/);
   await page.reload();await get('#play:enabled').waitFor();assert.equal(await get('#tabs button').nth(4).getAttribute('aria-pressed'),'true');await tab(1);
   assert.match(await get('#votes select').first().inputValue(),/Behalten/);
   assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
   console.log(w,'px · fünf Sitzungen, Flanke, Ton, Notiz, Freigabe und Offlinebetrieb geprüft');
   for(const session of ['direction','art','lift','wind','sound']){await page.goto(file+'#'+session);await page.waitForFunction(s=>document.querySelector('#source').href.endsWith('/'+s+'/SESSION.md'),session);} assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
