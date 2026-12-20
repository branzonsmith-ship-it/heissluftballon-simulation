// Die echte Einzeldatei ohne vorbereiteten Spielstand. Tastatur und Touch
// steuern das Spiel. Nur der Bildschirmtakt wird für die langen Fahrten gerafft.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve(__dirname,'../dist/finale');
const file=pathToFileURL(process.argv[2]||path.resolve(__dirname,'../dist/d-albuquerque.html')).href;
fs.mkdirSync(out,{recursive:true});
async function check(browser) {
  const page=await browser.newPage({hasTouch:true,viewport:{width:1280,height:800}});
  const failures=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',err=>failures.push(err.stack));
  page.on('request',req=>{if(/^https?:/.test(req.url()))failures.push(req.url());});
  await page.addInitScript(()=>{
    let frame,now;
    window.requestAnimationFrame=fn=>{frame=fn;};
    window.stepClock=(ms,show=true)=>{
      now??=performance.now();
      while(ms>0){
        const dt=Math.min(40,ms);
        window.paint=show && ms===dt;
        frame(now+=dt);ms-=dt;
      }
    };
  });
  async function load(url=file){
    await page.goto(url);
    await page.waitForFunction(()=>window.HB?.abq?.profiles &&
      Object.values(HB.abq.images).every(img=>img.ready && img.naturalWidth),null,{polling:50});
    await page.evaluate(()=>{
      const {view,hud}=HB.abq;
      for(const layer of [view,hud]){
        const draw=layer.draw;
        layer.draw=(...args)=>{
          if(layer===view && !args[1].replay)window.flight=args[1];
          if(window.paint)draw(...args);
        };
      }
      stepClock(80);
    });
  }
  const get=id=>page.locator('#'+id);
  const time=ms=>page.evaluate(ms=>stepClock(ms),ms);
  const key=k=>page.keyboard.press(k);
  const tap=async id=>{
    const b=await get(id).boundingBox(),{width,height}=page.viewportSize();
    assert.ok(b && b.x>=-.5 && b.y>=-.5 && b.x+b.width<=width+.5 && b.y+b.height<=height+.5,
      'Taste außerhalb des Fensters '+id+' '+JSON.stringify(b));
    await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
  };
  const snap=async name=>{
    assert.deepEqual(failures,[]);
    await page.evaluate(()=>document.getAnimations().filter(a=>a.animationName==='arrive'||a.id==='flight-caption').forEach(a=>a.finish()));
    await page.screenshot({path:path.join(out,name+'.jpg'),quality:90});
  };
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{const f=HB.abq.projection.aperture(innerWidth,innerHeight,document.body.matches('.curve,.planning,.weighing')),cv=document.getElementById('cv');
      return cv.width===Math.round(f.w)&&cv.height===Math.round(f.h)&&Math.abs(cv.getBoundingClientRect().top-f.y)<.1;},null,{polling:30});
    await time(40);
  };
  const state=()=>page.evaluate(()=>JSON.stringify(flight.st));
  const result=()=>page.evaluate(()=>flight.result);
  const current=()=>page.evaluate(()=>flight.L.id);
  const end=async(id,win=true)=>{
    await page.evaluate(()=>{
      for(let i=0;i<3000 && !flight.result;i++)stepClock(40,false);
      stepClock(flight.result?.success && flight.L.id!=='tibet'?1850:4100);
    });
    const r=await result();
    assert.ok(r && r.success===win,id+' '+JSON.stringify(r));
    const auto=win && await current()!=='tibet';
    assert.equal(await get('result').isVisible(),!auto,id);
    await snap(id);console.log(id,r.reason,'x='+r.x.toFixed(2),r.success?'✓':'');
    return r;
  };
  const next=async id=>{
    if(await get('b-forward').isVisible()){
      await tap('b-forward');await time(1700);
    }else{
      await page.evaluate(()=>{
        const veil=document.getElementById('eclipse');
        for(let i=0;i<190 && (veil.hidden||veil.style.opacity!=='1');i++)stepClock(40,false);
        stepClock(40);
      });
      assert.equal(await get('eclipse').evaluate(el=>getComputedStyle(el).opacity),'1');
      await snap('black-'+id);
      await page.evaluate(()=>{
        const veil=document.getElementById('eclipse');
        for(let i=0;i<130 && +veil.style.opacity>.56;i++)stepClock(40,false);
        stepClock(40);
      });
      assert.equal(await current(),id);
      await snap('fade-'+id);
      await page.evaluate(()=>{
        for(let i=0;i<100 && !document.getElementById('eclipse').hidden;i++)stepClock(40,false);
        stepClock(40);
      });
      assert.ok(!await get('eclipse').isVisible());
    }
    assert.equal((await get('cv').boundingBox()).x,0);
    assert.equal(await current(),id);
  };
  const setTime=async seconds=>{
    // Die Tastatur verändert das echte Eingabeelement, bis die gewünschte
    // Modellzeit erreicht ist. Keine Änderung der Ballondaten.
    const slider=get('pulse-time');
    await slider.focus();
    for(let i=0;i<5;i++){
      const diff=seconds-Number(await slider.inputValue());
      if(Math.abs(diff)<.04)return;
      await page.evaluate(n=>{
        for(let i=0;i<Math.round(Math.abs(n)*10);i++)
          document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:n<0?'ArrowLeft':'ArrowRight',bubbles:true}));
      },diff);
    }
    assert.fail('Zeit nicht einstellbar');
  };
  await load();
  assert.equal(await current(),'salt');
  assert.equal((await page.locator('body').innerText()).trim(),'Abheben');
  assert.equal(await page.locator('#flights img,#flights canvas').count(),0);
  await snap('01-start');
  await key('h');await time(60);await snap('01-clean');await key('h');
  await key('i');await time(80);await snap('01-instruments');await key('i');
  await resize(390,844);await snap('phone-start');
  const ends=await page.evaluate(()=>{
    const {W,H,scale}=HB.abq.projection.aperture(innerWidth,innerHeight);
    const x=m=>HB.abq.view.toScreen(m,0,W,H)[0]*scale;
    return [x(flight.L.field.x0),x(flight.L.field.x1),x(0)];
  });
  assert.ok(ends[0]>17 && ends[0]<ends[1] && ends[1]<ends[2] && ends[2]<390);
  await key('f');await snap('phone-menu');await tap('help');await snap('phone-help');
  await tap('guide-close');await tap('pulse-button');await time(1600);assert.equal((await page.locator('body').innerText()).trim(),'');await time(3700);await tap('pulse-button');
  await time(90);await snap('phone-vent');
  await tap('suspend');await time(200);await snap('phone-pause');
  const frozen=await state();
  await tap('lab-open');await snap('phone-air');await tap('lab-sack');
  await get('lab-heat').focus();await key('End');
  assert.ok((await get('lab-in-temp').textContent()).includes('120,0'));
  await time(1800);await tap('lab-back');
  const download=page.waitForEvent('download');await tap('save-photo');
  await (await download).saveAs(path.join(out,'photo.jpg'));
  assert.ok(fs.statSync(path.join(out,'photo.jpg')).size>5000);
  await time(400);assert.equal(await state(),frozen);
  await tap('resume');
  const miss=await end('01-short',false);assert.ok(miss.x>-14);
  await tap('b-curve');await snap('phone-compare');
  await tap('curve-reference');await tap('curve-reference');
  await resize(1280,800);await setTime(10);await snap('01-compare');
  assert.ok(await get('curve-result').getAttribute('data-hit')!==null);
  await key('Enter');await time(7100);await snap('01-ascent');
  const first=await end('01-result');
  const expected=await page.evaluate(()=>HB.abq.low.trace('salt',10).result);
  assert.deepEqual(first,expected);
  await key('l');await time(1250);await tap('rate');await tap('pause');
  const bar=await get('replay-timebar').boundingBox();
  await page.mouse.click(bar.x+bar.width*.61,bar.y+bar.height/2);await time(50);
  const seek=await get('replay-time').innerText();await time(820);
  assert.equal(await get('replay-time').innerText(),seek);await snap('01-replay');
  await tap('prev');await time(100);assert.notEqual(await get('replay-time').innerText(),seek);
  await tap('close');await time(100);assert.deepEqual(await result(),first);
  await next('skim');await snap('02-start');await key('ArrowUp');
  assert.equal((await end('02-wall',false)).reason,'bank');
  await key('k');await snap('02-graph');await key('Escape');await key('r');
  await key('ArrowUp');await time(9200);await key('ArrowUp');await time(8200);await snap('02-wall-pass');
  await end('02-result');
  await next('rescue');await snap('03-start');
  await resize(844,390);await tap('pulse-button');await time(4900);await tap('pulse-button');
  await time(540);await snap('03-drop');await resize(1280,800);
  const rescue=await end('03-result');assert.equal(rescue.sandbagsLeft,0);
  await next('albuquerque');
  await key('?');await snap('04-help');await key('Escape');await time(3200);await snap('04-start');
  await key('k');await time(60);await snap('04-map');await key('Escape');
  // Ab hier die drei längeren Fahrten. Die Schwellen sind Testwerte,
  // keine im Spiel ausgelösten Kommandos.
  async function waitFor(mark,delay){
    await page.evaluate(mark=>{
      for(let i=0;i<2400 && !flight.result;i++) {
        const g=flight,b=g.st.balloon,L=g.L;
        if(mark==='drop' && Math.abs(b.x-L.target.x)<L.marker.sight && HB.abq.sim.impact(g).hit)return;
        if(mark==='climb' && (L.leg?b.altitude>=34:g.marker?.landed))return;
        if(mark==='down' && b.x>=L.descentX)return;
        if(mark==='land' && (L.id==='coast'?b.x>=1194:b.vx<0 && b.x<=(L.leg?573:107)))return;
        if(mark==='brake' && b.vy<=-.95)return;
        stepClock(40,false);
      }
      throw Error(mark+' '+JSON.stringify(flight.result));
    },mark);
    await time(delay);
  }
  async function press(k,count=1){
    for(let i=0;i<count;i++)await key(k);
    await time(240);
  }
  const cross=async x=>{
    await page.evaluate(x=>{
      for(let i=0;i<3200 && flight.phase==='fly' && flight.st.balloon.x<x;i++)stepClock(40,false);
      stepClock(40);
    },x);
    assert.ok(await page.evaluate(()=>flight.phase==='fly'));
  };
  for(const [id,heading] of [['albuquerque','04'],['coast','05'],['cappadocia','07']]) {
    const box=id==='albuquerque',coast=id==='coast';
    if(!box){await next(id);await time(2800);await snap(heading+'-start');}
    await tap('b-go');await time(610);
    if(box || coast) {
      await waitFor('drop',810);await snap(heading+'-drop');await tap('b-marker');await time(240);
    }
    if(!coast){
      await waitFor('climb',590);await press('ArrowUp',box?2:4);
      await time(19200);await snap(heading+'-high');
    }
    await waitFor('down',740);await press('ArrowDown',box?3:coast?1:5);
    await waitFor('land',635);await snap(heading+'-approach');await press('ArrowDown');
    await waitFor('brake',320);await tap('b-bag');
    await end(heading+'-result');
    if(coast) {
      await next('tuebingen');await snap('06-start');
      await key('ArrowUp');await cross(124);await snap('06-canopy');
      await cross(217);await press('ArrowDown',2);await end('06-result');
    }
  }
  await next('bhutan');await snap('08-start');await press('ArrowUp');await time(5200);
  assert.equal((await end('08-trees',false)).reason,'ridge');
  await key('r');await time(100);await press('ArrowUp');await time(5200);await press('ArrowUp');
  await cross(310);await snap('08-treetops');await cross(430);await press('ArrowDown',3);await end('08-result');
  await next('tibet');await time(4400);await snap('09-start');
  await key('k');await time(110);await snap('09-map');await key('Escape');
  await press('ArrowUp');await cross(259);await snap('09-marker');await key('m');
  await cross(341);await press('ArrowUp',6);await cross(801);await snap('09-ridge');
  await cross(1690);await snap('09-ascent');await cross(2110);await snap('09-mist');
  await time(16000);await key('h');await time(100);await snap('09-clouds');
  assert.ok(await page.evaluate(()=>flight.summitAt>0 && flight.st.balloon.altitude>510 && HB.abq.view.cam().ppm<.3));
  await time(48000);await key('h');await press('ArrowUp',2);await time(39400);
  assert.ok(await page.evaluate(()=>flight.st.balloon.vx<0 && flight.st.balloon.altitude>690));
  await key('h');await time(25000);await snap('09-moon');await key('h');
  // Erst die Anflughöhe halten, dann das Ventil zur Landung öffnen.
  await press('ArrowDown',9);await time(87000);
  assert.ok(await page.evaluate(()=>flight.phase==='fly' && flight.st.balloon.altitude<70));
  await press('ArrowDown');await waitFor('brake',320);await tap('b-bag');
  assert.equal((await end('09-result')).reason,'landed');
  assert.match(await get('result').innerText(),/ALLE NEUN ETAPPEN/i);
  await next('albuquerque');assert.ok(await page.evaluate(()=>flight.L.free));
  await key('Space');await time(18000);await snap('evening');
  await key('h');await time(199000);await snap('night');
  assert.ok(await page.evaluate(()=>flight.distance>6000 && flight.phase==='fly'));
  await key('h');await press('ArrowDown',2);await end('free-result',false);
  assert.equal((await result()).reason,'landed');
  await tap('menu');await snap('completed');await tap('journal');await snap('log');
  assert.match(await get('log-count').innerText(),/9 VON 9/i);
  await tap('journey');
  for(const place of ['coast','cappadocia']){
    await tap('go-free');await tap('free-'+place);await time(160);
    await key('Space');await time(53000);await snap('free-'+place);
    assert.ok(await page.evaluate(()=>flight.distance>400));
    await key('f');
  }
  await key('Escape');await key('q');
  await load();
  assert.ok(await page.evaluate(()=>flight.L.id==='salt' && HB.abq.audio.muted));
  await key('q');await key('f');await tap('journal');await snap('log-restored');
  assert.match(await get('log-count').innerText(),/9 VON 9/i);
  await tap('journey');await key('1');await time(100);assert.equal(await current(),'salt');
  await resize(320,568);await key('f');await snap('small-menu');await tap('go-free');await tap('free-coast');
  await time(1800);await snap('small-coast');
  assert.deepEqual(failures,[]);
  console.log('Neun Etappen, drei Freiflüge, Flugbuch und erneutes Öffnen ohne Netzabrufe bestanden.');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
  try {await check(browser);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
