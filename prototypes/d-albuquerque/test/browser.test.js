// Browserprüfung mit echten Tasten bzw. Touch-Ereignissen. Kein Zugriff auf den Flugzustand.
// Vorher tools/bundle.js ausführen. Playwright und Chromium werden nur im Test benötigt.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

async function round(browser,touch,url) {
  const size=url?{width:960,height:540}:touch?{width:390,height:844}:{width:1280,height:720};
  const page=await browser.newPage({viewport:size,hasTouch:touch});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>{if(/^https?:/.test(req.url()) && (!url||new URL(req.url()).origin!==new URL(url).origin))errors.push(req.url());});
  await page.clock.install({time:new Date('2026-03-20T07:00:00Z')});
  await page.clock.pauseAt(new Date('2026-03-20T07:00:01Z'));
  const entry=touch?'../dist/d-albuquerque.html':'../index.html';
  page.on('response',resp=>{if(resp.status()>=400)errors.push(resp.url());});
  await page.goto(url||pathToFileURL(path.resolve(__dirname,entry)).href);
  if(url) {
    await page.evaluate(async()=>{
      await import('./game/modules.mjs');
      if(!await HB.abq.online)throw Error('Bildplatten fehlen');
      if(!HB.abq.createWindField(HB.abq.level.windProfile).real)throw Error('Windfeld fehlt');
      // Rechner ohne GPU zeichnen nur Stichproben der teuren Bildplatten.
      // Steuerung, Simulation, Kamera und alle Schaltflächen laufen mit voller Bildrate.
      const V=HB.abq.view,H=HB.abq.hud,draw=V.draw,hud=H.draw;
      let frame=0,paint=true;
      V.draw=(...args)=>{
        paint=frame<6 || frame%12===0 || document.querySelector('.cue') || !document.querySelector('#result').hidden;
        frame++;
        if(paint)draw(...args);
      };
      H.draw=(...args)=>{if(paint)hud(...args);};
    });
  }
  const wait=async n=>{for(let i=0;i<n;i++)await page.clock.fastForward(40);};
  const button=async (id,key)=>{
    if(!touch)return page.keyboard.press(key);
    const box=await page.locator('#b-'+id).boundingBox();
    assert.ok(box && box.x>=0 && box.x+box.width<=size.width && box.y+box.height<=size.height,id);
    await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  };
  const save=async name=>{
    const label=name+(url?'-online':touch?'-touch':'-keys');
    await page.screenshot({path:path.resolve(__dirname,'../dist/',label+'.jpg'),quality:83});
  };
  await wait(25);
  await save('scout');
  await button('go','Space');
  await wait(5);
  assert.ok(await page.locator('#b-burn.on').count(),'Zündung');
  await save('flame');
  // Nur sichtbare Knöpfe lesen. Eine gute halbe Sekunde nach dem Signal reagieren.
  let elapsed=5, keys=[];
  while(elapsed<2250) {
    await wait(3); elapsed+=3;
    const hint=await page.evaluate(()=>document.querySelector('#pad .cue')?.id || (!document.querySelector('#result').hidden?'end':null));
    if(hint==='end')break;
    if(!hint)continue;
    const id=hint.slice(2);
    await wait(12); elapsed+=12;
    if(!keys.length)await save('aim');
    await button(id,{marker:'m',burn:'Space',vent:'ArrowDown'}[id]);
    keys.push(id);
    if(id==='vent') {
      await wait(2);elapsed+=2;
      assert.ok(await page.locator('#b-vent.on').count(),'Dosiertes Ventil');
    }
  }
  assert.deepEqual(errors,[]);
  await save('landing');
  const result=await page.locator('#result').innerText();
  console.log(url?'Server':touch?'Touch':'Tastatur',elapsed/25,keys,JSON.stringify(result));
  assert.deepEqual(keys,['marker','burn','vent','burn']);
  assert.equal((result.match(/★/g)||[]).length,3);
  assert.ok(elapsed>=1500 && elapsed<2250);
  await button('again','r');
  await wait(2);
  assert.ok(await page.locator('#scout').isVisible());
  assert.equal(await page.locator('#headline').textContent(),'');
  assert.equal(await page.locator('.cue').count(),0);
  await button('go','Space');
  await wait(35);
  await button('bag','s');
  await wait(1);
  assert.equal(await page.locator('#bags').textContent(),'Sack ×2');
  await button('restart','r'); await wait(1);
  assert.equal(await page.locator('#bags').textContent(),'Sack ×3');
  assert.ok(await page.locator('#scout').isVisible());
  if(!touch && !url) {
    // Frühes Ablassen ergibt einen harten Aufprall. Neustart noch vor der Ergebniskarte.
    await button('go','Space');await wait(150);
    await page.keyboard.down('ArrowDown');await wait(150);await page.keyboard.up('ArrowDown');
    assert.equal(await page.locator('#headline').textContent(),'Rums!');
    await save('bump');
    await page.keyboard.press('r'); await wait(50);
    assert.ok(await page.locator('#scout').isVisible());
    assert.equal(await page.locator('#headline').textContent(),'');
    assert.ok(await page.locator('#result').isHidden());
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
  try {
    if(process.env.URL)await round(browser,false,process.env.URL);
    else { await round(browser,false); await round(browser,true); }
  }
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
