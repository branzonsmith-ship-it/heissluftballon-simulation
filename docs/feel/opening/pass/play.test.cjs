// Öffnet die ausgelieferte Datei offline. Eingaben an den echten Bedienelementen.
// Die Seitenzeit wird in 80-ms-Schritten geführt, ohne Zugriff auf den Flugzustand.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path');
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
   page.setDefaultTimeout(7500);
   const get=s=>page.locator(s),key=k=>page.keyboard.press(k),click=s=>w===1280?get(s).click():get(s).tap();
   const attr=n=>get('main').getAttribute('data-'+n);
   const title=()=>get('h1').textContent();
   const phase=async p=>assert.equal(await attr('phase'),p,await title()+' / '+(await get('#note').textContent()));
   async function shot(key){
     if(!process.env.PRINT_FRAMES)return;
     const jpg=await page.screenshot({type:'jpeg',quality:76,fullPage:true});
     for(const chunk of jpg.toString('base64').match(/.{1,4096}/g))console.log('frame11-'+key+w+' '+chunk);
   }
   async function layout(){
     const rects=await page.evaluate(()=>[...document.querySelectorAll('header,button')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility!=='hidden').map(e=>{
       const b=e.getBoundingClientRect();return [e.id||e.tagName,b.x,b.y,b.right,b.bottom];
     }));
     for(const [id,x,y,right,bottom] of rects)assert(x>=-.5&&y>=-.5&&right<=w+.5&&bottom<=h+.5,'Außerhalb '+id+' '+JSON.stringify(rects));
     for(const [i,[id,x,y,r,b]] of rects.entries())for(const [other,a,c,u,v] of rects.slice(i+1)){
       assert(r<=a+1||u<=x+1||b<=c+1||v<=y+1,'Überlappung '+id+' '+other+' '+JSON.stringify(rects));
     }
   }
   const run=async ms=>{while(ms>0){const n=Math.min(80,ms);await page.clock.fastForward(n);ms-=n}};
   await page.clock.install({time:new Date('2026-01-01T10:00:00Z')});
   await page.clock.pauseAt(new Date('2026-01-01T10:00:01Z'));
   await page.goto(pathToFileURL(path.resolve(process.argv[2])).href);
   await get('main[data-phase=ready]').waitFor();await layout();await shot('start');
   if(w===1280)await key('Space');else await click('#launch');
   await run(8200);await phase('flying');await layout();
   assert.equal(await attr('view'),'field');
   const before=await title();await click('#eye');assert(await get('#heat').isHidden());
   await run(3000);assert.notEqual(before,await title());await click('#eye');await layout();
   await shot('air');await run(800);
   if(w===1280)await key('ArrowUp');else await click('#heat');
   assert.equal(await get('#heat').getAttribute('aria-pressed'),'true');
   await run(240);if(!reduced)await shot('fire');
   await run(9650);await phase('flying');assert.equal(await attr('won'),'yes');await shot('pass');
   await run(5000);await phase('landed');assert.match(await get('#note').textContent(),/geschafft/);await layout();
   await click('#launch');assert.equal(await attr('view'),'field');
   await run(21800);await phase('landed');assert.equal(await attr('won'),'no');await layout();await shot('land');
   await key('r');await run(8000);await click('#heat');await run(6200);await phase('high');
   await layout();
   if(w===1280){
     await key('r');await run(8000);await key('Space');await run(1000);await key('ArrowDown');
     assert.equal(await get('#vent').getAttribute('aria-pressed'),'true');
     await run(14500);await phase('landed');assert.equal(await attr('won'),'yes');
     await key('r');await run(3200);await click('#again');assert.equal(await title(),'0 von 50 m');
     await click('#mute');assert.equal(await get('#mute').getAttribute('aria-pressed'),'true');
     await page.setViewportSize({width:320,height:568});await layout();
   }
   assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
   console.log('OK',w,h,{reduced});await page.close();
 }
 // Zusätzliche Fahrt mit der echten Browseruhr und nativem Bildtakt.
 const real=await browser.newPage({offline:true,viewport:{width:1024,height:640}});
 const errors=[];real.on('pageerror',e=>errors.push(e.message));
 await real.goto(pathToFileURL(path.resolve(process.argv[2])).href);
 await real.locator('#launch').click();
 await real.getByText(/^(1[5-9]|2[01]) von 50 m$/).waitFor({timeout:35000});
 await real.keyboard.press('ArrowUp');
 await real.locator('main[data-won="yes"]').waitFor({timeout:35000});
 assert.deepEqual(errors,[]);
 console.log('OK, Echtzeit im Browser bis zur 50-m-Marke.');
 await real.close();
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
