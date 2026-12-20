// Reproduzierbare Flüge mit echten Tastendrücken, ohne Änderungen am Ballonzustand.
// Spiel mit python3 -m http.server 8765 im Hauptverzeichnis anbieten.
const { chromium } = require('playwright');
const fs = require('node:fs');
const out = process.argv[2] || __dirname + '/../dist/feel';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  try {
    const page = await b.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error('Error in game',e.stack); });
    page.on('console', m => { if (m.type() === 'warning') console.log(m.text()); });
    // Zeitsteuerung von außen. Auch bei langsamer GPU erhält das Spiel alle Einzelbilder.
    await page.addInitScript(() => {
      let tick, time;
      window.requestAnimationFrame = fn => { tick = fn; };
      window.advance = (ms, render = true) => {
        time ??= performance.now();
        while (ms > 0) {
          const step = Math.min(40, ms);
          window.paint = render && ms <= step;
          tick(time += step);
          ms -= step;
        }
      };
    });
    // Diese Messreihe beginnt beim vierten Flug. Den ersten Start ohne
    // Parameter und den Übergang hierher prüft finale.cjs.
    const entry=new URL(process.env.URL || 'http://127.0.0.1:8765/prototypes/d-albuquerque/');
    entry.searchParams.set('flug','box');
    await page.goto(entry.href);
    await page.waitForFunction(() => window.HB?.abq?.createWindField(HB.abq.level.windProfile).real, null, { polling: 100 });
    // Bei langen Flügen nur die aufgenommenen Bilder rastern. Physik, Eingabe und Kamera
    // laufen mit allen Zwischenschritten.
    await page.evaluate(() => {
      const { view, hud, sim } = HB.abq;
      for (const layer of [view, hud]) {
        const draw = layer.draw;
        layer.draw = (...args) => { if (window.paint) draw(...args); };
      }
      const frame = sim.frame;
      sim.frame = (game, dt) => { frame(game, dt); window.flight = game; };
    });
    const advance = ms => page.evaluate(t => window.advance(t), ms);
    const snap = async name => {
      const buf = await page.screenshot({path: out + '/' + name + '.jpg', quality: 73});
      console.log(name, await page.locator('body').innerText());
      if (process.env.PRINT_FRAMES==='journey' && /^(opening|selection|finale|free-flight|distance|distance-done|mobile|ticket|liftDone|flight-menu|menu-portrait|roam-choice|phone-start|phone-climb|field-paused)$/.test(name) || process.env.PRINT_FRAMES==='1' && /^(opening|scouting|spark|heat|coast|quiet|ridge|mobile|selection|study-record|field-.+|lens-.+|aim|mark|ticket|inbound|home|return)$/.test(name)) {
        for (const data of buf.toString('base64').match(/.{1,4096}/g)) console.log('frame-' + name + ' ' + data);
      }
    };
    const k = page.keyboard;
    await page.waitForLoadState('networkidle');
    await advance(80);
    if(!await page.evaluate(()=>!flight.L.lesson && !document.querySelector('.cue') && !document.getElementById('scout').hidden))throw Error('Kein direkter Einstieg');
    if(!await page.evaluate(()=>document.body.innerText.includes('Abwurf beim Wagen. Zurück zum Start.')))throw Error('Auftrag fehlt');
    await snap('opening');
    const resizeAndDraw=async(width,height)=>{
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>{const f=HB.abq.projection.aperture(innerWidth,innerHeight,document.body.matches('.curve,.planning,.weighing')),cv=document.getElementById('cv');
      return cv.width===Math.round(f.w)&&cv.height===Math.round(f.h)&&Math.abs(cv.getBoundingClientRect().top-f.y)<.1;},null,{polling:50});
      await advance(80);
    };
    await resizeAndDraw(390,844);await snap('phone-start');
    await resizeAndDraw(960,540);
    await k.press('n');await advance(1900);await snap('field-traffic');
    await k.press('k');await advance(350);await snap('field-airspace');
    await k.press('Escape');await k.press('Space');
    for(let i=0;i<4;i++)await k.press('ArrowUp');
    await advance(31700);await snap('field-plane');
    await advance(3000);
    if(!await page.evaluate(()=>flight.phase==='fly' && flight.plane.gap<flight.plane.clearance))throw Error('Querung');
    await k.press('r');await k.press('4');await advance(80);
    await advance(2300);
    if(!await page.evaluate(()=>flight.pibals.length===1 && flight.latest))throw Error('Keine automatische Sonde');
    await snap('scouting');
    // Nur die Anzeige wechselt. Die Sonde misst weiter und die Steuerung bleibt aktiv.
    await page.evaluate(()=>{
      const ctx=document.getElementById('cv').getContext('2d'),old=ctx.setLineDash.bind(ctx);
      ctx.setLineDash=pattern=>{
        if(document.body.classList.contains('quiet') && pattern.length)throw Error('Spur trotz freier Sicht');
        return old(pattern);
      };
      for(const [object,key] of [[HB.abq.survey,'draw'],[HB.abq.survey,'currents'],[HB.abq.hud,'draw']]){
        const draw=object[key];
        object[key]=(...args)=>{
          if(document.body.classList.contains('quiet'))throw Error('Windanzeige bei freier Sicht');
          return draw(...args);
        };
      }
    });
    const eye=async closed=>{
      await page.locator('#eye').evaluate(e=>e.click());
      await advance(40);
      if(!await page.evaluate(q=>document.body.classList.contains('quiet')===q &&
          document.getElementById('eye').getAttribute('aria-pressed')===String(q) &&
          getComputedStyle(document.getElementById('eye')).visibility==='visible',closed))throw Error('Auge');
    };
    await eye(true);await snap('eye-scout');await eye(false);
    await page.waitForFunction(()=>Object.keys(HB.abq.tune.localPlates).every(k=>HB.abq.images[k]?.ready),null,{polling:50});
    // Die gerasterten Fußpunkte messen. Auch die echte Parallaxe und DPR durchlaufen.
    await page.evaluate(()=>{
      const A=HB.abq;
      let count=0;
      for(const [w,h,dpr] of [[960,540,1],[390,844,2],[1400,600,1.25]]) {
        const cv=document.createElement('canvas'), ctx=cv.getContext('2d');
        cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
        for(const cfg of [A.tune.landscape,{...A.tune.landscape,...A.tune.regions.places.cappadocia.scene},
            {...A.tune.landscape,...A.tune.regions.places.coast.scene}]) {
        const rows=[...cfg.layers,...(cfg.capes || (cfg.kind?[]:[cfg.crest]))];
        const scale=A.projection.lens(w,h);
        const scene=A.createScene(cv,cfg), native=ctx.drawImage.bind(ctx);
        let poses;
        ctx.drawImage=function(img,...args) {
          const id=Object.keys(A.images).find(k=>A.images[k]===img);
          const layer=rows.find(l=>l.art===id);
          if(layer && args.length===8) {
            const m=ctx.getTransform(), [,,iw,ih,x,y,sw,sh]=args;
            if(Math.abs(sw-sh*iw/ih)>.7)throw Error('Verzerrt '+id);
            const bottom=(m.d*(y+sh)+m.f)/dpr;
            const left=(m.a*x+m.e)/dpr;
            poses.push({layer,bottom,left});
          }
          return native(img,...args);
        };
        scene.setTime(35);
        for(const [x,a,k] of [[0,h*.257/scale,1],[-330,h*.29/scale,1],[-492,h*.35/scale,1],[274,h*.30/scale,1],[0,h*.312/scale,.72],[0,h*.56/scale,.44]]) {
          const ppm=scale*k;
          poses=[];
          scene.setCamera(x,a,ppm);scene.draw(w,h);scene.drawFront();
          if(!cfg.kind && x===0 && k===1) {
            const camera=A.projection.create(w,h,ppm,h*cfg.horizon,
              (u,v)=>({x:w*.5+(u-x)*ppm,y:h*.5+(a-v)*ppm,k:ppm}));
            const disc=A.daylight.position(scene.light,camera.project);
            const rgb=ctx.getImageData(Math.round(disc.x*dpr),Math.round(disc.y*dpr),1,1).data;
            if(rgb[0]<231 || rgb[1]<225 || rgb[2]<194)throw Error('Sonnenscheibe verdeckt '+rgb);
          }
          for(const row of rows){
            const origin=w<h ? row.portraitX??row.x : row.x;
            const dy=1-row.depth, s=dy/(dy+row.depth*k);
            const y=h*cfg.horizon+(h*.5+a*ppm-h*cfg.horizon)*s;
            const img=A.images[row.art],height=row.width*(row.crop??1)*img.height/Math.round(img.width*(row.part??1));
            if(y-height*s*ppm>h || w/2+(origin-x-row.width/2)*s*ppm>=w || w/2+(origin-x+row.width/2)*s*ppm<=0)continue;
            const width=row.width*ppm*s, left=w*.5+(origin-x)*ppm*s-width*.5;
            const seen=poses.filter(p=>p.layer===row);
            if(!seen.length)throw Error('Bild fehlt '+row.art);
            for(const q of seen) {
              const residual=(q.left-left)/width;
              if(Math.abs(q.bottom-y)>1.1 || Math.abs(residual)*width>1.1)
                throw Error('Ebenenversatz '+JSON.stringify([row.art,q.bottom,y,residual,w]));
              count++;
            }
          }
        }
        ctx.drawImage=native;
      }
      }
      console.log('RESULT Auflagepunkte',count);
    });
    await k.press('1'); await advance(80);
    await snap('lift');
    await k.press('Space'); await advance(1870);
    await snap('liftWarm'); await advance(2700);
    if(await page.locator('#exercise-label').textContent()!=='Weiter')throw Error('Auftrieb');
    await snap('liftDone');
    await k.press('Enter'); await advance(540); await snap('readWind');
    await k.press('ArrowUp'); await advance(10500);
    if(await page.locator('#exercise-label').textContent()!=='Weiter')throw Error('Umkehr');
    await snap('windDone');
    await k.press('Enter'); await advance(700); await snap('ballast');
    await k.press('s'); await advance(5600);
    if(await page.locator('#exercise-label').textContent()!=='Rundflug')throw Error('Ballast');
    await snap('comparison');
    await k.press('Enter'); await advance(80);
    await snap('start');
    await k.press('p');
    await advance(1250);
    await snap('probe');
    await advance(1950);
    await snap('pilot');
    await k.press('i'); await advance(40); await snap('drift');
    if(!await page.evaluate(()=>flight.latest && flight.latest.to<=flight.pibals[0].alt &&
        flight.observations.every(a=>a.u===a.dx/a.dt) && !!HB.abq.sim.reversal(flight)))throw Error('Driftmessung');
    await k.press('i');
    // Erst am Boden entwerfen, dann selbst fliegen. Kein automatischer Wechsel am Punkt.
    await advance(3200);await k.press('k');await advance(160);await snap('chart');
    await k.press('Enter');await k.press('ArrowUp');await advance(80);await snap('chart-mid');
    await k.press('ArrowUp');await advance(80);await snap('chart-high');
    await page.touchscreen.tap(615,456);await advance(80);await snap('chart-span');
    await k.press('Enter');await advance(60);
    await k.press('Backspace');await advance(60);
    await k.press('Enter');await page.touchscreen.tap(400,319);await advance(80);await snap('chart-final');
    await k.press('Space');await advance(12500);await snap('plan-live');
    await advance(2900);
    if(!await page.evaluate(()=>flight.phase==='fly' && flight.plan?.length===3 &&
        flight.plan[1].target===196 && flight.plan[2].target===85 && flight.requested===55))
      throw Error('Entwurf hat automatisch gesteuert oder falsche Höhe');
    const beforeMap=await page.evaluate(()=>JSON.stringify(flight.st));
    await k.press('k');await advance(900);await snap('plan-air');
    if(beforeMap!==await page.evaluate(()=>JSON.stringify(flight.st)))throw Error('Weitergeflogen in der Windkarte');
    await k.press('Escape');await k.press('r');await advance(3600);
    if(await page.evaluate(()=>!!flight.plan))throw Error('Plan nach Neustart');
    await k.press('g'); await advance(120); await snap('load-three');
    const beforeLoad=await page.evaluate(()=>[flight.st.derived.equilibriumTemp,flight.pibals[0].alt]);
    await k.press('ArrowLeft'); await advance(160); await snap('load-two');
    await k.press('ArrowLeft'); await advance(160); await snap('load');
    if(!await page.evaluate(([temp,alt])=>flight.st.derived.equilibriumTemp<temp &&
      flight.st.derived.mass===515 && flight.pibals[0].alt===alt &&
      document.getElementById('mass').textContent==='515 kg' &&
      document.getElementById('unload').disabled,beforeLoad))throw Error('Massenbilanz');
    if(!await page.evaluate(()=>flight.sandbags===1 && flight.st.params.emptyMass===flight.L.emptyMass+flight.L.sandbagKg && flight.pibals.length>0))throw Error('Zuladung');
    await k.press('ArrowRight'); await k.press('ArrowRight');await advance(160);
    await k.press('Enter');await advance(40);
    if(await page.locator('#hangar').isVisible() || !await page.evaluate(()=>flight.st.derived.mass===545))throw Error('Hangar');
    await k.down('Space');
    await advance(320);
    await snap('spark');
    const padY=await page.evaluate(()=>HB.abq.view.toScreen(0,0,innerWidth,innerHeight)[1]);
    await advance(1520);
    await snap('heat');
    if(!await page.evaluate(y=>Math.abs(HB.abq.view.toScreen(0,0,innerWidth,innerHeight)[1]-y)<.1 &&
       flight.st.balloon.altitude>0 && flight.st.balloon.altitude<1 && flight.ctl.burner,padY))throw Error('Bodenanker oder sanftes Abheben');
    await advance(1200);await snap('field-rise');
    if(!await page.evaluate(()=>flight.st.balloon.altitude>1 && flight.st.balloon.altitude<8))throw Error('Unlesbarer Start');
    await k.up('Space');
    await advance(1100);
    await snap('coast');
    await k.press('Control+s');await k.press('Meta+s');await k.press('a');await k.press('2');await advance(40);
    if(!await page.evaluate(()=>flight.phase==='fly' && !flight.L.lesson && flight.sandbags===flight.capacity && !flight.plane))throw Error('Fremde Taste im Flug');
    const beforePause=await page.evaluate(()=>JSON.stringify(flight.st));
    await k.press('Escape');await advance(1600);await snap('field-paused');
    await k.press('s');await k.press('ArrowDown');await k.press('m');await advance(3200);
    if(beforePause!==await page.evaluate(()=>JSON.stringify(flight.st)) || !await page.locator('#resume').isVisible())throw Error('Pause verändert Zustand');
    await k.press('Escape');await advance(40);
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await advance(1500);
    if(!await page.locator('#resume').isVisible())throw Error('Fensterwechsel');
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.locator('#resume').evaluate(el=>el.click());await advance(200);
    if(!await page.evaluate(()=>flight.phase==='fly' && flight.requested===55 && !flight.attempts && flight.sandbags===3))throw Error('Eingaben in Pause');
    await k.press('i');
    await advance(20);
    await snap('values');
    await k.press('h');
    await advance(20);
    await snap('quiet');
    if (await page.locator('#b-burn').isVisible()) throw Error('Instrumente noch sichtbar');
    await k.press('h');
    await k.press('i');
    await k.press('q');
    if (await page.locator('#sound').getAttribute('aria-pressed') !== 'true') throw Error('Stummschaltung');
    await k.press('q');
    await k.press('s');
    await advance(120);
    await snap('bag');
    if(!await page.evaluate(()=>flight.st.derived.mass===530 && document.getElementById('bags').textContent==='Ballast 30 kg'))
      throw Error('Restballast');
    await k.down('ArrowDown');
    await advance(560);
    await snap('vent');
    await k.up('ArrowDown');
    await advance(6500);
    await snap('turn');
    await advance(4600);
    await snap('sink');
    await k.press('r');await k.press('ArrowUp');await advance(8200);
    const tapAltitude=await page.evaluate(()=>flight.st.balloon.altitude);
    await k.press('r');await k.down('ArrowUp');await advance(8200);
    if(!await page.evaluate(z=>flight.requested===55 && Math.abs(flight.st.balloon.altitude-z)<.1,tapAltitude))throw Error('Gehaltene Taste überschreibt die Höhenhilfe');
    await snap('field-hold');await k.up('ArrowUp');
    // Unabhängiger, vorab festgelegter Testflug.
    await k.press('r');
    await advance(1000);
    await k.press('Space');
    await advance(80);
    await page.waitForLoadState('networkidle');
    const until = async (stage, name) => {
      await page.evaluate(stage => {
        const ready = () => {
          const g = window.flight, b = g.st.balloon;
          if (stage === 'approach') return b.x < g.L.target.x + 82;
          if (stage === 'mark') return g.marker?.landed;
          if (stage === 'inbound') return b.x < g.L.descentX + 45 && b.vx < 0 && b.x > g.L.descentX;
          return g.result;
        };
        for (let i = 0; i < 3000 && !ready() && !window.flight.result; i++) {
          window.advance(40, false);
        }
        if (!ready()) throw Error('Etappe verfehlt: ' + stage + ' ' + JSON.stringify([flight.phase,flight.phaseT,flight.st.balloon,flight.result,document.body.innerText]));
      }, stage);
      await advance(120);
      await snap(name);
    };
    // Festgelegter Testflug. Nur Messwerte und Streckenmarken, kein Signal der Oberfläche.
    const follow = async (control, key, reaction, name) => {
      await page.evaluate(({control,name})=>{
        for(let i=0;i<2000;i++){
          const g=flight,b=g.st.balloon,L=g.L;
          if(document.querySelector('.cue'))throw Error('Steuerhinweis im Flug');
          if(control==='marker' && Math.abs(b.x-L.target.x)<L.marker.sight &&
            Math.abs(HB.abq.sim.impact(g).x-L.target.x)<=L.target.r)return;
          if(control==='burn' && (L.leg?b.altitude>=34:g.marker?.landed))return;
          if(control==='bag' && b.vy<=-.95)return;
          if(control==='vent'){
            const last=name==='home'||name.endsWith('-land');
            if(!last && b.x>=(L.id==='coast'?635:L.leg?674:169))return;
            if(last && (L.id==='coast'?b.x>=1194:b.vx<0 && b.x<=(L.leg?573:107)))return;
          }
          window.advance(40,false);
        }
        throw Error('Flugmarke fehlt '+name+' '+JSON.stringify(flight.result));
      },{control,name});
      await advance(reaction);
      if(name)await snap(name);
      const count=await page.evaluate(({control,name})=>{
        const leg=flight.L.id==='cappadocia';
        if(control==='burn')return leg?4:2;
        if(control==='vent' && name!=='home' && !name.endsWith('-land'))return leg?5:flight.L.leg?1:3;
        return 1;
      },{control,name});
      for(let i=1;i<count;i++)await k.press(key);
      await k.down(key);await advance(120);await k.up(key);await advance(120);
    };
    const lens = await page.evaluate(() => HB.abq.view.cam().ppm);
    // Früh daneben, während des Falls gesperrt, danach im selben Flug erneut werfen.
    await advance(4100);await k.press('m');await k.press('m');await advance(160);
    if(!await page.evaluate(()=>flight.attempts===1 && !flight.marker.landed))throw Error('Doppelwurf');
    await advance(1350);await snap('field-retry');
    if(!await page.evaluate(()=>flight.marker.landed && HB.abq.sim.needsMarker(flight) && !document.getElementById('b-marker').hidden))throw Error('Fehlwurf beendet Auftrag');
    await until('approach', 'approach');
    await follow('marker', 'm', 880, 'aim');
    await until('mark', 'mark');
    await k.press('m');
    if(!await page.evaluate(()=>flight.attempts===2 && HB.abq.sim.hit(flight) && document.getElementById('b-marker').hidden))throw Error('Treffer nicht gesichert');
    await follow('burn', 'Space', 620);
    await advance(7600);await snap('ridge');
    // Der Zug quert den Himmel auf dem Heimweg, bevor die Landung ansteht.
    await advance(5100); await snap('flight-east');
    await advance(3800); await snap('flight-sun');
    await advance(3600); await snap('flight-west');
    await follow('vent', 'ArrowDown', 860, 'return');
    if (await page.evaluate(z=>Math.abs(HB.abq.view.cam().ppm-z)>1e-6,lens)) throw Error('Zoom am Wendepunkt');
    await k.press('i');
    await advance(2640);await snap('field-sink');
    await advance(2080);await snap('field-low');
    await k.press('i');
    await until('inbound', 'inbound');
    if(!await page.evaluate(()=>flight.returning))throw Error('Keine Umkehr');
    if (await page.evaluate(z=>Math.abs(HB.abq.view.cam().ppm-z)>1e-6,lens)) throw Error('Zoom im Flug');
    await follow('vent', 'ArrowDown', 720, 'home');
    await snap('field');
    await follow('bag','s',320,'flare');
    if(await page.evaluate(()=>flight.drops.length!==1))throw Error('Sandsack fehlt');
    await snap('brake');
    await until('landing', 'landing');
    const score = await page.evaluate(() => window.flight.result);
    const seconds = await page.evaluate(()=>flight.elapsed);
    console.log('RESULT Flugdauer',seconds);
    if (!score.soft || score.stars !== 2 || seconds < 60 || seconds > 90) throw Error(JSON.stringify(score));
    console.log('RESULT', JSON.stringify(score));
    // Beim Aufsetzen bleibt die Landschaft stehen. Während der kurzen
    // Ruhe vor der Schwarzblende kann der Pilot die Fahrt noch sichten.
    for(const [ms,name] of [[640,'rest'],[950,'zoom-a'],[760,'zoom-b']]) {
      await advance(ms); await snap(name);
    }
    if (await page.locator('#result').isVisible()) throw Error('Unnötiger Zwischenbericht');
    const tap = async id => {
      await page.locator('#' + id).evaluate(el=>el.scrollIntoView({block:'nearest'}));
      const box = await page.locator('#' + id).boundingBox();
      if (!box) throw Error('Taste fehlt: ' + id);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    };
    // Beim Sichten bleibt das Ergebnis unverändert, auch nach Rücksprüngen.
    await k.press('l');
    await advance(3650);
    if (!await page.locator('#playback').isVisible()) throw Error('Wiederholung fehlt');
    await snap('replay');
    await eye(true);await snap('eye-replay');await eye(false);
    await k.press('Space');
    await advance(120);
    const paused = await page.locator('#caption').textContent();
    await advance(750);
    if (paused !== await page.locator('#caption').textContent()) throw Error('Pause läuft weiter');
    await k.press('ArrowRight');
    await advance(60);
    await snap('change');
    await k.press('ArrowLeft');
    await advance(60);
    await tap('pause');
    await advance(7400);
    await snap('trace');
    await page.evaluate(()=>{
      for(let i=0;i<800 && !document.getElementById('playback').hidden;i++)advance(40,false);
    });
    if (await page.locator('#playback').isVisible() ||
        await page.evaluate(r => JSON.stringify(flight.result) !== JSON.stringify(r), score)) throw Error('Wiedergabe verändert Ergebnis');
    await k.press('l');
    await advance(350);
    await k.press('Escape');
    await advance(120);
    await advance(5600);
    if(!await page.evaluate(()=>getComputedStyle(document.getElementById('eclipse')).opacity==='1'))throw Error('Schwarzblende fehlt');
    await advance(5050);
    for(const id of ['coast','cappadocia']) {
      if(!await page.evaluate(id=>flight.L.id===id && flight.L.leg && !flight.previous,id))throw Error('Ortswechsel '+id);
      await snap(id+'-start');
      if(id==='coast'){
        await advance(7800);await k.press('k');await advance(120);
        for(let i=0;i<5;i++)await k.press('ArrowUp');
        await advance(100);await snap('field-coast-route');
        if(!await page.evaluate(()=>flight.observations[19]?.u<0))throw Error('Rückströmung fehlt');
        await k.press('Escape');
      }
      await k.press('ArrowUp');await advance(600);
      if(id==='coast')await follow('marker','m',810,'coast-aim');
      else {
        if(await page.locator('#b-marker').isVisible())throw Error('Kein Abwurf im Tal');
        await follow('burn','ArrowUp',570,'cappadocia-climb');
        await advance(20400);await snap('cappadocia-high');
      }
      await follow('vent','ArrowDown',720,id+'-sink');
      await follow('vent','ArrowDown',610,id+'-land');
      await follow('bag','s',320);
      await until('landing',id+'-field');
      await advance(2100);await snap(id+'-result');
      const report=await page.evaluate(()=>flight.result);
      console.log('RESULT',id,JSON.stringify(report));
      if(!report.success)throw Error('Landung '+id);
      if(id==='coast') {
        await k.press('Enter');await advance(1800);
        if(!await page.evaluate(()=>flight.L.id==='tuebingen'))throw Error('Neckartal fehlt');
        await k.press('6');await advance(160);
      }else {
        await advance(8700);await snap('finale');
      }
    }
    if(!await page.evaluate(()=>flight.L.id==='bhutan' && flight.phase==='scout'))throw Error('Bhutan nach Kappadokien fehlt');
    await k.press('7');await advance(1800);
    if(!await page.evaluate(()=>flight.L.free && !flight.L.target && flight.phase==='scout'))throw Error('Freiflug fehlt');
    await k.press('k');await advance(240);
    if(!await page.locator('#map-controls').isVisible())throw Error('Flugplanung fehlt');
    await k.press('Escape');await k.press('Space');await advance(24000);
    await snap('free-flight');
    await advance(200000);
    if(!await page.evaluate(()=>flight.phase==='fly' && flight.distance>6000 && Math.abs(flight.st.balloon.x)>6000))throw Error('Streckenflug endet am alten Kartenrand');
    await snap('distance');
    await k.press('ArrowDown');await k.press('ArrowDown');await advance(33000);
    if(!await page.evaluate(()=>flight.result?.reason==='landed'))throw Error('Freie Landung fehlt');
    await snap('distance-done');
    await k.press('6');await advance(120);
    if(!await page.evaluate(()=>flight.phase==='scout' && flight.L.id==='cappadocia' && !!flight.previous))throw Error('Falscher Neustart');
    await k.press('4');
    await advance(120);
    if (await page.evaluate(() => flight.phase !== 'scout')) throw Error('Neustart über Flugbuch');
    await advance(5100); await k.press('p'); await advance(1250);
    await snap('survey');
    if(!await page.evaluate(()=>flight.previous?.track.length && flight.scan && Object.keys(flight.known).length>5))throw Error('Vergleichsspur');
    await k.press('t');
    if(await page.locator('#assist').getAttribute('aria-pressed')!=='false')throw Error('Handflug nicht aktiv');
    await k.down('Space');
    await advance(1200);
    await k.up('Space');
    await advance(3500);
    await k.down('ArrowDown');
    await advance(2200);
    await k.up('ArrowDown');
    await until('landing', 'bump');
    await advance(450);
    await snap('oops');
    await k.press('Space');
    await advance(1400);await snap('field-debrief');
    if(!await page.evaluate(()=>flight.phase==='done' && !document.querySelector('#result').hidden))throw Error('Landung übersprungen');
    await k.press('r');await advance(160);
    if (await page.evaluate(() => flight.phase !== 'scout' || !document.querySelector('#result').hidden)) throw Error('Altes Ergebnis');
    await k.press('a');
    await advance(120);
    await until('landing', 'demo');
    if (!await page.evaluate(() => flight.result.stars === 2 && flight.result.soft)) throw Error('Vorführung');
    await k.press('r');
    await k.press('t');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(()=>{const f=HB.abq.projection.aperture(innerWidth,innerHeight,document.body.matches('.curve,.planning,.weighing')),cv=document.getElementById('cv');
      return cv.width===Math.round(f.w)&&cv.height===Math.round(f.h)&&Math.abs(cv.getBoundingClientRect().top-f.y)<.1;}, null, { polling: 50 });
    await advance(2000);
    await snap('mobile');
    await k.press('p');
    await tap('eye');await advance(160);
    if(await page.locator('#b-pibal').isVisible())throw Error('Sonde noch eingeblendet');
    await snap('eye-mobile');
    await tap('eye');await advance(80);
    if(!await page.locator('#b-pibal').isVisible())throw Error('Rückkehr zur Sonde per Touch');
    await tap('b-load');await advance(120);await snap('load-mobile');
    await tap('unload');await advance(120);
    if(!await page.evaluate(()=>flight.st.derived.mass===530))throw Error('Ausladen per Touch');
    await tap('add-load');await advance(120);
    await tap('weighed');await advance(100);
    await tap('b-chart');await advance(4400);await snap('chart-mobile');
    await page.touchscreen.tap(160,431);await advance(100);await tap('map-use');
    await advance(2900);
    if(!await page.evaluate(()=>flight.plan?.length===1 && flight.requested>110))throw Error('Karte per Touch');
    await tap('b-bag');
    await advance(160);
    await snap('touch');
    for(const [width,height] of [[1590,630],[390,844]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>{const f=HB.abq.projection.aperture(innerWidth,innerHeight,document.body.matches('.curve,.planning,.weighing')),cv=document.getElementById('cv');
      return cv.width===Math.round(f.w)&&cv.height===Math.round(f.h)&&Math.abs(cv.getBoundingClientRect().top-f.y)<.1;},null,{polling:50});
      await advance(16);
      if(!await page.evaluate(()=>Math.abs(((f)=>HB.abq.projection.lens(f.W,f.H))(HB.abq.projection.aperture(innerWidth,innerHeight))-HB.abq.view.cam().ppm)<1e-6))
        throw Error('Brennweite beim Drehen');
      await snap('lens-'+width);
    }
    if (await page.evaluate(() => !flight.tookOff || flight.sandbags !== flight.L.sandbags - 1)) throw Error('Touchsteuerung');
    await tap('reset');
    await advance(120);
    if (await page.evaluate(() => flight.phase !== 'scout' || flight.sandbags !== flight.L.sandbags)) throw Error('Neustart per Touch');
    await page.setViewportSize({width:960,height:540});
    await page.waitForFunction(()=>{const f=HB.abq.projection.aperture(innerWidth,innerHeight,document.body.matches('.curve,.planning,.weighing')),cv=document.getElementById('cv');
      return cv.width===Math.round(f.w)&&cv.height===Math.round(f.h)&&Math.abs(cv.getBoundingClientRect().top-f.y)<.1;},null,{polling:50});
    await advance(160);
    await k.press('f'); await snap('selection');
    for (const [region,shot] of [['coast','bay'],['cappadocia','valley']]) {
      await tap('go-free');
      if(region==='coast')await snap('roam-choice');
      await tap('free-'+region); await advance(1900); await k.press('ArrowUp'); await advance(5100);
      if(!await page.evaluate(id=>flight.L.free && flight.L.id===id && flight.tookOff,region))throw Error('Freiflug '+region);
      await snap(shot);
      await k.press('f');
    }
    if(await page.locator('input[type=file],#mix,#files,#studio').count())throw Error('Werkstatt im Spiel');
    await tap('training');await snap('flight-menu');await tap('variants');await k.press('Escape');
    await tap('journey');
    await resizeAndDraw(390,844);await snap('menu-portrait');
    await resizeAndDraw(960,540);
    await k.press('Escape');
    const meteo=await page.evaluate(()=>{
      const sample={hourly:{time:['2026-03-03T07:00'],wind_speed_10m:[4],wind_direction_10m:[270]},hourly_units:{wind_speed_10m:'m/s'}};
      const profile=HB.abq.regions.imported(sample);
      sample.hourly_units.wind_speed_10m='km/h';
      try {HB.abq.regions.imported(sample);return false;}catch {return profile.layers[0].speed===4;}
    });
    if(!meteo)throw Error('Open-Meteo');
    await k.press('f');await k.press('4');await advance(160);
    if(!await page.evaluate(()=>!flight.L.free && flight.wind.wind(0,0,0).u<0))throw Error('Rundflug nach Freiflug');
    // Beim lokalen Standardlauf außerdem die einzelne HTML-Datei ohne externe Abrufe spielen.
    if (!process.env.URL) {
      require('node:child_process').execFileSync(process.execPath, [__dirname + '/bundle.js']);
      const packed = await b.newPage({ viewport: { width: 1280, height: 720 } });
      const url = new URL('dist/d-albuquerque.html?flug=box', page.url()).href;
      packed.on('pageerror', e => errors.push(e.message));
      await packed.route('**/*', req => {
        if (req.request().url() === url) return req.continue();
        errors.push('Externer Abruf ' + req.request().url().slice(0, 100));
        return req.abort();
      });
      await packed.goto(url);
      await packed.waitForFunction(() => window.HB?.abq?.createWindField(HB.abq.level.windProfile).real);
      await packed.evaluate(() => {
        const sim = HB.abq.sim, frame = sim.frame;
        sim.frame = (g, dt) => { frame(g, dt); window.flight = g; };
      });
      await packed.waitForFunction(()=>Object.keys(HB.abq.tune.localPlates).every(k=>HB.abq.images[k]?.ready));
      await packed.waitForFunction(() => window.flight?.pibals.length && flight.wind.real);
      await packed.keyboard.press('Space');
      await packed.waitForFunction(() => flight.tookOff && flight.st.balloon.altitude > 4);
      const screen = await packed.screenshot({path: out + '/standalone.jpg', quality: 84});
      if (process.env.PRINT_FRAMES) {
        for (const data of screen.toString('base64').match(/.{1,4096}/g)) console.log('frame-standalone ' + data);
      }
      console.log('Einzeldatei mit echtem Wind, ohne weitere Netzabrufe abgehoben');
      await packed.close();
    }
    // Identische Höhenwahl, unterschiedliche Prognose. R behält das Wetter,
    // ein neuer Morgen übernimmt keine Bewertung eines anderen Profils.
    await k.press('4');await advance(160);
    for(const day of [1,2]) {
      await k.press('n');await advance(7200);await snap('weather'+day);
      if(!await page.evaluate(day=>flight.L.morning===day && !flight.previous,day))throw Error('Falscher Morgen');
      await k.press('k');await advance(240);await k.press('Enter');
      await k.press('ArrowUp');await k.press('ArrowUp');
      await advance(240);await snap('weather'+day+'-old');
      await k.press(day===1?'ArrowUp':'ArrowDown');await advance(250);await snap('weather'+day+'-new');
      await k.press('Space');await advance(2900);await k.press('r');await advance(180);
      if(!await page.evaluate(day=>flight.L.morning===day && !flight.plan,day))throw Error('Wetter nach Neustart');
    }
    // Zwei zeitlich feste Analysen. Dieselbe Strecke, dieselben Eingaben wie in der Box.
    for(const [date,steps,descent] of [['2023-10-17',3,-105],['2024-10-13',4,0]]) {
      await k.press('f');await advance(120);
      await tap('training');await tap('variants');
      const rect=await page.locator('[data-morning="'+date+'"]').boundingBox();
      await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
      await advance(7000);
      if(!await page.evaluate(d=>flight.L.analysis===d && !!HB.abq.sim.reversal(flight) &&
         !flight.previous && flight.wind.real,date))throw Error('Windarchiv '+date);
      await snap('field-'+date);
      const ruler=await page.evaluate(()=>{const f=HB.abq.projection.aperture(innerWidth,innerHeight);
        const t=HB.abq.hud.geometry(flight,f.W,f.H,HB.abq.view);
        return {x:f.x+t.x*f.scale,y:f.y+t.y*f.scale,k:t.k*f.scale};});
      await page.touchscreen.tap(Math.round(ruler.x+20),Math.round(ruler.y-265*ruler.k));
      if(!await page.evaluate(()=>flight.requested===265))throw Error('Skala und Finger versetzt');
      await page.touchscreen.tap(Math.round(ruler.x+20),Math.round(ruler.y-55*ruler.k));
      if(!await page.evaluate(()=>flight.requested===55))throw Error('Rückkehr zur Starthöhe');
      await k.press('ArrowUp');
      await page.evaluate(()=>{
        for(let i=0;i<1000;i++){
          if(flight.st.balloon.x<-176 && HB.abq.sim.impact(flight).x<flight.L.target.x+3)return;
          window.advance(40,false);
        }
        throw Error('Archiv · Abwurfziel fehlt');
      });
      await k.press('m');
      for(let j=0;j<steps;j++)await k.press('ArrowUp');
      await page.evaluate(x=>{
        for(let i=0;i<2000;i++){
          if(flight.returning && flight.st.balloon.x>x && flight.st.balloon.vx>0)return;
          window.advance(40,false);
        }
        throw Error('Archiv · keine Rückkehr '+JSON.stringify(flight.result));
      },descent);
      for(let j=0;j<steps+2;j++)await k.press('ArrowDown');
      // Abfangen allein anhand des sichtbaren Tiefpunkts. Keine neue Flugautomatik.
      await k.press('i');
      await page.evaluate(()=>{
        for(let i=0;i<1000;i++){
          const b=flight.st.balloon;
          if(b.altitude<100 && b.vy<-1 && HB.abq.sim.recovery(flight)?.height<=10)return;
          window.advance(40,false);
        }
        throw Error('Tiefpunkt fehlt');
      });
      await k.press('ArrowUp');
      await page.evaluate(()=>{
        for(let i=0;i<800;i++){
          const b=flight.st.balloon;
          if(b.altitude<24 && b.vy>-.6 && !b.onGround)return;
          window.advance(40,false);
        }
        throw Error('Abfangen nicht gelungen');
      });
      await k.press('ArrowDown');await k.press('i');
      await follow('bag','s',40,'bag-'+date);
      await until('landing','land-'+date);
      const result=await page.evaluate(()=>flight.result);
      console.log('RESULT HRRR',date,JSON.stringify(result));
      if(!result?.success || !result.soft)throw Error('Archiv · weiche Landung verfehlt');
      await k.press('r');await advance(100);
      if(!await page.evaluate(d=>flight.L.analysis===d && flight.phase==='scout',date))throw Error('Archiv nach Neustart');
    }
    await k.press('n');await advance(100);
    if(!await page.evaluate(()=>flight.L.windProfile===HB.abq.level.windProfile))throw Error('Rückkehr zur Box');
    // Von Hand gezeichneter Kurs mit festgehaltenen Eingabezeiten.
    // Keine Abfrage der jeweils optimalen Position und kein Zugriff auf den Wind.
    await k.press('4');await advance(7000);await k.press('k');await advance(100);
    const press=async (key,n)=>{for(let i=0;i<n;i++)await k.press(key);};
    await k.press('Enter');await press('ArrowUp',2);await press('ArrowRight',17);
    await k.press('Enter');await press('ArrowDown',3);await press('ArrowRight',7);
    await k.press('Enter');await k.press('ArrowDown');await advance(180);await snap('study-chart');
    await k.press('Space');await advance(15360);await snap('study-marker');
    await k.press('m');await advance(1110);await press('ArrowUp',2);
    await advance(7530);await snap('study-loop');await advance(23500);
    await press('ArrowDown',3);await advance(6400);await snap('study-inbound');
    await advance(14940);await k.press('ArrowDown');await advance(1950);
    await k.press('s');await advance(7200);await snap('study-record');
    const measured=await page.evaluate(()=>({fixes:flight.plan.map(p=>p.end.x),result:flight.result}));
    console.log('RESULT Entwurf',JSON.stringify(measured));
    if(measured.fixes.length!==4 || !measured.result?.success)throw Error('Flug nach eigenem Entwurf');
    // Einen kurzen Ausschnitt über denselben Audiographen in einen Puffer rechnen.
    await page.reload();
    await page.waitForFunction(() => window.HB?.abq?.createWindField(HB.abq.level.windProfile).real, null, {polling:100});
    const clip = await page.evaluate(async () => {
      const rate = 24000;
      const offline = new OfflineAudioContext(2, 8*rate, rate);
      const Native = window.AudioContext;
      window.AudioContext = class { constructor() { return offline; } };
      const {audio,sim,level} = HB.abq;
      const g = sim.create(level,5);
      audio.start(); window.AudioContext = Native;
      sim.launch(g);
      audio.loops(true,false,0);
      audio.sky(g);
      const events = [
        [.21, () => audio.sky(g)],
        [1.22, () => audio.loops(false,false,0)],
        [3.8, () => audio.blip('sandbag')],
        [5.1, () => audio.blip('hit')],
        [6.8, () => audio.loops(false,true,0)],
        [7.3, () => audio.loops(false,false,0)],
      ];
      for (const [t,fn] of events) offline.suspend(t).then(() => { fn(); offline.resume(); });
      const rendered = await offline.startRendering();
      const l = rendered.getChannelData(0), r = rendered.getChannelData(1);
      const pcm = new Int16Array(l.length);
      let peak=0, sustained=0;
      for(let i=0;i<l.length;i++) {
        const sample=(l[i]+r[i])*.5;
        peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
        if(i>2*rate && i<3.6*rate)sustained=Math.max(sustained,Math.abs(sample));
        pcm[i]=Math.round(32767*sample);
      }
      let bytes='';
      for(const b of new Uint8Array(pcm.buffer))bytes+=String.fromCharCode(b);
      return {rate,peak,sustained,pcm:btoa(bytes)};
    });
    if (!(clip.peak<1 && clip.peak>.01 && clip.sustained>.005)) throw Error('Audiopegel');
    console.log('RESULT Audio', clip.peak, clip.sustained);
    const pcm = Buffer.from(clip.pcm,'base64');
    const header=Buffer.alloc(44);
    header.write('RIFF',0); header.writeUInt32LE(pcm.length+36,4); header.write('WAVEfmt ',8);
    header.writeUInt32LE(16,16); header.writeUInt16LE(1,20); header.writeUInt16LE(1,22);
    header.writeUInt32LE(clip.rate,24); header.writeUInt32LE(clip.rate*2,28);
    header.writeUInt16LE(2,32); header.writeUInt16LE(16,34); header.write('data',36); header.writeUInt32LE(pcm.length,40);
    const wav=Buffer.concat([header,pcm]);
    fs.writeFileSync(out+'/klang.wav',wav);
    if(process.env.PRINT_AUDIO)for(const data of wav.toString('base64').match(/.{1,4096}/g)) console.log('sound-clip '+data);
    // Der Spielerexport hat keinen Dateidialog. Im zweiten Lauf die Werkstatt bauen.
    await page.reload();
    await page.waitForFunction(()=>window.HB?.abq?.profiles,null,{polling:100});
    await advance(80);
    await k.press('4'); await k.press('f');
    if(!await page.evaluate(()=>document.querySelectorAll('#flights [data-done]').length===6))throw Error('Flugbuch nach Neuladen');
    const studio=out+'/studio.html';
    require('node:child_process').execFileSync(process.execPath,[__dirname+'/bundle.js',studio,'--studio']);
    await page.goto(require('node:url').pathToFileURL(studio).href);
    await page.waitForFunction(()=>window.HB?.abq?.profiles,null,{polling:100});
    await advance(80);await k.press('f');
    const lab=()=>page.locator('[data-panel="studio"]').click();
    await lab();await page.locator('#files summary').evaluate(el=>el.click());
    await page.locator('#weather').setInputFiles({name:'wind.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({layers:[{from:-100,to:null,speed:3.25}]}))});
    await page.waitForFunction(()=>document.getElementById('wind-name').textContent==='wind.json',null,{polling:50,timeout:3000});
    await page.locator('#panorama').setInputFiles(__dirname+'/../game/ridge.webp');
    await page.waitForFunction(()=>document.getElementById('photo-name').textContent==='ridge.webp',null,{polling:50,timeout:3000});
    await tap('studio-free');await advance(1600);
    if(!await page.evaluate(()=>HB.abq.images && document.getElementById('caption').dataset.place==='Panorama'))throw Error('Dateiimport');
    await k.press('4');await k.press('f');await lab();
    await page.evaluate(()=>{
      const begin=AudioBufferSourceNode.prototype.start;
      window.samples=0;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.loop && Math.abs(this.buffer.duration-8)<.001)window.samples++;
        return begin.apply(this,args);
      };
    });
    await page.locator('#files summary').evaluate(el=>el.click());
    await page.locator('#mix summary').evaluate(el=>el.click());
    await snap('mix');
    for(const slot of ['music','burner']) {
      const file=slot+'.wav';
      await page.locator('#in-'+slot).setInputFiles({name:file,mimeType:'audio/wav',buffer:wav});
      await page.waitForFunction(slot=>document.getElementById('name-'+slot).textContent===slot+'.wav',slot,{polling:50,timeout:6000});
    }
    await tap('audition'); await snap('listen');
    if(await page.evaluate(()=>window.samples)!==1)throw Error('Vorhören');
    await k.press('Escape');
    await k.press('Space');await advance(4900);
    if(await page.evaluate(()=>window.samples)!==2)throw Error('Eigener Brenner oder vorzeitige Musik');
    await k.press('ArrowUp');await k.press('ArrowUp');await advance(10800);
    // Ein zweiter kurzer Brennerstoß und der Musikeinsatz über dem Gegenwind.
    if(await page.evaluate(()=>window.samples)!==4)throw Error('Musikeinsatz '+await page.evaluate(()=>window.samples));
    await k.press('f');await lab();await tap('sound-clear');
    if(!await page.locator('#audition').isDisabled())throw Error('Eigene Tondateien entfernen');
    console.log('RESULT Musik und Brenner gesondert geladen, im Flug ausgelöst und entfernt');
    if (errors.length) throw Error(errors.join('\n'));
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
