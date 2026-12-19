// Gleiche Tasten, gleiche Fenstergröße, gleiche Uhr. Optional zum Vergleich
// eine frühere, bereits gebaute Einzeldatei als zweites Argument übergeben.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=__dirname+'/../dist/vergleich';
fs.mkdirSync(out,{recursive:true});

async function play(browser,file,tag) {
  const page=await browser.newPage({viewport:{width:960,height:540},hasTouch:true});
  const failures=[];
  page.on('pageerror',err=>failures.push(err.message));
  page.on('request',req=>{if(/^https?:/.test(req.url()))failures.push(req.url());});
  await page.addInitScript(()=>{
    let tick,clock;
    window.requestAnimationFrame=f=>{ tick=f; };
    window.run=(ms)=>{
      clock??=performance.now();
      while(ms>0) {
        const d=Math.min(ms,40);
        window.paint=d===ms;
        tick(clock+=d);ms-=d;
      }
    };
  });
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(()=>window.HB?.abq?.profiles && Object.keys(HB.abq.tune.localPlates).every(k=>HB.abq.images[k]?.ready),null,{polling:100});
  await page.evaluate(()=>{
    const {view,hud,sim}=HB.abq;
    for(const layer of [view,hud]) {
      const draw=layer.draw;
      layer.draw=(...args)=>{if(window.paint)draw(...args);};
    }
    // Nur der alte Build würfelte die Flughöhe. Für den Vergleich fixieren.
    const make=sim.create;
    sim.create=level=>make(level,10000);
    const frame=sim.frame;
    sim.frame=(g,dt)=>{frame(g,dt);window.flight=g;};
    run(80);
  });
  const key=k=>page.keyboard.press(k);
  const wait=ms=>page.evaluate(ms=>window.run(ms),ms);
  async function shot(id) {
    const name=tag+'-'+id;
    const buf=await page.screenshot({path:out+'/'+name+'.jpg',quality:78});
    if(process.env.PRINT_FRAMES)for(const data of buf.toString('base64').match(/.{1,4096}/g))console.log('frame-'+name+' '+data);
  }
  await key('4');await wait(3000);await key('Space');
  for(let n=0;n<4;n++)await key('ArrowUp');
  await wait(18160);await shot('cross1');
  await wait(3400);await shot('cross2');
  if(tag==='nach') {
    const gap=await page.evaluate(()=>{
      const view=HB.abq.view,b=flight.st.balloon;
      const [,base]=view.toScreen(b.x,b.altitude,innerWidth,innerHeight);
      const envelope=base-24*view.playerScale(flight,innerWidth,innerHeight);
      return envelope-document.getElementById('caption').getBoundingClientRect().bottom;
    });
    assert(gap>30,'Zu wenig Platz für den Steigpfeil unter dem Auftrag: '+gap);
  }
  const crossing=await page.evaluate(()=>flight.result?.reason??flight.phase);
  await key('r');await wait(800);await key('Space');
  await wait(4400);await key('m');await wait(1700);await shot('miss1');
  await wait(3000);await shot('miss2');
  const retry=await page.locator('#b-marker').isVisible();
  await key('r');await wait(800);await page.keyboard.down('ArrowUp');
  await wait(3000);await shot('rise1');
  await wait(2200);await shot('rise2');
  await wait(6800);await shot('hold1');
  await page.keyboard.up('ArrowUp');await wait(3000);await shot('hold2');
  const height=await page.evaluate(()=>flight.st.balloon.altitude);
  await key('r');await wait(800);await key('f');await wait(120);await shot('menu');
  await key('Escape');await key('n');await wait(2000);await shot('traffic');
  await key('k');await wait(500);await shot('profile');
  await key('Escape');await key('4');await key('t');await key('Space');await wait(4700);
  await page.keyboard.down('ArrowDown');await wait(2300);await page.keyboard.up('ArrowDown');
  await wait(28000);await shot('report');
  assert.deepEqual(failures,[]);
  console.log('RESULT Vergleich',tag,{crossing,retry,height});
  if(tag==='nach'){
    assert.equal(crossing,'fly');
    assert(retry && Math.abs(height-55)<12);
    assert(await page.locator('#result').isVisible());
  }
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
  try {
    if(process.argv[3])await play(browser,process.argv[3],'vor');
    await play(browser,process.argv[2],'nach');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
