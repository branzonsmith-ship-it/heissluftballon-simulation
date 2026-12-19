// Öffnet die ausgelieferte Datei offline. Eingaben an den echten Bedienelementen.
// Die Seitenzeit wird in 100-ms-Schritten geführt, ohne Zugriff auf den Flugzustand.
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
   const title=()=>get('#title').textContent();
   const phase=async p=>assert.equal(await attr('phase'),p,await title()+' / '+(await get('#note').textContent()));
   async function shot(key){
     if(!process.env.PRINT_FRAMES||key==='start')return;
     const jpg=await page.screenshot({type:'jpeg',quality:65,fullPage:true});
     for(const chunk of jpg.toString('base64').match(/.{1,4096}/g))console.log('frame12-'+key+w+' '+chunk);
   }
   async function layout(){
     const rects=await page.evaluate(()=>[...document.querySelectorAll('header,button,#plot')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility!=='hidden').map(e=>{
       const b=e.getBoundingClientRect();return [e.id||e.tagName,b.x,b.y,b.right,b.bottom];
     }));
     for(const [id,x,y,right,bottom] of rects)assert(x>=-.5&&y>=-.5&&right<=w+.5&&bottom<=h+.5,'Außerhalb '+id+' '+JSON.stringify(rects));
     for(const [i,[id,x,y,r,b]] of rects.entries())for(const [other,a,c,u,v] of rects.slice(i+1)){
       assert(r<=a+1||u<=x+1||b<=c+1||v<=y+1,'Überlappung '+id+' '+other+' '+JSON.stringify(rects));
     }
   }
   const run=async ms=>{while(ms>0){const n=Math.min(100,ms);await page.clock.fastForward(n);ms-=n}};
   await page.clock.install({time:new Date('2026-01-01T10:00:00Z')});
   await page.clock.pauseAt(new Date('2026-01-01T10:00:01Z'));
   await page.goto(pathToFileURL(path.resolve(process.argv[2])).href);
   await get('main[data-phase=ready]').waitFor();await layout();await shot('start');
   const active=async id=>await get('#'+id).getAttribute('aria-pressed')==='true';
   const ready=async()=>{
     await key('r');await phase('ready');assert.equal(await title(),'Abheben');
     if(w===1280)await key('Space');else await click('#heat');
   };
   const value=async()=>Number(await get('#plot').getAttribute('aria-valuenow'));
   await ready();await phase('live');assert(await active('heat'));
   await run(200);await click('#vent');assert(await active('vent')&&!await active('heat'));
   await run(100);await click('#heat');assert(await active('heat')&&!await active('vent'));
   await run(800);await key('ArrowUp');await run(500);assert(await active('heat'));
   await ready();await run(6000);await phase('live');
   assert.equal(await attr('view'),'field');assert(await get('#plot').isVisible());
   await layout();if(w===1280)await shot('coast');
   const coast=await title();
   await click('#eye');assert(await get('#heat').isHidden()&&await get('#plot').isHidden());
   await run(2200);assert.notEqual(coast,await title());await click('#eye');
   const box=await get('#plot').boundingBox(),y=box.y+box.height*.52;
   const x=f=>box.x+box.width*f;
   await page.mouse.move(x(.30),y);await page.mouse.down();
   assert.equal(await attr('editing'),'true');
   const frozen=await title(),left=await value();
   await page.mouse.move(x(.48),y,{steps:4});await run(2400);
   assert.equal(await title(),frozen);assert(await value()>left);
   await page.mouse.move(x(.98),y);assert.equal(await attr('plan'),'false');
   assert.match(await get('#plan').textContent(),/Vorher/);
   await page.mouse.move(x(.35),y);await page.mouse.up();
   assert.equal(await attr('editing'),'false');assert.equal(await attr('plan'),'true');
   await layout();await shot('plan');
   const when=await value();await run(900);assert(await value()<when);
   await click('#cancel');assert.equal(await attr('plan'),'false');
   await click('#pause');await run(100);assert(await active('pause'));
   assert.match(await get('#reason').textContent(),/520 kg/);await layout();
   if(w===1280)await shot('pause');
   const savedTemp=await title();
   await click('#eye');await run(2100);await click('#eye');
   assert(await active('pause'));assert.equal(await title(),savedTemp);
   await click('#plan');assert.equal(await attr('editing'),'true');
   const before=await value();await key('ArrowRight');assert.equal(await value(),before+1);
   await key('Escape');assert.equal(await attr('plan'),'false');
   if(w===1280)await page.mouse.click(x(.25),y);else await page.touchscreen.tap(x(.25),y);
   const delay=await value();assert(delay>0&&delay<10);
   await run(3000);assert.equal(delay,await value());
   await key('p');await run(1000*delay+200);
   assert(await active('heat'));assert.equal(await attr('plan'),'false');
   await run(1300);assert(!await active('heat'));
   await click('#mute');assert(await active('mute'));
   await run(2500);await phase('live');
   if(w===1280){
     await ready();await run(40320);await phase('rest');
     await layout();await shot('land');
     const result=await get('#note').textContent();
     assert.match(result,/1,1 s geheizt/);assert.match(result,/40,3 s/);
     await page.mouse.move(x(.46),y);await page.mouse.down();
     assert.equal(await attr('editing'),'true');await phase('rest');
     assert.match(await get('#note').textContent(),/steigt noch/);
     await shot('replay');await run(1300);
     await page.mouse.up();assert.equal(await get('#note').textContent(),result);
     assert.equal(await get('#plot').getAttribute('aria-valuetext'),'Aufgesetzt');
     await click('#plan');await key('ArrowLeft');await key('Escape');
     assert.equal(await get('#note').textContent(),result);
     assert.equal(await attr('plan'),'false');
     await key('ArrowUp');await run(1300);await phase('rest');
     assert.equal(await attr('view'),'field');
     await key('ArrowUp');await run(1200);await key('ArrowUp');await run(4800);
     await phase('live');assert.match(await get('#note').textContent(),/steigt/);
     await get('#plot').focus();await key('ArrowRight');await key('Enter');
     assert.equal(await attr('plan'),'true');
     await key('Delete');assert.equal(await attr('plan'),'false');
     for(const [width,height] of [[320,568],[768,1024],[568,320],[1366,768]]){
       await page.setViewportSize({width,height});
       const fits=await page.evaluate(()=>{
         const f=document.querySelector('figure').getBoundingClientRect();
         const b=document.querySelector('footer').getBoundingClientRect();
         return f.left>=0&&f.bottom<=innerHeight+1&&(f.left>=b.right||f.bottom<=b.top+1);
       });
       assert(fits,'Platz für Diagramm und Tasten bei '+width);
     }
     await page.setViewportSize({width:w,height:h});
     await ready();
     for(let i=0;i<5;i++){await run(1000);await key('ArrowUp')}
     await run(21400);await phase('live');await layout();
   }
   assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
   console.log('OK',w,h,{reduced});await page.close();
 }
 // In Echtzeit prüfen, dass ein kurzer Druck ohne weitere Eingabe tatsächlich abhebt.
 const real=await browser.newPage({offline:true,viewport:{width:1024,height:640}});
 const errors=[];real.on('pageerror',e=>errors.push(e.message));
 await real.goto(pathToFileURL(path.resolve(process.argv[2])).href);
 await real.locator('#heat').click();
 await real.waitForFunction(()=>document.querySelector('#note').textContent.includes('steigt'),null,{timeout:20000});
 await real.locator('#plan').click();await real.keyboard.press('Enter');
 await real.locator('main[data-plan=true][data-editing=false]').waitFor();
 assert.deepEqual(errors,[]);
 console.log('OK, Echtzeit im Browser bis zum geplanten zweiten Heizstoß.');
 await real.close();
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
