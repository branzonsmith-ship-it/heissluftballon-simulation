// Sichtet die schon vorhandenen Aufnahmen und prüft die Auswahl im exportierten Blatt.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const online=process.argv.includes('--source');
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
 try{
   const page=await browser.newPage({offline:!online,viewport:{width:1200,height:1200}});
   page.setDefaultTimeout(7500);
   const failures=[];
   page.on('pageerror',e=>failures.push(e.message));
   page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
   await page.goto(pathToFileURL(path.resolve(process.argv[2])).href,{waitUntil:'load',timeout:45000});
   const info=await page.locator('.pick img').evaluateAll(imgs=>imgs.map(im=>[im.alt,im.naturalWidth,im.naturalHeight]));
   console.log(info);assert.equal(info.length,Number(process.argv[3])||16);
   const second=info[4][0].split(' ').pop();
   await page.locator('.pick').nth(3).click();
   await page.locator('.zoom').nth(4).click();
   await page.keyboard.press('Space');await page.keyboard.press('ArrowRight');
   assert.ok((await page.locator('#info').textContent()).startsWith(info[5][0].split(' ').pop()));
   await page.keyboard.press('Escape');
   assert.equal(await page.locator('#codes').textContent(),'A4  '+second);
   await page.reload();assert.equal(await page.locator('#codes').textContent(),'A4  '+second);
   await page.locator('#clear').click();
   await page.setViewportSize({width:390,height:844});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.locator('.pick').last().click();
   assert.equal(await page.locator('#codes').textContent(),'D4');
   assert.deepEqual(failures,[]);
   assert(info.every(x=>x[1]>0),'Vorschaubild fehlt');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
