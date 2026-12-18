// node prototypes/d-albuquerque/test/feel.test.js
const assert = require('node:assert/strict');
const path = require('node:path');
for(const f of ['../../../src/state','../../../src/physics/constants','../../../src/physics/atmosphere','../../../src/physics/balloon',
  '../game/wind','../game/tuning','../game/level','../game/sim','../game/autopilot']) require(path.resolve(__dirname,f));
const { level, sim:S, tuning:T }=globalThis.HB.abq;
const game = () => S.create(level,17);
const advance = (g,n) => { for(let i=0;i<n;i++) S.frame(g,1/60); };
{
  const g=game();
  advance(g,60);
  assert.ok(Object.keys(g.known).length);
  S.launch(g);
  const old=JSON.stringify(g), last=S.forecast(g).at(-1);
  assert.equal(JSON.stringify(g),old,'Vorschau verändert den Flug');
  advance(g,Math.round(T.preview.seconds*60));
  assert.ok(Math.abs(g.st.balloon.x-last.x)<0.2 && Math.abs(g.st.balloon.altitude-last.alt)<0.2);
  assert.ok(g.tookOff);
  const vy=g.st.balloon.vy, lift=g.st.derived.netKg;
  assert.ok(S.dropSandbag(g));
  assert.ok(Math.abs(g.st.derived.netKg-lift-level.sandbagKg)<1e-6);
  assert.equal(g.st.balloon.vy,vy,'Masse ändert sich sofort, Geschwindigkeit nicht');
  while(g.sandbags) S.dropSandbag(g);
  assert.equal(S.dropSandbag(g),false);
  assert.equal(g.drops.length,level.sandbags);
}

// Keine vorgegebenen Zustände. Nur antippen, wenn ein Hinweis aufleuchtet.
const sweep=Array.from({length:15},(_,i)=>[50,i/10]);
for (const [fps,lag] of [[30,0.2],[50,0.54],[60,0.9],[120,0.45],...sweep]) {
  const g=game(), b=g.st.balloon;
  let previous=null, due=0, keys=[], east=false, west=false;
  S.launch(g);
  for(let i=0;i<100*fps && g.phase==='fly';i++) {
    const cue=g.aid.cue;
    if(cue!==previous) { previous=cue; due=i+Math.round(lag*fps); }
    if(cue && i===due) {
      keys.push(cue);
      assert.ok(cue==='marker'? S.dropMarker(g):S.press(g,cue));
    }
    S.frame(g,1/fps);
    if(b.vx>1)east=true;
    if(east && b.vx<-1)west=true;
    g.events.length=0;
  }
  assert.deepEqual(keys,['marker','burn','vent','burn']);
  assert.ok(east && west);
  // Am Rand des Zeitfensters auch Fehlschläge protokollieren.
  if(lag<=1.2)assert.equal(g.result?.stars,3,JSON.stringify({fps,lag,result:g.result}));
  assert.ok(g.simT/level.timeScale>=60 && g.simT/level.timeScale<=90);
  console.log('Timing',fps,lag,g.result?.stars,g.result?.reason,(g.simT/level.timeScale).toFixed(2));
}
{
  const g=game();
  g.aid.enabled=false;
  S.launch(g);
  advance(g,120);
  assert.equal(S.press(g,'burn'),false);
  assert.equal(g.dose,null);
  g.ctl.burner=true;
  const before=g.st.balloon.innerTemp;
  advance(g,10);
  assert.ok(g.st.balloon.innerTemp>before);
}

// Freie Fahrt nach Uhr. Keine Abfrage eines Hinweises, kein Autopilot.
// Je Schritt 20 ms am Bildschirm. Start, Abwurf, Aufstieg, Ventil, Abfangen.
{
  const g=game();
  g.aid.enabled=false;
  S.launch(g);
  for(let n=0;n<4500 && g.phase==='fly';n++) {
    if(n===800)assert.ok(S.dropMarker(g));
    g.ctl.burner=(n>=930 && n<1045)||(n>=2690 && n<2820);
    g.ctl.vent=n>=1950 && n<1975;
    S.frame(g,0.02);
    assert.equal(g.dose,null);
    g.events.length=0;
  }
  assert.equal(g.result?.stars,3,JSON.stringify(g.result));
  assert.ok(g.result.soft && g.result.marker<level.target.center && g.closest<T.route.poleCenter);
  console.log('Freie Fahrt',g.result);
}
