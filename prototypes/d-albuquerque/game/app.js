// Verdrahtung: Eingaben, Spielschleife, Ereignisse → Klang, Effekte, Sätze, Ergebnis.
(function (HB) {
  'use strict';
  const T = HB.abq.tune, S = HB.abq.sim, V = HB.abq.view, AU = HB.abq.audio, $ = (id) => document.getElementById(id);
  const E = T.feedback;
  const cv = $('cv'), ctx = cv.getContext('2d');
  const Replay = HB.abq.replay;
  let paused=false, redraw=false, wasQuiet=false;
  let scene, focused = true, archive, player = null, quiet = false;
  function setQuiet(on) {
    quiet = on;
    $('eye').setAttribute('aria-pressed',String(on));
    $('eye').title=(on?'Instrumente einblenden':'Instrumente ausblenden')+' (H)';
    document.body.classList.toggle('quiet', quiet);
  }
  $('eye').onclick=()=>{setQuiet(!quiet);cv.focus();};
  let ignition = 0, assist = T.trim.enabled, trim, aim, aimTime;
  let details = false, pulse = 0, message = '', messageTime = 0;
  function toggleInfo() {
    details = !details; document.body.classList.toggle('readings',details); $('info').setAttribute('aria-pressed', details);
  }
  $('info').onclick = toggleInfo;
  function soundLabels() {
    const muted=AU.muted;
    $('sound').setAttribute('aria-pressed', muted);
    $('sound').setAttribute('aria-label', muted ? 'Ton einschalten' : 'Stummschalten');
    $('music').setAttribute('aria-pressed',AU.music);
    $('music').hidden=!AU.album && !$('studio');
    $('music').textContent=AU.music?'Musik an':'Musik aus';
  }
  function toggleSound() {
    AU.start();AU.mute();soundLabels();
  }
  $('sound').onclick = toggleSound;
  $('music').onclick=()=>{AU.toggleMusic();soundLabels();};
  soundLabels();
  if($('studio'))AU.bind();
  document.documentElement.style.setProperty('--fade', E.fade + 's');
  let refreshHall=true;
  let W = 0, H = 0, g, keys = {}, pad = { burn: false, vent: false }, ap = null;

  // Der Wechsel zwischen den Versuchen erfordert keine neue Seite.
  const Lessons=HB.abq.lessons, survey=HB.abq.survey, Low=HB.abq.low, Curve=HB.abq.curve;
  let load=HB.abq.level.sandbags;
  const previousFlights=new Map(), completed=new Set();
  const legs=['box',...Object.keys(T.itinerary)];
  const Log=HB.abq.log, journeys=Log.route,Guide=HB.abq.guide;
  const stages={
    salt:['Salzsee','06.08   /   Versuch 01   ·   Feld 14–25 m'],
    skim:['Salzsee','06.37   /   Versuch 02   ·   h ≤ 5 m'],
    rescue:['Salzsee','07.12   /   Versuch 03   ·   Δm = −15 kg'],
    box:['Albuquerque','08.20   /   Marker   ·   Rückkehr'],
    coast:['Kalifornische Küste','11.35   /   Seewind   ·   Abdrift'],
    tuebingen:['Tübingen','14.15   /   Neckartal   ·   Wipfel 42 m'],
    cappadocia:['Kappadokien','16.10   /   Talwind   ·   Schichtwechsel'],
    bhutan:['Bhutan','17.25   /   Grathöhe 83 m'],
    tibet:['Tibet','18.06   /   Pässe 148 m und 331 m'],
    hover:['Salzsee','60 s   ·   h < 3 m   ·   3 Heizstöße'],
  };
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Nur der veränderte Text gleitet. Messwerte dürfen die Bewegung
  // nicht bei jedem neuen Nachkommawert erneut starten.
  function captionText(note){
    const el=$('caption'),old=el.textContent;
    if(old===note)return;
    const same=old && old.replace(/[0-9.,]+/g,'')===note.replace(/[0-9.,]+/g,'');
    el.textContent=note;
    if(still || !note || same || !el.animate)return;
    el.getAnimations().forEach(a=>a.cancel());
    const place=el.hasAttribute('data-place');
    el.animate([{opacity:0,translate:'0 '+(place?16:9)+'px'},{opacity:1,translate:'0 0'}],
      {duration:place?820:390,easing:'cubic-bezier(.2,.7,.25,1)',id:'flight-caption'});
  }
  const routes=[...Lessons.order,...legs.slice(1),...Object.keys(T.crossings),...Low.ids,'hover'];
  const logKey='hb.albuquerque.completed.v1';
  try {
    const saved=JSON.parse(localStorage.getItem(logKey));
    if(Array.isArray(saved))for(const id of saved)if(routes.includes(id))completed.add(id);
  } catch { /* Auch offline ohne lokalen Speicher spielbar. */ }
  function complete(id) {
    if(completed.has(id))return;
    completed.add(id);
    try {localStorage.setItem(logKey,JSON.stringify([...completed]));} catch {}
  }
  const nextLeg=()=>!ap && g.result?.success && journeys.includes(route) && (HB.abq.profiles || g.L.low)
    ? journeys[journeys.indexOf(route)+1] ?? 'free' : null;
  let freeLevel=null,sceneDef=null,day=0;
  const recordKey=()=>route==='box'?route+'-'+day:route;
  function chooseMorning(index) {
    if(menu)showMenu(false);
    day=index;
    route='box';cv.focus();newGame(false);
  }
  const changeWind=()=>chooseMorning((day+1)%T.mornings.length);
  $('go-wind-day').onclick=changeWind;
  T.mornings.forEach((m,index)=>{
    if(!m.date)return;
    const button=document.createElement('button');
    button.textContent=m.label;
    button.dataset.morning=m.date;
    button.onclick=()=>chooseMorning(index);
    $('archive').append(button);
  });
  const panels=[...$('flights').querySelectorAll('section')];
  const tabs=[...$('flights').querySelectorAll('[data-panel]')];
  const search=new URL(location.href).searchParams, direct=search.get('flug');
  const first='salt';
  let exercise=null, route=routes.includes(direct)||direct==='free'?direct:first, menu=false, panel='chapters', beforeMenu=false;
  let curve=null,fromPause=false,inLab=false;
  function showPanel(id,focus=true) {
    panel=id;
    for(const entry of panels)entry.hidden=entry.id!==id;
    const group=id==='explore'?'chapters':id==='alternatives'?'practice':id;
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.panel===group));
    const nested=id==='explore'||id==='alternatives';
    $('back').textContent=nested?'← Zurück':g.phase==='fly' && !exercise?'← Fortsetzen':'← Zurück';
    $('flights').scrollTop=0;
    if(id==='guide') {
      $('guide-title').textContent=route==='free'?g.L.label:Log.name(route)||$('go-'+route).querySelector('span').textContent;
      const paragraphs=Guide.lines(route,g,assist).map(line=>{
        const p=document.createElement('p');p.textContent=line;return p;
      });
      $('guide-body').replaceChildren(...paragraphs);
      $('watch').hidden=route!=='box'||day!==0||g.phase!=='scout';
    }
    if(id==='journal-page')Log.render(completed,key=>{
      if(key.startsWith('free-'))select('free',HB.abq.regions.roam(key.slice(5),HB.abq.level,null,null));
      else select(key);
    });
    if(focus && id!=='journal-page')$(id).querySelector('button:not([hidden])')?.focus({preventScroll:true});
  }
  function showMenu(open) {
    if(!g || menu===open)return;
    if(open)fromPause=paused;
    if(open && paused)setPaused(false);
    menu=open;
    AU.menu(open || paused,!paused && !fromPause);
    $('flights').hidden=!open;
    $('menu').setAttribute('aria-expanded',open);
    for(const el of document.querySelectorAll('body > :is(canvas, .tools, .corner, #result, #resume, #rest)'))el.inert=open;
    if(open) {
      beforeMenu=quiet;setQuiet(false);
      keys={};pad.burn=pad.vent=false;pulse=0;AU.loops(false,false,0);
      for(const id of routes) {
        const btn=$('go-'+id);
        btn.toggleAttribute('data-done',completed.has(id));
        btn.setAttribute('aria-label',[...btn.children].filter(el=>!el.classList.contains('order')).map(el=>el.textContent).join('. ')+(completed.has(id)?' Erledigt.':''));
        if(id===route)btn.setAttribute('aria-current','step');
        else btn.removeAttribute('aria-current');
      }
      if(route==='free')$('go-free').setAttribute('aria-current','step');
      else $('go-free').removeAttribute('aria-current');
      $('next-weather').textContent=T.mornings[(day+1)%T.mornings.length].label;
      showPanel(exercise || route==='hover'?'practice':'chapters',false);
      $('back').focus({preventScroll:true});
    } else {
      setQuiet(beforeMenu);
      if(fromPause){fromPause=false;setPaused(true);}
      (paused?$('resume'):cv).focus();
    }
  }
  function back() {
    if(panel==='explore')return showPanel('chapters');
    if(panel==='alternatives')return showPanel('practice');
    showMenu(false);
  }
  for(const tab of tabs)tab.onclick=()=>showPanel(tab.dataset.panel);
  $('menu').onclick=$('rest-flights').onclick=()=>showMenu(true);
  $('guide-close').onclick=()=>showMenu(false);
  $('watch').onclick=()=>{showMenu(false);AU.start();newGame(true);};
  $('back').onclick=back;
  $('go-free').onclick=()=>showPanel('explore');
  $('variants').onclick=()=>showPanel('alternatives');
  for(const button of $('explore').querySelectorAll('[data-place]'))button.onclick=()=>{
    if(HB.abq.profiles)select('free',HB.abq.regions.roam(button.dataset.place,HB.abq.level,null,null));
  };
  if($('studio'))HB.abq.regions.bind(level=>select('free',level));
  for(const id of routes)$('go-'+id).onclick=()=>select(id);
  if(location.protocol==='file:' && !globalThis.HB_PACKAGE) {
    for(const id of [...Object.keys(T.itinerary),'free'])$('go-'+id).hidden=true;
  }
  function select(id,level) {
    if((T.itinerary[id] || id==='free') && !HB.abq.profiles)return;
    if(id==='free')freeLevel=level??HB.abq.regions.roam('albuquerque',HB.abq.level,null,null);
    if(menu)showMenu(false);
    $('cv').focus();
    route=id;
    if(id==='box')day=0;
    newGame(false);
  }
  function tryAction() {
    AU.start();
    if(exercise.finished)return select(Lessons.next(exercise));
    Lessons.act(exercise);
  }
  $('exercise-act').onclick=tryAction;
  function lessonLoop(dt) {
    const p=exercise,b=g.st.balloon;
    const finished=p.finished;
    Lessons.frame(p,dt);
    for(const e of g.events) {
      if(e.type==='sandbag') { AU.blip('sandbag'); V.burst(b.x,b.altitude,'sand',E.dust); }
      if(e.type==='touchdown') { AU.blip('bump'); V.bump(Math.min(1,e.speed/E.fullBump)); }
    }
    g.events.length=0;
    if(!finished && p.success){complete(p.id);AU.blip('hit');}
    AU.sky(g);
    AU.loops(focused && g.ctl.burner && !g.trimming,focused && g.ctl.vent && !g.trimming,0);
    const action=Lessons.button(p), caption=Lessons.prompt(p);
    $('exercise-act').disabled=p.acted && !p.finished;
    $('exercise-act').hidden=!action;
    $('exercise-key').textContent=p.finished?'↵':p.id==='weight'?'S':'↑';
    if($('exercise-label').textContent!==action)$('exercise-label').textContent=action;
    captionText(caption);
    $('caption').toggleAttribute('data-still',p.finished);
    V.respond(g,dt);
    V.updateCamera(g,W,H,dt);
    V.draw(ctx,g,W,H,dt,true);
    if(!quiet)Lessons.draw(ctx,p,W,H,V);
  }

  function resize() {
    const nativeRatio=window.devicePixelRatio || 1;
    refreshHall=redraw=true;
    const body=document.body, panel=body.matches('.planning,.curve,.weighing');
    const frame=HB.abq.projection.aperture(innerWidth,innerHeight,panel);
    W=frame.W;H=frame.H;
    const dpr=Math.min(nativeRatio,Math.sqrt(15000000/(frame.w*frame.h)));
    for(const key of ['x','y','w','h'])body.style.setProperty('--film-'+key,frame[key]+'px');
    body.classList.toggle('matte',frame.y>=58);
    body.classList.toggle('tall-matte',frame.y>=122);
    cv.width=Math.round(frame.w*dpr);cv.height=Math.round(frame.h*dpr);
    ctx.setTransform(cv.width/W,0,0,cv.height/H,0,0);
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
  }
  window.addEventListener('resize', resize); resize();

  function setPaused(on) {
    if(on===paused || (on && (!g || g.phase!=='fly' || chart || curve || menu || weighing || exercise || player)))return;
    if(on){wasQuiet=quiet;setQuiet(false);}
    paused=on;
    keys={};pad.burn=pad.vent=false;pulse=0;
    AU.loops(false,false,0);AU.menu(on,!paused);
    document.body.classList.toggle('suspended',on);
    $('resume').hidden=!on;
    $('rest').hidden=!on;
    $('recording').hidden=!on || !AU.track;
    if(on && AU.track)$('recording').textContent='Brian Eno · '+AU.track;
    if(on)$('rest-hint').textContent=Guide.explain(route,g,assist);
    $('save-photo').innerHTML='<kbd>C</kbd>Foto speichern';
    if(on){redraw=true;$('resume').focus();}
    else {setQuiet(wasQuiet);cv.focus();}
  }
  $('suspend').onclick=()=>setPaused(true);
  $('resume').onclick=()=>setPaused(false);
  const lab=HB.abq.lab.attach(closeLab);
  function showLab(){
    if(!paused && !menu)setPaused(true);
    if(!paused && !menu)return;
    inLab=true;document.body.classList.add('in-lab');lab.open(g);
  }
  function closeLab(){
    inLab=false;$('lab').hidden=true;document.body.classList.remove('in-lab');
    (menu?$('weigh-air'):$('resume')).focus({preventScroll:true});
  }
  $('lab-open').onclick=showLab;
  $('weigh-air').onclick=showLab;
  function photograph() {
    if(!paused && !player)return;
    const frame=player?Replay.sample(player,g):g;
    V.updateCamera(frame,W,H,0);
    V.draw(ctx,frame,W,H,0,true);
    redraw=true;
    const label=player?$('replay-photo'):$('save-photo');
    try {
      const link=document.createElement('a');
      const time=Math.floor(frame.simT);
      link.download='Ballon-'+g.L.id+'-'+time+'s.jpg';
      link.href=cv.toDataURL('image/jpeg',.97);
      document.body.append(link);link.click();link.remove();
      if(label && !player)label.textContent='Foto erstellt';
    }catch{
      if(label)label.textContent='Foto nicht verfügbar';
    }
  }
  $('save-photo').onclick=photograph;

  // Der Zwischenraum gehört noch zur Fahrt. Erst bei völlig schwarzem
  // Bild wechselt die Landschaft. Die Aufnahme spielt unterdessen weiter.
  const veil=$('eclipse');
  let passage=null;
  function onward(){return route!=='tibet' && (route!=='box'||!day) && nextLeg();}
  function dissolve(dt){
    if(!passage && g.phase==='done' && g.phaseT>=2.8 && onward()){
      passage={clock:0,id:onward(),changed:false,...AU.passage()};
      veil.hidden=false;cv.focus();
    }
    if(!passage)return;
    const p=passage;
    p.clock+=dt;
    const opacity=Math.min(1,p.clock/p.dark,Math.max(0,(p.clear-p.clock)/(p.clear-p.open)));
    veil.style.opacity=opacity*opacity*(3-2*opacity);
    if(!p.changed && p.clock>=(p.dark+p.open)*.5){
      p.changed=true;
      select(p.id);
      passage=p;veil.hidden=false;
    }
    if(p.clock>=p.clear){passage=null;veil.hidden=true;}
  }
  function newGame(auto) {
    passage=null;veil.hidden=true;
    document.body.classList.remove('settled','first-air');
    document.body.classList.toggle('opening',!auto && route==='salt');
    setPaused(false);
    $('suspend').hidden=true;
    if(auto){route='box';day=0;}
    AU.reset();
    archive = Replay.create(); player = null; $('playback').hidden = true; setQuiet(false);
    AU.loops(false, false, 0);
    ignition = pulse = messageTime = 0; keys = {}; pad.burn = pad.vent = false;
    $('info').hidden = false;
    const opening=Low.ids.includes(route)||route==='hover'?Low.create(route):null;
    const level=opening?opening.L:route==='free'?freeLevel:T.itinerary[route]||T.crossings[route]?HB.abq.regions.leg(route):route==='box'?HB.abq.regions.morning(day):HB.abq.level;
    exercise=level.low || level.free || level.leg || route==='box'?null:Lessons.create(route,level);
    g=opening || exercise?.g || S.create(level);
    if(!exercise && !auto && !opening) {
      S.setLoad(g,load);
      if(!g.L.free)g.previous=previousFlights.get(recordKey());
    }
    $('load').textContent='Ballast · '+g.sandbags*g.L.sandbagKg+' kg';
    $('b-pibal').innerHTML='<kbd>P</kbd>Windsonde';
    $('b-load').hidden=!!auto;
    trim = assist && !auto && !opening ? HB.abq.trim.create(g.L) : null;
    aim = null; aimTime = 0;
    g.requested=trim?.target;
    $('assist').hidden = !!auto || !!opening;
    $('assist').setAttribute('aria-pressed', assist);
    modeLabel();
    if (level.scene!==sceneDef) {
      sceneDef=level.scene; scene=HB.abq.createScene(cv,sceneDef);
    }
    V.reset(); V.setScene(scene);
    ap = auto ? HB.abq.autopilot.create() : null;
    $('result').hidden = true; $('scout').hidden = false; $('pad').hidden = true; $('reset').hidden = true;
    $('caption').textContent = '';
    $('caption').removeAttribute('data-still');
    $('caption').setAttribute('aria-live','polite');
    delete $('caption').dataset.place;
    const label=level.free || level.leg || opening ? level.label : 'Albuquerque';
    const tag=stages[route];
    delete $('caption').dataset.measure;
    $('caption').dataset.record=tag?.[1]??'';
    if(!exercise && !auto)$('caption').dataset.place=(tag?.[0]??label)+(day && route==='box'?' · '+T.mornings[day].label:'');
    document.body.dataset.route=route;
    cv.setAttribute('aria-label',exercise?Lessons.prompt(exercise):briefing(g).replace('\n',' '));
    cv.setAttribute('aria-description',opening?'Die Flugkurve zeigt den Einfluss des gewählten Zeitpunkts.':
      exercise?'Benutze die angezeigte Taste.':'Klicken oder ziehen, um eine Höhe zu wählen.');
    $('b-pibal').disabled = false;
    $('exercise').hidden=!exercise;
    $('pulses').hidden=!opening;
    document.body.classList.toggle('low',!!opening);
    if(opening) {
      $('scout').hidden=true;
      pulseControls();
    }
    $('menu').hidden=false;
    if(exercise) {
      $('scout').hidden=true; $('assist').hidden=true; $('info').hidden=true;
      $('reset').hidden=false;
    }
  }

  function notice(text) {
    message = text; messageTime = E.notice;
  }

  // Im Nahflug wird genau ein weiterer Handgriff ausgelöst oder geplant.
  function pulseControls() {
    const p=g.low,d=g.L.low,ready=g.phase==='scout';
    const firstFlight=g.L.id==='salt' && g.phase==='fly';
    const lifting=firstFlight && (!g.tookOff || p.tick*S.DT<2.6);
    document.body.classList.toggle('opening',g.L.id==='salt' && (ready || lifting));
    document.body.classList.toggle('first-air',firstFlight && !lifting);
    const left=d.duration?d.count-1-p.burns.length:0;
    const used=d.duration?!left:p.when!=null;
    const set=(id,txt)=>{if($(id).textContent!==txt)$(id).textContent=txt;};
    set('pulse-key',ready?'↑':d.key);
    set('pulse-label',ready?(d.approach?'Anflug starten':'Abheben'):d.duration?
      left+(left===1?' Heizstoß':' Heizstöße'):d.tool);
    $('pulse-button').disabled=!!d.duration && !ready && (!g.tookOff || p.tick<p.first);
    set('pulse-plan-label',ready?'Flug planen':'Flugkurve');
    $('pulse-button').hidden=used || lifting;
    $('pulse-clock').hidden=ready;
    if(!ready)set('pulse-clock',d.duration?Low.dec(g.airtime||0)+(W<520?' s':' / 60 s'):Low.dec(p.tick*S.DT)+' s');
    $('pulse-note').hidden=!used;
    if(used)set('pulse-note',d.duration?'3 von 3 Heizstößen':({vent:'Ventil',heat:'Heizstoß',bag:'Abwurf'})[d.action]+' bei '+Low.dec(p.when*S.DT)+' s');
    captionText(lifting || (ready && g.L.id==='salt')?'':Low.hint(g));
    if(g.phase==='fly' && !d.duration && g.tookOff && p.tick*S.DT>3.9){
      const b=g.st.balloon;
      const value='T  '+Low.dec(b.innerTemp-273.15)+' °C     vᵧ  '+(b.vy<0?'−':'+')+Low.dec(b.vy)+' m/s';
      if($('caption').dataset.measure!==value)$('caption').dataset.measure=value;
    }else if($('caption').hasAttribute('data-measure'))delete $('caption').dataset.measure;
  }
  function pulseStart(at=null) {
    Low.start(g,at);delete $('caption').dataset.place;
    $('suspend').hidden=false;$('reset').hidden=false;
    pulseControls();cv.focus();
  }
  function doPulse() {
    if(paused || menu || curve || !g.L.low || player)return;
    AU.start();
    if(g.phase==='scout')return pulseStart();
    if(g.phase==='fly')Low.act(g);
  }
  function drawCurve() {
    V.updateCamera(g,W,H,0);V.draw(ctx,g,W,H,0,true,true);
    Curve.draw(ctx,curve,W,H);
    const slider=$('pulse-time');
    slider.min=curve.min;slider.max=curve.max;
    slider.value=curve.at;
    slider.setAttribute('aria-valuetext',Curve.title(curve));
    $('curve-title').textContent=Curve.title(curve);
    $('curve-result').textContent=Curve.result(curve);
    $('curve-result').toggleAttribute('data-hit',curve.preview.result.success);
    $('curve-reference').hidden=curve.times?curve.live && g.low.burns.length>0:!curve.canCompare;
    $('curve-reference').textContent=curve.times?(curve.index?'2. Heizstoß wählen':'3. Heizstoß wählen'):
      curve.original===curve.bare?'Mit eigenem Flug vergleichen':'Ohne Eingriff vergleichen';
  }
  function openCurve() {
    if(!g?.L.low || curve || menu || player || paused)return;
    curve=Low.experiment(g);
    curve.canCompare=curve.review && curve.original!==curve.bare;
    curve.actual=curve.original;
    setQuiet(false);
    AU.loops(false,false,0); AU.menu(true,true);
    document.body.classList.add('curve');resize();
    $('curve-tip').textContent=curve.times?'Verschiebe die beiden Heizstöße. Die Zeit zählt ab dem Abheben.':
      'Verschiebe den Zeitpunkt und beobachte die Landung.';
    $('curve').hidden=false;$('curve-commit').textContent=curve.live?'Übernehmen':
      curve.review && g.phase==='fly'?'Neu fliegen':'So fliegen';
    drawCurve();$('pulse-time').focus({preventScroll:true});
  }
  function closeCurve(fly) {
    if(!curve)return;
    const {review,live}=curve,at=curve.times??curve.at;curve=null;
    $('curve').hidden=true;document.body.classList.remove('curve');resize();
    keys={};AU.menu(false);cv.focus();
    if(!fly)return;
    AU.start();
    if(review)newGame(false);
    if(live)Low.setTime(g,at);
    else pulseStart(at);
  }
  function curveKey(k) {
    if(k==='escape'||k==='k')return closeCurve(false);
    if(k==='enter'||k===' ')return closeCurve(true);
    const direction={'arrowleft':-1,'arrowright':1,'arrowdown':-1,'arrowup':1}[k];
    if(direction){Low.move(curve,curve.at+direction*T.low.step);drawCurve();}
  }
  $('pulse-button').onclick=doPulse;
  $('pulse-plan').onclick=openCurve;
  $('curve-back').onclick=()=>closeCurve(false);
  $('curve-use').onclick=()=>closeCurve(true);
  $('curve-reference').onclick=()=>{
    if(curve.times)HB.abq.hover.switchTo(curve,1-curve.index);
    else curve.original=curve.original===curve.bare?curve.actual:curve.bare;
    drawCurve();$('pulse-time').focus({preventScroll:true});
  };
  $('pulse-time').oninput=e=>{Low.move(curve,Number(e.target.value));drawCurve();};

  // ---------- Eingabe ----------
  // Ein- und Ausladen ändert den eigenen Ballon. Die Uhr der Sonde ruht.
  const Load=HB.abq.loadout;
  let weighing=false;
  function showLoad(on) {
    if(ap || g.phase!=='scout' || exercise)return;
    weighing=on;
    if(on)setQuiet(false);
    keys={};pad.burn=pad.vent=false;AU.menu(on,!paused);
    document.body.classList.toggle('weighing',on);resize();
    $('hangar').hidden=!on;
    if(on) {
      Load.display(g);refreshHall=true;
      $('hangar').scrollTop=0;
    }
    cv.focus();
  }
  function changeLoad(delta) {
    if(!weighing || !S.setLoad(g,g.sandbags+delta))return;
    load=g.sandbags;g.plan=null;
    $('load').textContent='Ballast · '+load*g.L.sandbagKg+' kg';
    Load.display(g);refreshHall=true;
    cv.focus();
  }
  function loadKey(k){
    if(['escape','g','enter',' '].includes(k))showLoad(false);
    if(k==='arrowleft' || k==='-')changeLoad(-1);
    if(k==='arrowright' || k==='+')changeLoad(1);
  }
  $('b-load').onclick=()=>showLoad(true);
  $('unload').onclick=()=>changeLoad(-1);
  $('add-load').onclick=()=>changeLoad(1);
  $('weighed').onclick=()=>showLoad(false);
  function paintHall(){
    if(!refreshHall)return;
    V.updateCamera(g,W,H,0);
    const cam=V.cam();
    scene.setRiver(null);
    scene.setCamera(cam.x+T.hangar.viewX*W/cam.ppm,cam.alt,cam.ppm);
    scene.setTime(0);
    scene.draw(W,H);
    scene.drawFront();
    Load.hangar(ctx,g,W,H);
    refreshHall=Object.values(HB.abq.images).some(img=>!img.ready && !img.complete);
  }
  function readWind() {
    if(ap || g.phase==='done')return;
    if(g.phase==='scout')S.releasePibal(g);
    survey.pulse(g);
  }
  // Karte und Flug teilen nur den ersten Höhenwunsch und die gezeichnete Spur.
  const Plan=HB.abq.plan,Chart=HB.abq.chart;
  let chart=null;
  function showChart() {
    if(menu || ap || exercise || player || g.phase==='done' || chart)return;
    if(!trim){readWind();return;}
    chart=Plan.create(g,trim,ignition);
    keys={};pad.burn=pad.vent=false;pulse=0;
    setQuiet(false);
    AU.loops(false,false,0);AU.menu(true,true);
    document.body.classList.add('planning');resize();
    $('map-controls').hidden=false;
    $('use-label').textContent=g.phase==='scout'?'Abheben':'Weiter';
    cv.focus();
  }
  function hideChart(use) {
    if(!chart)return;
    if(use) {
      Plan.refresh(chart,g);
      const path=Plan.trace(chart);
      if(!path.length)return;
      g.plan=path;
      HB.abq.trim.set(trim,path[0].target,g.phaseT,g.phase==='fly');
      g.requested=trim.target;
      if(g.phase==='scout')ignite();
    }
    chart=null;keys={};AU.menu(false);cv.focus();
    document.body.classList.remove('planning');resize();$('map-controls').hidden=true;
  }
  function mapKey(k) {
    if(k==='escape' || k==='k')hideChart(false);
    else if(k===' ')hideChart(true);
    else if(k==='enter')Plan.pin(chart,g);
    else if(k==='backspace')Plan.undo(chart);
    else if(k==='arrowup' || k==='arrowdown')Plan.adjust(chart,k==='arrowup'?1:-1);
    else if(k==='arrowright' || k==='arrowleft')Plan.span(chart,chart.seconds+(k==='arrowright'?1:-1));
    else if(k==='p' && g.phase==='scout')S.releasePibal(g);
  }
  function mapFrame(dt) {
    // Am Boden läuft die Sonde weiter. In der Luft bleibt auch die Thermik stehen.
    if(g.phase==='scout') {
      S.frame(g,dt);survey.tick(g,dt);
      for(const e of g.events)handle(e);
      g.events.length=0;
    }
    V.updateCamera(g,W,H,0);
    V.draw(ctx,g,W,H,0,true,true);
    chart.age+=dt;
    Chart.draw(ctx,chart,g,W,H);
    $('map-pin').disabled=chart.preview.unknown || chart.preview.landed || chart.pins.length>=T.plan.pins;
    $('map-undo').disabled=!chart.pins.length;
    $('map-use').disabled=!chart.pins.length && !chart.preview.end.t;
  }
  $('b-chart').onclick=showChart;
  $('b-survey').onclick=showChart;
  $('map-pin').onclick=()=>{Plan.pin(chart,g);cv.focus();};
  $('map-undo').onclick=()=>{Plan.undo(chart);cv.focus();};
  $('map-use').onclick=()=>{AU.start();hideChart(true);};
  $('map-close').onclick=()=>hideChart(false);
  function modeLabel() {
    $('mode').textContent=assist?'Höhenhilfe':'Handflug';
    $('b-chart').hidden=!trim;
    $('b-survey').innerHTML=trim?'<kbd>K</kbd>Karte':'<kbd>P</kbd>Wind';
    $('burn-label').textContent=trim?'Höher':'Brenner';
    $('vent-label').textContent=trim?'Tiefer':'Ventil';
  }
  function ignite() {
    S.launch(g);g.elapsed=0;delete $('caption').dataset.place;
    // Beim Abheben gehört die erste Spur der Sonde. Erst ein eigener Eingriff
    // zeichnet die nächste Schätzung ein.
    g.lastRequest=trim?.target;g.lastDrop=g.drops.length;
    if(g.scan)g.scan.age=Math.max(g.scan.age,T.survey.hold-T.survey.fade);
    $('assist').hidden = true;
    messageTime=0;
    ignition = T.start.impulse;
  }

  function toggleAssist() {
    if (g.phase !== 'scout' || ap) return;
    assist = !assist; trim = assist ? HB.abq.trim.create(g.L) : null;
    g.requested=trim?.target;g.plan=null;
    $('assist').setAttribute('aria-pressed', assist);
    modeLabel();
  }
  $('assist').onclick = toggleAssist;
  function choose(dir) {
    if (paused || g.phase !== 'fly') return;
    if(dir<0)ignition=0;
    if (trim) { HB.abq.trim.choose(trim,dir,g.phaseT);g.requested=trim.target; }
    else pulse = dir * T.feel.tap; // Auch zwei Tastaturereignisse zwischen zwei Bildern ergeben einen kurzen Ventil- oder Feuerstoß.
  }
  let ladderDrag=false;
  function altitude(e,initial=false) {
    if(weighing || paused)return;
    const rect=cv.getBoundingClientRect();
    e={clientX:(e.clientX-rect.left)*W/rect.width,clientY:(e.clientY-rect.top)*H/rect.height};
    if(curve){Curve.drag(curve,e);drawCurve();return;}
    if(chart)return Chart.drag(chart,e,initial);
    if(!g || !trim || exercise || ap || player || menu || g.phase==='done' || !V.cam())return;
    const scale=HB.abq.hud.geometry(g,W,H,V);
    if(initial)ladderDrag=!quiet && e.clientX<=scale.x+T.instruments.tapColumn;
    const hRaw=ladderDrag?(scale.y-e.clientY)/scale.k:(V.toScreen(0,0,W,H)[1]-e.clientY)/V.cam().ppm;
    let h=Math.round(hRaw/T.trim.snap)*T.trim.snap;
    if(g.phase==='scout')h=Math.max(T.trim.approach,h);
    HB.abq.trim.set(trim,h,g.phaseT,g.phase==='fly');
    g.requested=trim.target;
  }
  cv.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    cv.setPointerCapture(e.pointerId);altitude(e,true);
  });
  cv.addEventListener('pointermove',e=>{if(cv.hasPointerCapture(e.pointerId))altitude(e);});
  function down(k) {
    AU.start();
    if(k==='?' && !chart && !curve && !weighing) {
      if(menu && panel==='guide')return showMenu(false);
      showMenu(true);return showPanel('guide',false);
    }
    if(paused) {
      if(k==='f')return showMenu(true);
      if(k==='q')return toggleSound();
      if(k==='u')return showLab();
      if(k==='c')return photograph();
      if(k==='escape' || k==='enter' || k===' ')setPaused(false);
      else if(k==='r')newGame(false);
      return;
    }
    if(weighing)return loadKey(k);
    if(chart)return mapKey(k);
    if(k==='k')return g.L.low?openCurve():showChart();
    if(k==='f')return showMenu(!menu);
    if(menu && k==='escape')return back();
    if((k==='0'||(!menu && k==='7')) && (menu || (!player && g.phase!=='fly')))return select('free');
    if((menu || (g.phase!=='fly' && !player)) && /^[1-9]$/.test(k)){
      const id=(menu && panel!=='practice'?journeys:routes)[Number(k)-1];
      if(id)return select(id);
    }
    if(k==='n' && (menu || (route==='box' && !player && g.phase!=='fly')))return changeWind();
    if(menu)return;
    if (k === 'r') return newGame(false);
    if (k === 'q') return toggleSound();
    if (k === 'h') return setQuiet(!quiet);
    if (player) {
      if (k === 'l' || k === 'escape') stopReplay();
      else if(k==='c')photograph();
      else if (k === ' ') togglePause();
      else if (k === 'arrowleft' || k === 'arrowright') Replay.skip(player, k === 'arrowleft' ? -1 : 1);
      return;
    }
    if(k==='escape')return setPaused(true);
    if(k==='u' && g.phase==='fly')return showLab();
    if (k === 'l' && g.phase === 'done') return startReplay();
    if (k === 'i' && !exercise && g.phase !== 'done') return toggleInfo();
    if(g.L.low && g.phase!=='done') {
      if(g.phase==='scout' && [' ','enter','arrowup','w'].includes(k))return doPulse();
      const inputs={heat:[' ','arrowup','w'],vent:['arrowdown','v'],bag:['s','b']};
      if(g.phase==='fly' && inputs[g.L.low.action].includes(k))doPulse();
      return;
    }
    if (k === 'a' && g.phase==='scout' && route==='box' && !day && !ap) return newGame(true);
    if(exercise) {
      const advance=exercise.finished && [' ','enter','arrowup'].includes(k);
      const act=exercise.id==='weight' ? ['s','b'].includes(k) : [' ','enter','arrowup','w'].includes(k);
      if(advance || (!exercise.finished && act))tryAction();
      return;
    }
    if (k==='p' || k==='e')return readWind();
    if(ap && g.phase!=='done')return;
    if (g.phase === 'scout') {
      if ([' ', 'enter', 'arrowup', 'w'].includes(k)) return ignite();
      if (k === 'g') return showLoad(true);
      if (k === 't') return toggleAssist();
    }
    if (g.phase === 'fly') {
      if ([' ', 'arrowup', 'w'].includes(k)) choose(1);
      if (k === 'v' || k === 'arrowdown') choose(-1);
      if (k === 's' || k === 'b') S.dropSandbag(g);
      if (k === 'm') S.dropMarker(g);
    }
    if(g.phase==='done' && k==='enter' && nextLeg() && (!$('result').hidden || onward()))return select(nextLeg());
    if (g.phase === 'done' && !$('result').hidden && (k === ' ' || k === 'enter')) newGame(false);
  }
  window.addEventListener('keydown', (e) => {
    if(e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing)return;
    const k = e.key.toLowerCase();
    if(passage){e.preventDefault();return;}
    if(inLab) {
      if(k==='escape' || k==='u'){e.preventDefault();closeLab();}
      else if(k==='tab')cycleFocus(e,$('lab'));
      return;
    }
    if(curve) {
      if(k==='tab')return cycleFocus(e,$('curve'));
      if(k==='home' || k==='end')return;
      if(e.target.tagName==='BUTTON' && (k==='enter'||k===' '))return;
      e.preventDefault();curveKey(k);return;
    }
    if(menu && e.target.tagName==='SELECT' && k!=='escape')return;
    if(menu) {
      if(k===' ')return;
      if(k==='tab' || k==='arrowup' || k==='arrowdown') {
        e.preventDefault();
        const choices=[...$('flights').querySelectorAll(k==='tab'?'button,select,input,summary':'section:not([hidden]) button')].filter(el=>el.getClientRects().length && !el.disabled);
        const dir=k==='arrowup' || (k==='tab' && e.shiftKey)?-1:1;
        const at=choices.indexOf(document.activeElement);
        choices[(at<0?(dir===1?0:choices.length-1):(at+dir+choices.length)%choices.length)]?.focus();
        return;
      }
    }
    if ((weighing || player) && ['arrowleft','arrowright'].includes(k))e.preventDefault();
    if (chart && ['backspace','arrowleft','arrowright'].includes(k))e.preventDefault();
    if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
    if (!g) return;
    if (k === 'enter' && e.target.tagName === 'BUTTON') return;
    if ((chart || weighing) && k===' ' && e.target.tagName==='BUTTON') { e.target.click();return; }
    if (chart && e.repeat && ['arrowleft','arrowright'].includes(k))mapKey(k);
    const wasPlaying=!paused && !menu && !chart && !weighing && !exercise && !player;
    if (!e.repeat && !keys[k]) down(k);
    if(wasPlaying && !e.repeat && !paused && !menu && !chart && g.phase==='fly')keys[k] = true;
  });
  function cycleFocus(event,container) {
    event.preventDefault();
    const choices=[...container.querySelectorAll('input,button')].filter(el=>el.getClientRects().length && !el.disabled);
    const index=choices.indexOf(document.activeElement);
    choices[(index+(event.shiftKey?-1:1)+choices.length)%choices.length]?.focus();
  }
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('focus', () => { focused = true; AU.focus(true); });
  function background() {
    focused=false; AU.focus(false);
    keys={};pad.burn=pad.vent=false;pulse=0;AU.loops(false,false,0);
    setPaused(true);
  }
  window.addEventListener('blur',background);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)background();
    else if(document.hasFocus()){focused=true;AU.focus(true);}
  });

  const hold = (id, field) => {
    const el = $(id),direction=field==='burn'?1:-1;
    el.addEventListener('pointerdown', (e) => {
      if(e.button!==0 || paused)return;
      e.preventDefault();AU.start();choose(direction);pad[field]=true;el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('click',e=>{if(!e.detail && !e.pointerType)choose(direction);});
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { pad[field] = false; });
  };
  hold('b-burn', 'burn'); hold('b-vent', 'vent');
  $('b-bag').addEventListener('click', () => S.dropSandbag(g));
  $('b-marker').addEventListener('click', () => S.dropMarker(g));
  $('b-pibal').addEventListener('click', () => { AU.start(); readWind(); });
  // Der Startknopf verschwindet beim Druck. Ein einzelner Feuerstoß reicht zum Abheben.
  $('b-go').addEventListener('click', () => { AU.start(); if (g.phase === 'scout') ignite(); });
  $('reset').onclick = () => newGame(false);

  // ---------- Ereignisse ----------
  function handle(e) {
    const b = g.st.balloon, L = g.L;
    switch (e.type) {
      case 'pibal':
        if(!ap) {
          AU.blip('pibal');
        }
        if(g.pibals.length>=T.start.probes)$('b-pibal').innerHTML='<kbd>P</kbd>Wind lesen';
        break;
      case 'launch':
        $('suspend').hidden=false;
        $('scout').hidden = true; $('pad').hidden = !!ap; $('reset').hidden = false;
        break;
      case 'danger': AU.blip('danger'); break;
      case 'summit':
        complete(route);
        notice('Über dem Pass. Du hast freie Fahrt.');
        break;
      case 'sandbag':
        AU.blip('sandbag'); V.burst(b.x, b.altitude, 'sand', E.dust);
        notice('−' + L.sandbagKg + ' kg    ·    Die Gewichtskraft sinkt sofort.');
        break;
      case 'pass':
        if(e.gap<g.plane.clearance)notice('Zu nah am Flugzeug · '+metres(e.gap)+' Abstand');
        break;
      case 'thud': AU.blip('thud'); V.burst(e.x, 0, 'sand', E.sand); break;
      case 'marker': AU.blip('marker'); break;
      case 'markerLanded':
        AU.blip(e.hit ? 'hit' : 'miss');
        V.burst(g.marker.x, 0, 'sand', E.dust);
        notice(e.hit?'Treffer · '+metres(e.dist)+' vom Mittelpunkt':
          metres(e.dist)+' '+(g.marker.x<L.target.x?'links':'rechts')+' vom Wagen · weiterer Abwurf möglich');
        break;
      case 'touchdown':
        if (e.speed > E.bump) {
          AU.blip('bump'); V.bump(Math.min(1, e.speed / E.fullBump));
          V.burst(b.x, 0, 'sand', E.dust);
        }
        break;
      case 'finish': finish(e.reason); break;
    }
  }

  const metres = n => Math.abs(n).toFixed(1).replace('.', ',') + ' m';
  function distance(n) {
    return n<1000 ? Math.floor(n)+' m' : (n/1000).toFixed(2).replace('.',',')+' km';
  }
  function finish(reason) {
    const b = g.st.balloon;
    if(!ap)g.record=Log.record(route,g);
    if(!g.L.free && !ap) {
      if(!g.L.low)previousFlights.set(recordKey(),survey.remember(g));
      if(g.result.success)complete(route);
    }
    $('suspend').hidden=true;
    $('pulses').hidden=true;
    $('pad').hidden = true; $('info').hidden = true; setQuiet(false);
    if(onward())document.body.classList.add('settled');
    if(reason==='ridge') {
      AU.blip('crash');V.bump(.91);V.burst(b.x,b.altitude,'sand',E.dust);
    }else if(reason==='bank') {
      AU.blip('bump');V.bump(.44);V.burst(b.x,b.altitude,'sand',E.dust);
    }else if(reason==='impact'){
      AU.blip('crash');V.bump(1);V.burst(b.x,0,'sand',E.sparks);
    } else if (reason === 'strom') {
      AU.blip('zap'); V.bump(1);
      V.burst(b.x, b.altitude + T.world.envelope / 2, 'spark', E.sparks);
    } else if (reason === 'river') {
      AU.blip('splash'); V.burst(b.x, 0, 'splash', E.splash);
    } else if(reason==='landed' && !g.result.soft)AU.blip('tumble');
    else if(!g.L.free)AU.blip(g.result.success ? 'win' : 'miss');
  }

  function observation(r) {
    if(r.reason==='ridge' && g.summitAt!=null)return 'Beim Rückflug hat der Korb den Grat berührt.';
    if(r.reason==='ridge')return ({tuebingen:'Die Buchen sind bis zu 42 m hoch. Warte mit dem Sinken, bis der Waldrand unter dir liegt.',bhutan:'Die erste Kuppe ist 83 m hoch. Über den Wipfeln dreht der Wind.',tibet:'Steig früher. In der mittleren Schicht weht der Wind zurück. Ein Sandsack gibt dir zusätzlichen Auftrieb.'})[route];
    if(r.reason==='missed')return 'Wirf den Marker beim Wagen ab. Der mittlere Wind bringt dich zurück, solange du noch vor dem Pass bist.';
    if(g.L.crest && g.summitAt!=null && r.reason==='impact')return 'Den Pass geschafft. Beim Aufsetzen war der Korb zu schnell.';
    if(g.L.crest && g.summitAt!=null)return 'Vom Tal bis über den Pass. '+distance(g.distance)+' in der Luft.';
    if(r.reason==='impact')return 'Zum Abfangen braucht der Brenner Zeit. Ein Sandsack weniger bremst den Fall zusätzlich.';
    if(r.reason==='river')return 'Weiter oben trägt dich der Wind zurück. Bis der Korb wendet, fährst du in der alten Richtung weiter.';
    if(['weg','berge'].includes(r.reason))return g.L.leg?'Beim Sinken fährt der Korb weiter. Beginne den Anflug früher.':
      'Die Pfeile links zeigen, in welcher Höhe du zurückfahren kannst.';
    if(route===journeys.at(-1) && r.success && journeys.every(id=>completed.has(id)))return 'Die nächste Fahrt beginnt im Abendlicht. Im Freiflug wählst du selbst, wo du landest.';
    if(route==='cappadocia' && r.success)return 'Die Strömung über dem Tal hat dich bis zur anderen Seite getragen.';
    const dir=dx=>metres(dx)+(dx<0?' nach links':' nach rechts');
    if(g.marker?.landed && (!r.markerHit || g.L.leg))return 'Im Fall trieb der Marker '+dir(g.marker.x-g.marker.releaseX)+'.';
    if(!r.home && r.reason==='landed' && g.lastDescent!=null)return 'Im Sinkflug fuhr der Korb noch '+dir(r.x-g.lastDescent)+'.';
    if(g.marker && g.turnX!=null && g.marker.releaseX>g.turnX)
      return 'Vom Abwurf bis zur Wende fuhr der Korb noch '+dir(g.turnX-g.marker.releaseX)+'.';
    const turn=S.reversal(g);
    if(turn && !g.returning && !g.L.leg)
      return 'Windwechsel in der Messung bei '+turn.above.from+' m. Gipfelhöhe '+metres(g.st.balloon.maxAltitude)+'.';
    if(g.lastDescent!=null && r.reason==='landed')return 'Vom höchsten Punkt bis zur Landung ging es '+dir(r.x-g.lastDescent)+'.';
    return '';
  }

  function showResult() {
    const r = g.result, el = $('result');
    const marker = r.marker == null ? (r.attempts?'Marker noch in der Luft':'Kein Abwurf') :
      (r.attempts>1?r.attempts+'. Wurf · ':'')+metres(r.marker)+(r.markerHit?' vom Mittelpunkt':g.marker.x<g.L.target.x?' links vom Wagen':' rechts vom Wagen');
    const {x0,x1}=g.L.field,offset=r.x-(x0+x1)/2;
    const landing=r.reason!=='landed'?'Landefeld nicht erreicht':r.home
      ?metres(offset)+(g.L.leg?' von der Feldmitte':' vom Start')
      :r.x<x0?metres(x0-r.x)+' links vom Feld':metres(r.x-x1)+' rechts vom Feld';
    const touchdown = r.speed == null ? '' : '　·　' + (r.soft ? 'sanft' : 'hart') + ' mit ' + r.speed.toFixed(2).replace('.', ',') + ' m/s';
    const previous=g.previous?.result;
    const reserve=(r.sandbagsLeft*g.L.sandbagKg)+' kg Ballast übrig';
    const delta=previous?.speed!=null && r.speed!=null ? (r.speed-previous.speed) : null;
    const comparison=delta!=null && Math.abs(delta)>=.01 ?
      '　·　'+Math.abs(delta).toFixed(2).replace('.',',')+' m/s '+(delta<0?'langsamer':'schneller')+' aufgesetzt als zuvor':'';
    const ending={
      river:'Im Fluss aufgesetzt.', strom:'Stromleitung berührt.', impact:'Der Aufprall war zu heftig.',
      ridge:route==='tibet'?'Den Pass gestreift.':route==='tuebingen'?'In den Baumkronen.':'Im Wald aufgesetzt.',missed:'Abwurf im Tal verpasst.',weg:'Fluggebiet verlassen.', berge:'Fluggebiet verlassen.',
    };
    const status=ending[r.reason] || (r.success
      ? (g.L.leg?g.L.label+' erreicht.':'Treffer. Wieder am Start.')
      : r.home?'Im Feld gelandet. Abwurf verpasst.'
      : r.markerHit?'Treffer. Landefeld verfehlt.':'Außerhalb des Feldes gelandet.');
    const separation=distance(Math.abs(r.x));
    const offsetNote=separation===distance(g.distance)?'':separation+' vom Start　·　';
    const freeReport='<p class="lead">'+(ending[r.reason]||distance(g.distance)+' geflogen')+'</p>'+
      (r.reason==='impact'?'<p class="insight">'+distance(g.distance)+' geflogen. Beim nächsten Anflug früher bremsen.</p>':'')+
      '<p class="facts">'+offsetNote+metres(g.st.balloon.maxAltitude)+' Gipfelhöhe</p>'+
      '<p>'+(r.soft?'Sanft':'Hart')+' aufgesetzt mit '+metres(r.speed)+'/s</p>';
    const onward=nextLeg();
    const variation=g.L.low?'<button id="b-curve"><kbd>K</kbd>Flugkurve</button>':route==='box'?'<button id="b-wind-day"><kbd>N</kbd>Neuer Wind</button>':'';
    const label=onward==='free'?'Freiflug':onward?Log.name(onward):'';
    const forward=onward?'<button id="b-forward"><kbd>↵</kbd>'+label+' →</button>':'';
    const close=g.L.low?Low.report(g):null;
    const shortReport=close?`<p class="lead">${close.title}</p><p class="insight">${close.note}</p><p class="facts">${close.details}</p>`:'';

    const finale=route===journeys.at(-1) && !ap && r.success && journeys.every(id=>completed.has(id));
    const stage=ap?'Vorführung':g.L.low?.duration?'Schwebeflug':g.L.free?'Freiflug · '+g.L.label:'Etappe '+(journeys.indexOf(route)+1)+' von '+journeys.length;
    const best=g.record?.better && !g.record.first?' · Persönlicher Rekord':'';
    const kicker=finale?'Alle neun Etappen geschafft':stage+best;
    el.innerHTML = `<div class="report"><p class="kicker">${kicker}</p>${close?shortReport:g.L.free ? freeReport : `
        <p class="lead">${finale?'Vom Salzsee bis in die Wolken.':status}</p>
        <p class="insight">${observation(r)}</p>
        <p class="facts">${g.L.target?marker+'　·　':''}${g.L.crest?metres(g.st.balloon.maxAltitude)+' Gipfelhöhe':landing}${touchdown}</p>
        <p class="facts">${finale?'Gesamtstrecke im Flugbuch  '+Log.distance(Log.total().distance):reserve+comparison}</p>
`}
      </div>
      <div class="tools"><button id="b-again"><kbd>R</kbd>Nochmal</button><button id="b-replay"><kbd>L</kbd>Wiederholung</button>${variation}${forward}</div>`;
    el.hidden = false; $('reset').hidden = true;
    $('b-again').onclick = () => newGame(false);
    $('b-replay').onclick = startReplay;
    if(g.L.low)$('b-curve').onclick=openCurve;
    else if(variation)$('b-wind-day').onclick=changeWind;
    if(onward)$('b-forward').onclick=()=>select(onward);
  }

  // Derselbe Bezug wie in der Windleiter. Wenn die Luft schon anders zieht,
  // kann sich der Korb über Grund noch in die alte Richtung bewegen.
  function courseNote(g,b) {
    if(g.phase!=='fly' || !g.tookOff || b.onGround)return '';
    const L=g.L,air=S.windAt(g,b.x,b.altitude);
    const arrow=v=>v<0?'←':'→';
    const far=!L.world?Infinity:b.vx>0?L.world.x1-b.x:b.x-L.world.x0;
    if(Math.abs(b.vx)>E.edgeSpeed && far<Math.abs(b.vx)*L.timeScale*E.edgeLead)
      return 'Rand des Fluggebiets '+arrow(b.vx)+' · noch '+Math.max(0,Math.round(far))+' m';
    if(Math.abs(b.vx)>L.returnSpeed && Math.abs(air)>T.wind.calm && air*b.vx<0)
      return 'Wind '+arrow(air)+'    ·    Korb noch '+arrow(b.vx);
    if(Math.abs(air)<T.wind.calm && Math.abs(b.vx)<L.returnSpeed && Math.abs(b.vy)<T.instruments.coast)
      return 'Kaum Wind auf '+Math.round(b.altitude)+' m';
    return '';
  }

  function briefing(g) {
    if(g.L.low)return g.L.low.task;
    if(g.L.free)return 'Lande, wo du willst.';
    if(g.L.leg)return g.L.task;
    if(g.plane)return 'Abwurf beim Wagen. Zurück zum Start.\nFlugzeug auf '+g.plane.alt+' m.';
    return 'Abwurf beim Wagen. Zurück zum Start.';
  }
  // Auftrag und Beobachtungen.
  function cues(g,b,dt) {
    const L=g.L;
    aimTime-=dt;
    messageTime=Math.max(0,messageTime-dt);
    if(g.phase==='fly' && S.needsMarker(g) && !b.onGround) {
      if(aimTime<=0 || !aim){aim=S.impact(g);aimTime=L.marker.every;}
    } else aim=null;
    let note='';
    const observation=courseNote(g,b);
    const guidance=g.phase==='fly'?Guide.observation(g,aim,trim):'';
    if(g.phase==='done' && g.phaseT<E.resultDelay && !g.result.success) {
      const collision={ridge:route==='tibet'?'Felskontakt':route==='tuebingen'?'Baumkrone berührt':'Wald berührt',impact:'Harte Landung',river:'Im Wasser',strom:'Leitung berührt'};
      note=collision[g.result.reason]||'';
    }
    if(g.phase!=='done') {
      if(ap)note='Vorführung';
      else if(g.plane?.warning)note='Flugzeug von rechts · '+g.plane.alt+' m';
      else if(messageTime>0)note=message;
      else if(guidance)note=guidance;
      else if(g.summitAt!=null)note='';
      else if(observation)note=observation;
      else if(g.phase==='scout')note=briefing(g);
      else if(L.free)note=distance(g.distance)+' geflogen';
      else if(g.marker && !g.marker.landed)note='Marker unterwegs';
      else if(L.crest && S.hit(g))note='';
      else if(S.needsMarker(g))note=aim?.hit?'Jetzt abwerfen':'Abwurf beim Wagen';
      else if(L.pass)note='';
      else note=S.hit(g)?'Treffer · Zwischen den Windsäcken landen':'Zwischen den Windsäcken landen';
    }
    // Die laufende Distanz nicht bei jedem Meter vom Screenreader vorlesen lassen.
    const live=L.free && g.phase==='fly' && !observation && !messageTime?'off':'polite';
    if($('caption').getAttribute('aria-live')!==live)$('caption').setAttribute('aria-live',live);
    captionText(note);
  }

  function startReplay() {
    if (!archive.finished || player) return;
    document.body.classList.remove('settled');
    player = Replay.play(archive);
    if(g.L.low)player.rate=1;
    $('playback').hidden = false; $('result').hidden = true; $('reset').hidden = true;
    $('transport').textContent = 'Pause';
    $('rate').textContent=player.rate+'×';
    const marks=$('seek-marks');marks.replaceChildren();
    for(const m of archive.marks) {
      const mark=document.createElement('i');
      mark.style.left=(100*m.t/player.end)+'%';marks.append(mark);
    }
    $('replay-timebar').max=player.end;
    $('caption').setAttribute('aria-live','off');
    AU.start();V.reset();cv.focus();
  }
  function stopReplay() {
    player = null; setQuiet(false); $('playback').hidden = true;
    $('caption').textContent = '';$('caption').setAttribute('aria-live','polite');
    AU.loops(false, false, 0); V.reset();
    if(onward()){
      g.phaseT=0;
      document.body.classList.add('settled');
    }else{
      g.phaseT = Math.max(g.phaseT, T.camera.reveal + T.camera.pullback);
      showResult();
    }
  }
  function togglePause() {
    if (!player) return;
    player.paused = !player.paused;
    $('transport').textContent = player.paused ? 'Weiter' : 'Pause';
    if(player.paused)AU.loops(false,false,0);
  }
  $('pause').onclick = togglePause;
  $('close').onclick = stopReplay;
  $('prev').onclick = () => Replay.skip(player, -1);
  $('next').onclick = () => Replay.skip(player, 1);
  $('rate').onclick=()=>{
    const rates=[.5,1,2,4,8];
    player.rate=rates[(rates.indexOf(player.rate)+1)%rates.length];
    $('rate').textContent=String(player.rate).replace('.',',')+'×';cv.focus();
  };
  $('replay-photo').onclick=photograph;
  $('replay-timebar').oninput=e=>{
    player.at=Number(e.target.value);
    if(!player.paused)togglePause();
    playback(0);
  };

  function playback(dt) {
    if (!player.paused) player.at += dt * player.rate;
    if (player.at > player.end + T.replay.hold * player.rate) { stopReplay(); return; }
    const p = Replay.sample(player, g);
    const step = player.paused ? 0 : dt;
    const caption='Wiederholung    ·    ' + Replay.note(player, p);
    captionText(caption);
    const range=$('replay-timebar');
    range.value=player.at;
    range.style.setProperty('--at',(100*Math.min(1,player.at/player.end))+'%');
    const clock=Low.dec(p.simT)+' s';
    if($('replay-time').textContent!==clock) {
      $('replay-time').textContent=clock;
      range.setAttribute('aria-valuetext',clock);
    }
    V.respond(p, step);
    V.updateCamera(g.L.low?p:{...g, phaseT: T.camera.reveal + T.camera.pullback}, W, H, dt);
    V.draw(ctx, p, W, H, step, quiet);
    if (!quiet) HB.abq.hud.draw(ctx, p, W, H, V);
    const hear = !player.paused && focused && !p.trimming;
    AU.loops(hear && p.ctl.burner, hear && p.ctl.vent, 0);
    AU.sky(player.paused ? g : p);
  }

  function nearFlight(dt) {
    const first=g.L.id==='salt';
    if(g.phase==='scout')g.idle=(g.idle||0)+dt;
    // Ein langsames Aufrichten vor der Freigabe. Der Integrator und die
    // geplanten Ventilzeiten verwenden weiter dieselbe Modellzeit.
    const blend=Math.max(0,Math.min(1,(g.simT-2.7)/2.5));
    const rate=first && g.phase==='fly'?.57+.43*blend*blend*(3-2*blend):1;
    Low.advance(g,dt*rate);
    Replay.record(archive,g);
    for(const ev of g.events) {
      if(ev.type==='launch')continue;
      handle(ev);
    }
    g.events.length=0;
    pulseControls();
    if(g.phase==='done' && !onward() && g.phaseT>=(g.result.success?2.45:E.resultDelay) && $('result').hidden)showResult();
    AU.sky(g);AU.loops(focused && g.ctl.burner,focused && g.ctl.vent,0);
    V.respond(g,dt);V.updateCamera(g,W,H,dt);
    V.draw(ctx,g,W,H,dt,quiet,false,details);
    if(!quiet && !onward() && (!document.body.classList.contains('opening') || details))HB.abq.hud.draw(ctx,g,W,H,V,null,null,details);
  }

  // ---------- Schleife ----------
  let last = performance.now();
  function loop(now) {
    const real = Math.min(T.clock.maxFrame, Math.max(0,(now-last)/1000));last=now;
    if (menu) {
      if(redraw) {
        V.updateCamera(g,W,H,0);
        V.draw(ctx,g,W,H,0,true,true);
        redraw=false;
      }
      requestAnimationFrame(loop);return;
    }
    if (paused) {
      if(redraw) {
        V.updateCamera(g,W,H,0);
        V.draw(ctx,g,W,H,0,false,false,details);
        HB.abq.hud.draw(ctx,g,W,H,V,aim,trim,details);
        redraw=false;
      }
      requestAnimationFrame(loop);return;
    }
    if (curve) {if(redraw){drawCurve();redraw=false;}requestAnimationFrame(loop);return;}
    if (weighing) { paintHall();requestAnimationFrame(loop);return; }
    if (chart) { mapFrame(real);requestAnimationFrame(loop);return; }
    if (exercise) { lessonLoop(real); requestAnimationFrame(loop); return; }
    if (player) { playback(real); requestAnimationFrame(loop); return; }
    dissolve(real);
    if(g.L.low){nearFlight(real);requestAnimationFrame(loop);return;}
    let dt=real;
    if(g.phase==='fly' && !ap) {
      const t=g.elapsed;
      g.elapsed=t+real;
      if(t<T.start.ramp)dt=S.flightTime(g.elapsed)-S.flightTime(t);
    }
    const b = g.st.balloon;
    if (ap) { HB.abq.autopilot.control(ap, g); g.trimming = true; }
    else {
      // Eine Taste hat pro Modus genau eine Wirkung. Die Höhenhilfe bekommt
      // einen Sollwert. Nur im Handflug steuert die Haltedauer das Ventil.
      const burn = ignition>0 || (!trim && !!(keys[' '] || keys.arrowup || keys.w || pad.burn || pulse>0));
      const vent = !trim && !!(keys.arrowdown || keys.v || pad.vent || pulse<0);
      const active = g.phase === 'fly';
      const correction = trim && active && HB.abq.trim.control(trim, b.altitude, b.vy, g.phaseT, g.L.timeScale);
      g.ctl.burner = active && !vent && (burn || !!correction?.burner);
      g.ctl.vent = active && (vent || (!burn && !!correction?.vent));
      // Einzelne kurze Korrekturen der Höhenhilfe sollen weder rattern noch blitzen.
      g.trimming = !!correction && !burn && !vent && g.phaseT >= trim.pulseUntil;
    }
    ignition = Math.max(0, ignition - dt);
    pulse = Math.sign(pulse) * Math.max(0, Math.abs(pulse) - dt);
    S.frame(g, dt);
    survey.tick(g,dt);
    Replay.record(archive, g);
    for (const e of g.events) handle(e);
    g.events.length = 0;

    cues(g,b,real);
    if (g.phase === 'done' && !onward() && g.phaseT >= (g.result.success?2.45:E.resultDelay) && $('result').hidden) showResult();
    const planeNear = !g.plane ? 0 : Math.max(0, 1 - Math.abs(g.plane.x - b.x) / T.sound.plane.range);
    const flying = g.phase === 'fly';
    const fire = flying && g.ctl.burner && !g.trimming;
    const vent = flying && g.ctl.vent && !g.trimming;
    AU.sky(g);
    AU.loops(focused && fire, focused && vent, focused && flying ? planeNear : 0);

    if(trim && flying) {
      const wording=trim.target<=0?'Landung':trim.target<=T.trim.approach?'Landen':'Tiefer';
      if($('vent-label').textContent!==wording)$('vent-label').textContent=wording;
    }
    $('b-burn').setAttribute('aria-pressed', fire);
    $('b-vent').setAttribute('aria-pressed', vent);
    const bags = 'Ballast ' + g.sandbags*g.L.sandbagKg+' kg';
    if ($('bags').textContent !== bags) $('bags').textContent = bags;
    $('b-bag').disabled = g.sandbags === 0;
    $('b-marker').disabled = b.onGround || !S.needsMarker(g);
    $('b-marker').hidden = !S.needsMarker(g);
    $('b-marker').classList.toggle('over',!!aim?.hit);

    if(trim && g.phase==='fly') {
      if(g.lastRequest!==trim.target || g.drops.length!==g.lastDrop) {
        g.peekUntil=g.phaseT+T.plan.peek;
        g.lastRequest=trim.target;g.lastDrop=g.drops.length;
      }
      g.lookAhead=(trim.target<=0 || g.phaseT<g.peekUntil)?{trim,ignition}:null;
    }
    V.respond(g,real);
    V.updateCamera(g,W,H,real);
    V.draw(ctx,g,W,H,real,quiet,false,details);
    if (!quiet && !onward()) HB.abq.hud.draw(ctx, g, W, H, V, aim, trim, details);
    requestAnimationFrame(loop);
  }
  // Start: sofort über file:// (dort laden keine ES-Module), sonst sobald game/modules.mjs die echten Module eingesetzt hat
  let started = false;
  HB.abq.start = function () {
    if (started) return;
    started=true;
    if(!HB.abq.profiles && (route==='free' || T.itinerary[route]))route='box';
    if(route==='free') {
      const place=Object.keys(T.regions.places).includes(search.get('ort'))?search.get('ort'):'albuquerque';
      freeLevel=HB.abq.regions.roam(place,HB.abq.level,null,null);
    }
    newGame(false);requestAnimationFrame(loop);
  };
  if (location.protocol === 'file:' && !globalThis.HB_PACKAGE) HB.abq.start();
  else setTimeout(HB.abq.start, T.clock.loadTimeout * 1000);
})(globalThis.HB = globalThis.HB || {});
