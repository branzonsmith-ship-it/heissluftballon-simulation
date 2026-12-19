// Echte Offline-Dateien in Chromium. Die Messung existiert nur in Playwright.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const player=require('../pass/build.cjs');
const {plan,url}=require('./album.cjs');
function wav(){
 // 12 Sekunden Stille. An der Dauer von allen kurzen Geräuschen unterscheidbar.
 const size=12*8000*2,b=Buffer.alloc(44+size);
 b.write('RIFF');b.writeUInt32LE(size+36,4);b.write('WAVEfmt ',8);
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
 b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);
 b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(size,40);return b;
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--mute-audio']});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'flug-ton-'));
 try{
   const ctx=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1120,height:735}});
   ctx.setDefaultTimeout(12000);
   const failures=[];
   ctx.on('page',p=>p.on('pageerror',e=>failures.push(e.message)));
   ctx.on('request',req=>{if(/^https?:/.test(req.url()))failures.push(req.url())});
   const dev=await ctx.newPage();
   await dev.goto(pathToFileURL(path.resolve(process.argv[2])).href);
   const input=dev.locator('#file');
   const track=(name,buffer)=>({name,mimeType:'audio/wav',buffer});
   const setAudio=buffer=>input.setInputFiles(track('07 Another Green World.wav',buffer));
   const links=await dev.locator('#list a').evaluateAll(all=>all.map(a=>a.href));
   assert.deepEqual(links,plan.map(url));
   const [plain]=await Promise.all([ctx.waitForEvent('page'),dev.locator('#try').click()]);
   await plain.locator('main[data-phase=ready]').waitFor();
   assert.equal(await plain.evaluate(()=>typeof flightScore),'undefined');
   await plain.close();
   const finale=wav();finale[100]=17;
   await input.setInputFiles(track('Brian Eno - Another Green World - 05 The Big Ship.wav',finale));
   await dev.locator('#final button').waitFor();
   assert(await dev.locator('#save').isHidden());
   await setAudio(Buffer.from('kein Ton'));
   await dev.locator('output').filter({hasText:'nicht abspielen'}).waitFor();
   assert(await dev.locator('#save').isHidden());
   const audio=wav();
   await input.setInputFiles(plan.map(t=>track(t.number+' '+t.title.replace('/','-')+' (2004 Remaster).wav',
     t.number===7?audio:finale)));
   await dev.locator('#save').waitFor();
   assert.equal(await dev.locator('#list button:visible').count(),14);
   await dev.locator('#final button').click();
   await dev.waitForFunction(()=>!document.querySelector('audio').paused);
   assert.equal(await dev.locator('#playing').textContent(),'The Big Ship');
   for(const width of [320,390,1440]){
     await dev.setViewportSize({width,height:800});
     assert(await dev.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Überbreite bei '+width);
   }
   const [preview]=await Promise.all([ctx.waitForEvent('page'),dev.locator('#try').click()]);
   await preview.locator('main[data-phase=ready]').waitFor();await preview.close();
   const [download]=await Promise.all([dev.waitForEvent('download'),dev.locator('#save').click()]);
   const dest=path.join(dir,download.suggestedFilename());await download.saveAs(dest);
   const html=fs.readFileSync(dest,'utf8');
   assert(html===player(audio.toString('base64')),'Spiel und Export weichen ab');
   assert(!/The Big Ship|Another Green World|youtube\.com|FileReader|<input\b|\bEntwicklung\b/.test(html));
   await dev.close();
   const page=await ctx.newPage();
   await page.addInitScript(()=>{
     const start=AudioBufferSourceNode.prototype.start;
     const connect=AudioBufferSourceNode.prototype.connect;
     window.takes=[];
     AudioBufferSourceNode.prototype.connect=function(node,...args){
       if(this.buffer?.duration>10)window.trackGain=node.gain;
       return connect.call(this,node,...args);
     };
     AudioBufferSourceNode.prototype.start=function(...args){
       if(this.buffer?.duration>10){window.takes.push([this.loop,document.querySelector('main').dataset.view]);window.ac=this.context}
       return start.apply(this,args);
     };
   });
   const play=()=>page.goto(pathToFileURL(dest).href);
   const count=()=>page.evaluate(()=>window.takes.length);
   const key=s=>page.keyboard.press(s);
   await play();await page.locator('#heat').click();
   await page.locator('main[data-view=field]').waitFor();
   assert.equal(await count(),0);
   await page.waitForFunction(()=>window.takes.length===1);
   assert.deepEqual(await page.evaluate(()=>window.takes),[[false,'field']]);
   await page.waitForFunction(()=>window.trackGain.value>0.01);
   await key('m');await page.waitForFunction(()=>window.trackGain.value<0.001);
   await key('m');await page.waitForFunction(()=>window.trackGain.value>0.01);
   const visibility=async hidden=>{
     await page.evaluate(h=>{
       Object.defineProperty(document,'hidden',{value:h,configurable:true});
       document.dispatchEvent(new Event('visibilitychange'));
     },hidden);
     await page.waitForFunction(expected=>window.ac.state===expected,hidden?'suspended':'running');
   };
   await visibility(true);await visibility(false);
   for(let j=0;j<40;j++)await key('r');
   await key('ArrowUp');
   await page.locator('main[data-view=field]').waitFor();
   await page.waitForFunction(()=>document.querySelector('#note').textContent.includes('steigt'));
   assert.equal(await count(),1);
   await page.reload();await page.locator('#mute').click();await key('ArrowUp');
   await page.locator('main[data-view=field]').waitFor();
   await page.waitForFunction(()=>document.querySelector('#note').textContent.includes('steigt'));
   assert.equal(await count(),0);
   await key('m');await page.waitForFunction(()=>window.takes.length===1);
   assert.deepEqual(failures,[]);
   console.log('Offline-Export, Probeflug, Dateigrenze, Tonbeginn, 40 Neustarts und Stummschaltung vor und nach dem Abheben geprüft.');
 }finally{await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exitCode=1});
