// Darstellung: Seitenansicht als 2.5D-Papiercollage mit Parallaxe-Ebenen. Liest den Spielzustand nur.
(function (HB) {
  'use strict';
  const T = HB.abq.tune, K = T.camera, A = T.art;
  const V = {};
  const VIS = A.size;           // Ballon etwas größer zeichnen als echt (Lesbarkeit); Kollision bleibt echt

  let fx = [], cam = null, lastW=0, lastH=0, shake = 0;

  const F = T.feel, E = T.feedback, Q = E.particles;
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let bumpAge = Infinity, rings = [], tremor = 0, intensity = 0;
  let fire = 0, exhaust = 0, trajectory = [], refresh = 0, lastBags, lastBurn, lastVent;
  V.respond = (g, dt) => {
    const active = g.phase === 'fly' && !g.trimming, burn = active && g.ctl.burner, vent = active && g.ctl.vent;
    const easeTo = (v, on) => v + (Number(on) - v) * (1 - Math.exp(-dt * (on ? F.attack : F.decay)));
    bumpAge += dt; tremor += dt; stepFx(dt);
    fire = easeTo(fire, burn || (g.trimming && g.ctl.burner ? F.trimBrightness : 0));
    exhaust = easeTo(exhaust, vent || (g.trimming && g.ctl.vent ? F.trimBrightness : 0));
    refresh -= dt;
    if (g.L.low || g.replay || g.phase !== 'fly') { trajectory = []; refresh = 0; return; }
    if (refresh <= 0 || lastBags !== g.sandbags || lastBurn !== burn || lastVent !== vent) {
      const peek=g.lookAhead, plan=HB.abq.plan;
      if(peek && g.known[0]!=null) {
        const start=plan.origin(g,peek.trim,peek.ignition);
        const span=peek.trim.target<=0?T.plan.max:T.plan.peekLength;
        trajectory=plan.project(start,g.known,g.L.timeScale,peek.trim.target,span).points;
      } else trajectory=HB.abq.sim.forecast(g);
      refresh=T.forecast.refresh;
      lastBags = g.sandbags; lastBurn = burn; lastVent = vent;
    }
  };

  function ghost(c, g, W, H) {
    if (!trajectory.length) return;
    const b = g.st.balloon, end = trajectory.at(-1), prev = trajectory.at(-2) || { x: b.x, alt: b.altitude };
    const [x, y] = V.toScreen(end.x, end.alt, W, H);
    const length = Math.hypot(end.x - b.x, end.alt - b.altitude) * cam.ppm;
    const cfg = T.forecast;
    if (length < cfg.minLength) return;
    const age = g.simT - (g.drops.at(-1)?.time ?? -Infinity);
    const color = age < F.bagPulse * g.L.timeScale ? A.gold : A.rim;
    const line = [{x: b.x, alt: b.altitude}, ...trajectory];
    drawLine(c, line, W, H, { color: A.ink, width: cfg.width + 0.9, alpha: cfg.opacity * 0.6, dash: [1, 5] });
    drawLine(c, line, W, H, { color, width: cfg.width, alpha: cfg.opacity, dash: [1, 5] });
    if(g.lookAhead?.trim.target<=0 && end.alt<=0) {
      // Offener Ring am Boden, berechnet aus dem Wind der Sonde.
      const r=T.instruments.aimRadius;
      c.save();c.lineWidth=cfg.width;c.strokeStyle=A.ink;
      c.beginPath();c.ellipse(x,y,r,r*.5,0,0,Math.PI*2);c.stroke();c.restore();
      return;
    }
    c.save(); c.translate(x, y); c.globalAlpha = cfg.opacity;
    c.rotate(Math.atan2(prev.alt - end.alt, end.x - prev.x));
    c.strokeStyle = color; c.lineWidth = cfg.width;
    c.beginPath(); c.moveTo(-6,-3.5); c.lineTo(0,0); c.lineTo(-6,3.5); c.stroke();
    c.restore();
  }

  // Jeder Punkt ist eine gemessene frühere Korbposition. Der Abstand
  // zeigt die Geschwindigkeit über Grund, auch bei mitfahrender Kamera.
  function history(c,g,W,H) {
    const k=T.trail,frame=g.L.timeScale/T.world.trackStep;
    const count=Math.floor(k.seconds/k.interval);
    c.save();c.strokeStyle=A.ink;c.fillStyle=A.rim;c.lineWidth=k.halo;
    for(let i=1;i<=count;i++) {
      const p=g.track[g.track.length-Math.round(i*k.interval*frame)];
      if(!p)break;
      c.globalAlpha=k.opacity*(1-i/(count+1));
      c.beginPath();c.arc(sx(p.x,1,W),sy(p.alt,1,H),k.radius,0,2*Math.PI);
      c.fill();c.stroke();
    }
    c.restore();
  }

  // ---------- Kamera ----------
  function floor(W, H) {
    return Math.max(H * K.ground, H <= K.shortHeight ? K.shortFloor : K.floor);
  }
  V.launchY=(W,H)=>H-floor(W,H);
  // Festes Objektiv vom Erkunden bis zur Landung. Nur der Schluss fährt zurück.
  const lens=HB.abq.projection.lens;
  function overviewCam(W,H) {
    const ppm=lens(W,H);
    return { x:(.5-K.mapLaunch)*W/ppm, alt:(H*.5-floor(W,H))/ppm, ppm };
  }
  function flyCam(W,H,g) {
    const b=g.st.balloon, ppm=lens(W,H);
    const lead=Math.min(K.lookMax,W*K.lookFraction/ppm);
    const look=Math.max(-lead,Math.min(lead,b.vx*K.look));
    // Platz für den Auftrag und die Anzeige der Steigrate auch am Gipfel.
    const top=V.playerScale(g,W,H,ppm)*24+(W<=K.compactWidth?K.compactHeadroom:K.headroom);
    // Beim Abheben ruht der Blick am Boden. Erst danach folgt er der Gondel.
    const following=ease((b.altitude-K.fixedFloor)/K.floorEase);
    const alt=Math.max(b.altitude+(top-H*.5)/ppm,(H*.5-floor(W,H))/ppm+b.altitude*K.verticalFollow*following);
    return { x:b.x+look,alt,ppm };
  }
  function lerpCam(a, b, t) {
    // Zoom logarithmisch überblenden, damit es sich wie eine Kamerafahrt anfühlt
    const ppm = Math.exp(Math.log(a.ppm) * (1 - t) + Math.log(b.ppm) * t);
    return { x: (a.x * a.ppm * (1 - t) + b.x * b.ppm * t) / ppm,
      alt: (a.alt * a.ppm * (1 - t) + b.alt * b.ppm * t) / ppm, ppm };
  }
  const ease = (t) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

  // Auf dem Salzsee hat die Flugbahn einen eigenen Nahbereich. Der Korb,
  // die beiden Stangen und der Schatten behalten denselben Metermaßstab.
  function nearCamera(g,W,H) {
    const d=g.L.low, b=g.st.balloon;
    const portrait=W<H, narrow=W<570, short=H<440;
    const span=d.span;
    const reveal=g.L.id==='salt' && !reduced?ease(g.simT/27):0;
    const ppm=Math.min(W/span,H/(d.height+reveal*7));
    const flight=d.approach?(portrait?.81:.79):d.limit?.78:portrait?.71:.696;
    const floor=short?H-72:H*(portrait?.725:.773);
    const first=(.5-flight)*W/ppm;
    const pan=Math.max(0, -b.x-(W/ppm)*(flight-.43));
    const screenLimit=short?92:narrow?105:Math.max(104,H*.195);
    const y=Math.max(floor,b.altitude*ppm+24*ppm+screenLimit);
    return {ppm,x:first-pan,alt:(y-H*.5)/ppm};
  }

  V.updateCamera = function (g, W, H, dt) {
    if(g.L.low) {
      cam=nearCamera(g,W,H);lastW=W;lastH=H;
      shake=Math.max(0,shake-dt*K.decay);
      return cam;
    }
    if(g.L.pass && (g.phase!=='done' || ['ridge','impact'].includes(g.result?.reason))){
      const b=g.st.balloon,L=g.L;
      const close=L.pass==='grove'?1.91:L.pass==='wood'?1.29:1.04;
      const start=lens(W,H)*close;
      const progress=ease((b.altitude-26)/(L.crest?426:180));
      const high=start*(1-progress*(L.crest?.485:.34));
      const wide=g.summitAt==null?0:ease((g.simT-g.summitAt)/L.timeScale/(reduced?1:13.6));
      const height=ease((b.altitude-180)/295);
      const ppm=high*Math.pow(.19,wide*height);
      const lead=(W/ppm)*(.151*(1-ease(g.phaseT/9))+.095*Math.tanh(b.vx/3));
      const lift=Math.max((H*.5-floor(W,H))/ppm,b.altitude+(.11*H)/ppm);
      const next={ppm,x:b.x+lead,alt:lift+(b.altitude-.083*H/ppm-lift)*wide*height};
      if(!cam || g.phase==='scout'||lastW!==W||lastH!==H)cam=next;
      else cam=lerpCam(cam,next,1-Math.exp(-dt*3.1));
      lastW=W;lastH=H;shake=Math.max(0,shake-dt*K.decay);return cam;
    }
    const ov = overviewCam(W, H);
    if(g.L.leg)ov.x=-ov.x;
    if (g.phase === 'done') {
      // Auch bei einer langen Fahrt keine wachsende Argumentliste an Math.min übergeben.
      let left=g.L.free||g.L.leg ? 0 : g.L.target.x;
      let right=g.L.free ? 0 : g.L.field.x1+T.car.park;
      for(const p of g.track) {left=Math.min(left,p.x);right=Math.max(right,p.x);}
      const max = Math.max(1, g.st.balloon.maxAltitude);
      const ppm = Math.min(ov.ppm*K.maxEndScale, W * (1 - 2 * K.mapPad) / Math.max(1,right - left), H * K.reportHeight / max);
      ov.x = (left + right) / 2;
      ov.alt = H * K.reportLift / ppm; ov.ppm = ppm;
    }
    let target;
    if (g.phase === 'scout') target = ov;
    else if (g.phase === 'fly') {
      target=flyCam(W,H,g);
      // Startbild fährt mit dem Korb. Erst in Fahrt sanft zum Vorhalt übergehen.
      const u=ease((g.phaseT-K.hold)/K.takeoff);
      target.x+=(g.st.balloon.x+ov.x-target.x)*(1-u);
    }
    else target = lerpCam(flyCam(W, H, g), ov, ease((g.phaseT - K.reveal) / K.pullback));
    // Ein Formatwechsel ersetzt die alte Brennweite schon vor dem ersten
    // Bild. Sonst kann der Vordergrund für einen Frame hinter die Linse geraten.
    if(!cam || g.phase==='scout' || lastW!==W || lastH!==H)cam=target;
    else {
      const k=1-Math.exp(-dt*K.follow);
      const next=lerpCam(cam,target,k);
      // Solange der Korb anfährt, keine Gegenbewegung zum Ausgleich
      // des Bildausschnitts. Der Rückzug ist von dieser Regel ausgenommen.
      if(g.phase==='fly' && g.phaseT<K.hold+K.takeoff &&
          (next.x-cam.x)*g.st.balloon.vx<0)next.x=cam.x;
      cam=next;
    }
    lastW=W;lastH=H;
    shake = Math.max(0, shake - dt * K.decay);
    return cam;
  };
  V.shake = (a) => { if (!reduced) shake = Math.max(shake, a); };
  V.bump = force => { bumpAge = 0; intensity = force; V.shake(force); };
  V.cam = () => cam;

  function sx(x, p, W) { return W / 2 + (x - cam.x) * cam.ppm * p; }
  function sy(alt, p, H) { return H / 2 + (cam.alt - alt) * cam.ppm * p; }
  V.toWorld = function (px, py, W, H) {
    return { x: cam.x + (px - W / 2) / cam.ppm, alt: cam.alt - (py - H / 2) / cam.ppm };
  };
  V.toScreen = (x, alt, W, H) => [sx(x, 1, W), sy(alt, 1, H)];

  // Kulisse (Himmel, Berge, Wasser, Bäume, Vordergrund) kommt aus der Szene: game/scene.js
  let scene = null;
  V.setScene = (sc) => { scene = sc; };
  V.horizon = () => scene.horizon;
  const S = HB.abq.sim, ink = '#201719';
  function stroke(c, color, width, ...pts) {
    c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.stroke();
  }
  function ellipse(c,x,y,rx,ry,color) {
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,2*Math.PI); c.fill();
  }
  // Am Mast zählt die Luft über Grund, an der Gondel nur die Relativgeschwindigkeit.
  function silk(c,x,y,span,u,t,basket) {
    const D=T.silk,ratio=Math.min(1,Math.abs(u)/D.relative),a=ratio*Math.sign(u)*Math.PI*D.tilt;
    const dx=Math.sin(a),dy=Math.cos(a),phase=reduced?0:t*D.flutter;
    const point=(i,side)=>{
      const v=i/D.folds;
      const fold=ratio*v*(Math.sin(v*Math.PI*2-phase)*D.bend+D.ripple*v);
      const half=D.band*(basket?.31:1-v*.57)*.5;
      const offset=(side*half+fold)*span/D.width;
      return [x+v*span*dx-offset*dy,y+v*span*dy+offset*dx];
    };
    c.save();
    for(let i=0;i<D.folds;i++){
      const red=basket || !(Math.floor(i*D.stripes/D.folds)%2);
      const shade=Math.sin(i/D.folds*Math.PI*2-phase)*ratio;
      c.fillStyle=red?(shade>.52?D.lit:shade<-.52?D.dark:D.red):D.white;
      c.beginPath();c.moveTo(...point(i,-1));c.lineTo(...point(i,1));
      c.lineTo(...point(i+1,1));c.lineTo(...point(i+1,-1));c.closePath();
      c.fill();c.strokeStyle=c.fillStyle;c.lineWidth=.49;c.stroke();
    }
    c.restore();
  }
  function balloon(c,x,y,s,g,W,H,quiet) {
    const age=g.phaseT,r=g.result;
    const bad=r && (['strom','river','impact','ridge'].includes(r.reason) || (r.reason==='landed' && !r.soft && !r.home));
    const hit=bad&&!reduced?Math.min(1,.34+(r.speed||0)*.106):0;
    const drift=Math.sign(g.impactVX||g.st.balloon.vx||1);
    const fall=hit*drift*(.29*Math.sin(3.35*age)*Math.exp(-1.48*age)+.055*ease(age/.95));
    const bounce=reduced?0:intensity*Math.exp(-bumpAge*E.settle)*Math.sin(Math.min(bumpAge,1)*E.spring);
    const heat=Math.max(0,Math.min(1,(g.st.balloon.innerTemp-g.st.derived.outsideTemp-F.hot)/F.range));
    const glow=Math.min(1,heat*F.heatGlow+fire*F.bloom*(1+F.breath*Math.sin(age*F.pulse)));
    const D=T.envelope3d, h=T.world.envelope;
    const angle=(reduced?0:g.swing?.angle||0)+fall+bounce*E.squash*.2;
    const pitch=(scene.horizon-y+s*D.middle)*D.elevation/H;
    const yaw=(x/W-.5)*D.azimuth;
    const shell=HB.abq.envelope.render(g.L.volume,yaw,pitch,glow,scene.light,g.st.balloon.altitude);
    c.save();c.translate(x,y);c.scale(s,s);
    c.rotate(angle);
    // Der Korb hält an, die Hülle pendelt mit der Anfahrt nach.
    const give=Math.max(0,bounce)*.027;
    c.translate(0,give*2.7);
    // Aufhängung und Korb laufen vom physikalischen Kontaktpunkt nach oben.
    for(const d of [-1,1]) {
      stroke(c,ink,.114,d*.99,-1,d*1.41,-4.5);
      stroke(c,ink,.086,d*.83,-1.2,d*3.35,-7.3);
    }
    if(fire>.02) {
      const flame=fire*F.flame*(1+F.flutter*Math.cos(age*F.flicker));
      ellipse(c,0,-2.14-flame*.5,.57,flame*.5,'#ff912a');
      ellipse(c,0,-2.14-flame/3,.27,flame/3,'#ffffcd');
    }
    c.imageSmoothingQuality='high';
    c.drawImage(shell,-D.extent*.5,-h-D.margin,D.extent,D.extent);
    stroke(c,'#301d1a',.26,-1,-2.12,1,-2.12);
    stroke(c,'#281e27',.37,-.43,-2.24,.44,-2.24);
    c.save();c.rotate(-angle+hit*drift*.14*Math.sin(age*7.2)*Math.exp(-2.2*age));
    c.fillStyle='#522b21';c.fillRect(-1.04,-1.12,2.08,1.12);
    c.fillStyle=scene.light.day>.5?'#d38b3c':'#946257';c.fillRect(scene.light.side>0 ? .33 : -1.04,-1.12,.71,1.12);
    stroke(c,ink,.22,-1.16,-1.18,1.16,-1.18);
    for(let i=0;i<g.sandbags;i++)HB.abq.loadout.sack(c,-.72+i*.72,-.06,.96,i,g.L.sandbagKg);
    c.restore();
    if(exhaust>.025){
      for(let i=-1;i<=1;i++) {
        const f=(age*F.ventFlow+(i+1)/3)%1;
        c.globalAlpha=exhaust*(1-f);
        stroke(c,A.rim,.28,i,-h-.3,1.8*i,-h-1-f*F.plume/s);
      }
    }
    c.restore();
    if(!quiet && !bad && g.phase==='fly' && g.tookOff && g.st.balloon.altitude>2) {
      const b=g.st.balloon,D=T.silk,u=S.windAt(g,b.x,b.altitude)-b.vx;
      const knot=-D.knot;
      silk(c,x+s*(knot*Math.cos(angle)+D.arm*Math.sin(angle)),
        y+s*(knot*Math.sin(angle)-D.arm*Math.cos(angle)),s*1.35,u*.7,g.simT/g.L.timeScale,true);
    }
  }

  // Der Umriss und sein Schatten stammen aus denselben Volumenringen. Der
  // Bodenabstand verschiebt den ganzen Schatten, auch beim Rückzug am Schluss.
  function cast(c,g,x,y,k,size) {
    const h=g.st.balloon.altitude,sun=scene.light,D=T.fieldLight;
    if(h>=sun.fadeHeight)return;
    const mesh=HB.abq.envelope.shape(g.L.volume);
    c.save();c.translate(x,y);
    if(h<D.contact) {
      c.globalAlpha=D.opacity*(1-ease(h/D.contact));
      ellipse(c,0,0,size*D.basket,size*D.softness,D.shade);
    }
    c.translate(h*k*sun.castX,h*k*sun.skew);
    // Der Schatten bleibt im Maßstab des Felds, auch wenn der Korb für kleine
    // Bildschirme größer gezeichnet ist. So reicht er nicht bis zum Zielkreuz.
    c.transform(sun.castX*k,sun.skew*k,0,k*D.flatten,0,0);
    c.fillStyle=sun.shadow;c.globalAlpha=sun.cast*(1-ease(h/sun.fadeHeight));
    c.beginPath();
    for(const dir of [1,-1])for(let i=0;i<mesh.rings.length;i++) {
      const ring=mesh.rings[dir===1?i:mesh.rings.length-1-i];
      c.lineTo(ring.h,dir*ring.r*mesh.factor);
    }
    c.closePath();c.fill();
    c.fillRect(0,-D.basket,D.basket,D.basket*2);
    for(const d of [1,-1])stroke(c,sun.shadow,.16,D.basket,d,T.envelope3d.mouth,d*T.envelope3d.neck);
    c.restore();
  }

  function field(c,g,W,H,quiet){
    const L=g.L, k=cam.ppm, y=sy(0,1,H), X=x=>sx(x,1,W);
    const b=g.st.balloon;
    const sun=scene.light;
    const size=V.playerScale(g,W,H);
    cast(c,g,X(b.x),y,k,size);
    if(L.low?.duration){
      for(let j=0;j<20;j++){
        const x=X(1.95-j*12);
        if(x<0 || x>W+9*k)continue;
        const h=j?3:1;
        stroke(c,sun.shadow,1,x,y,x+h*sun.castX*k,y+h*sun.skew*k);
        for(let i=0;i<h*2;i++)stroke(c,i%2?'#fff5ce':'#a02e13',Math.max(1.6,k*.11),x,y-k*i*.5,x,y-k*(i+1)*.5);
      }
      return;
    }
    if(L.lesson || L.free)return;
    for(const wire of L.lines){
      for(const wx of [wire.x0,wire.x1]){
        const x=X(wx);stroke(c,ink,1.8,x,y,x,y-wire.h*k-3);
        stroke(c,ink,1.4,x-5,y-wire.h*k,x+5,y-wire.h*k);
      }
      stroke(c,ink,1,X(wire.x0),y-wire.h*k,X(wire.x1),y-wire.h*k);
    }
    if(L.crest)return;
    const left=X(L.field.x0), right=X(L.field.x1);
    if(L.low) {
      const ridge=L.low.bank;
      if(ridge) {
        // Der Korb landet auf genau dieser Kurve. Die sonnenabgewandte
        // Flanke und der Schlagschatten liegen westlich der Kuppe.
        const {x:cx,r,h}=ridge;
        const x=X(cx);
        c.save();
        c.fillStyle='#49354c81';
        c.beginPath();c.moveTo(X(cx-r)+h*k*sun.castX,y+h*k*sun.skew);
        c.lineTo(x,y-k*h*.23);c.lineTo(X(cx+r),y);c.lineTo(x,y+k*.31);c.fill();
        const wall=c.createLinearGradient(X(cx-r),y,X(cx+r),y);
        for(const [u,color] of [[0,'#aa7853'],[.24,'#70423c'],[.44,'#523039'],[.506,'#c07633'],[.55,'#ffbc62'],[.76,'#ee9448'],[1,'#ffdb8d']])
          wall.addColorStop(u,color);
        c.fillStyle=wall;c.strokeStyle='#9e592d';c.lineWidth=.85;c.beginPath();
        for(let i=0;i<=64;i++){
          const wx=cx-r+i*r/32;
          c.lineTo(X(wx),y-k*S.terrain(L,wx));
        }
        c.stroke();c.lineTo(x,y+.06*k);c.closePath();c.fill();
        c.clip();const random=HB.abq.paper.rng(3549);
        for(let i=0;i<140;i++){
          c.fillStyle=i%2?'#fdf1ae55':'#5f2d2844';
          c.fillRect(x+(random()-.5)*k*r*2,y-random()*h*k,.1*k+random()*k*.3,.65);
        }
        c.restore();
      }
      // Eine blasse Salzspur am Boden zwischen den beiden echten Feldgrenzen.
      c.save();
      const tone=c.createLinearGradient(0,y-.82*k,0,y+.82*k);
      tone.addColorStop(0,'#fffae300');tone.addColorStop(.5,'#fffbeeec');tone.addColorStop(1,'#fffae300');
      c.fillStyle=tone;c.fillRect(left,y-.82*k,right-left,1.64*k);
      stroke(c,'#fdf7df',Math.max(1.7,.1*k),left,y,right,y);
      for(const x of [left,right])stroke(c,'#9b3d25',Math.max(1,k*.07),x,y-k*.22,x,y+k*.22);
      c.restore();
      if(!L.low.approach) {
        const stake=X(1.95);
        stroke(c,sun.shadow,1,stake,y,stake+sun.castX*k,y+sun.skew*k);
        for(let i=0;i<4;i++)stroke(c,i%2?'#f85223':'#612d26',Math.max(1.6,k*.095),stake,y-k*i*.25,stake,y-k*(i+1)*.25);
      }
    }
    const D=T.silk;
    for(const wx of [L.field.x0,L.field.x1]){
      const pole=L.low?.pole??(L.pass?11:D.pole);
      const x=X(wx),height=pole*k,span=L.low?Math.max(13,k*2.15):Math.min(D.max,Math.max(D.min,D.width*k));
      c.save();c.globalAlpha=sun.cast;
      stroke(c,sun.shadow,1,x,y,x+height*sun.castX,y+height*sun.skew);c.restore();
      for(let i=0;i<D.sections;i++)stroke(c,i%2?D.white:D.ink,Math.max(1,L.low?k*.095:k),
        x,y-i*height/D.sections,x,y-(i+1)*height/D.sections);
      if(!quiet || L.low)silk(c,x,y-height,span,S.windAt(g,wx,pole),g.simT/L.timeScale,false);
    }
  }

  // Der tatsächliche Aufsetzpunkt entscheidet, wie weit die Mannschaft fährt.
  // Kabine und Ladung sind separate Ausschnitte desselben Fotos. Die Naben rollen mit dem Weg.
  function wagon(c,g,W,H) {
    const D=T.car, photos=HB.abq.images;
    if(!photos.truck?.ready || !photos.freight?.ready)return;
    const origin=sx(g.L.target?.x??(g.L.field.x1+D.park),1,W),y=sy(0,1,H)+D.drop*cam.ppm;
    const width=Math.max(26,Math.min(89,cam.ppm*D.width));
    const s=width/D.source;
    const age=!g.L.target && g.result?.home&&!reduced?Math.max(0,g.phaseT-D.wait):0;
    const f=ease(age/D.drive);
    const shift=Math.min(0,g.st.balloon.x+D.width*D.stop-g.L.field.x1-D.park)*f;
    const x=origin+shift*cam.ppm;
    if(x < -width || x>W+width)return;
    const brake=Math.max(0,age-D.drive);
    const jolt=Math.sin(brake*D.beat)*Math.exp(-brake*D.decay);
    const rumble=Math.sin(shift/D.road)*f*(1-f);
    c.save(); c.translate(x,y);
    const sun=scene.light;
    c.save();
    c.transform(1,0,-sun.castX,-sun.skew,0,0);
    c.fillStyle=sun.shadow;c.globalAlpha=sun.cast;
    c.fillRect(-width*.39,-width*.28,width*.78,width*.28);
    c.restore();
    ellipse(c,0,0,width*.43,width*.023,'#211d26c9');
    c.scale(-s,s);
    if(sun.day<1)c.filter=`brightness(${.7+.3*sun.day})`;
    c.translate(-D.source*.5,-D.height);
    c.save();c.translate(D.pivotX,D.pivotY);
    c.rotate(D.swing*(jolt+rumble));
    c.drawImage(photos.freight,-D.pivotX,-D.pivotY+D.shock*(rumble-jolt),D.source,D.height);
    c.restore();
    c.drawImage(photos.truck,0,0,D.source,D.height);
    for(const [id,cx,cy,r] of D.wheels)if(photos[id]?.ready) {
      c.save();c.translate(cx,cy);c.rotate(-shift*D.source/(D.radius*D.width));
      c.drawImage(photos[id],-r,-r,r*2,r*2);c.restore();
    }
    c.restore();
  }

  function objects(c,g,W,H,quiet){
    if(g.plane && g.phase==='fly') {
      const p=g.plane, size=T.feedback.aircraft;
      const scale=Math.max(size.min,Math.min(size.max,size.width*cam.ppm))/48;
      c.save();c.translate(sx(p.x,1,W),sy(p.alt,1,H));c.scale(scale,scale);
      c.fillStyle='#192737';
      c.beginPath();c.moveTo(-24,1);c.quadraticCurveTo(-23,-2,-16,-2);
      c.lineTo(-10,-6);c.lineTo(-2,-6);c.lineTo(5,-2);c.lineTo(17,-3);
      c.lineTo(21,-10);c.lineTo(24,-10);c.lineTo(23,0);
      c.lineTo(3,3);c.lineTo(-17,4);c.quadraticCurveTo(-24,4,-24,1);c.fill();
      stroke(c,'#fff0cc',1.8,-22,0,-13,-1,3,-1,18,-2);
      stroke(c,'#192737',3,-11,-6,5,-10);
      stroke(c,'#192737',3,-11,-5,-1,8,7,9);
      stroke(c,'#d84e2a',3,20,-5,22,-9);
      c.restore();
    }
    if(!quiet && !g.replay && g.phase!=='done' && g.scan) for(const p of g.pibals){
      // Beim Start läuft die Messung weiter. Die Spur verschwindet nach der höchsten Messschicht.
      const above = p.alt - (g.L.probeBands??S.BANDS)*S.BAND;
      const fade = 1 - ease(above/(T.start.probeSpeed*g.L.timeScale*T.start.trailFade));
      if(fade<=0 || p.age>=T.start.probeLife || p.alt<=0)continue;
      drawLine(c,p.trail,W,H,{color:A.rim,width:1.2,dash:[1,5],alpha:T.start.trailOpacity*fade});
      const x=sx(p.x,1,W), y=sy(p.alt,1,H);
      c.save(); c.globalAlpha=fade;
      stroke(c,ink,.7,x,y,x+1,y+11); ellipse(c,x,y,4.2,5.1,'#ffffef'); c.restore();
    }
    for(const bag of g.drops) {
      c.save(); c.translate(sx(bag.x,1,W),sy(bag.alt,1,H)); c.rotate(bag.landed?1.4:bag.spin);
      const w=g.L.low?Math.max(F.bagSize,cam.ppm*.96):F.bagSize;
      HB.abq.loadout.sack(c,0,0,w,0,g.L.sandbagKg);
      c.restore();
    }
    if(g.marker){
      const m=g.marker,x=sx(m.x,1,W),y=sy(m.alt,1,H);
      if(!m.landed) stroke(c,A.red,2,x,y,x+2,y-9,x-1,y-15);
      ellipse(c,x,y,3,3,ink);
    }
  }

  function drawLine(ctx, pts, W, H, style) {
    if (pts.length < 2) return;
    ctx.save(); ctx.strokeStyle = style.color; ctx.lineWidth = style.width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (style.dash) ctx.setLineDash(style.dash);
    ctx.globalAlpha = style.alpha == null ? 1 : style.alpha;
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, sx(q.x, 1, W), sy(q.alt, 1, H)));
    ctx.stroke(); ctx.restore();
  }
  V.burst = function (x, alt, kind, n) {
    const COL = { spark: ['#fff27a', '#ffb000', '#ffffff'], splash: ['#8fc4e8', '#ffffff', '#4f8fb8'], sand: ['#c9b48a', '#a68b5b'], feather: ['#2b2b2b', '#777'] }[kind];
    if (kind === 'splash' || kind === 'spark') rings.push({x, alt, age: 0});
    if (reduced) n = Math.ceil(n / Q.reducedDivisor);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Q.kick + Math.random() * Q.speed;
      fx.push({ x, alt, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v + (kind === 'splash' ? Q.splash : 0), spin: Math.sin(i) * Q.spin, life: 1, color: COL[i % COL.length], kind });
    }
  };
  function stepFx(dt) {
    for (const ring of rings) ring.age += dt;
    rings = rings.filter(r => r.age < Q.ring);
    for (const f of fx) {
      f.life -= dt / Q.lifetime;
      f.vy -= (f.kind === 'feather' ? Q.air : Q.gravity) * dt;
      f.vx *= 1 - dt * Q.drag; f.x += f.vx * dt; f.alt += f.vy * dt;
    }
    fx = fx.filter((f) => f.life > 0);
  }
  function drawFx(ctx, W, H) {
    ctx.save(); ctx.strokeStyle = A.rim; ctx.lineWidth = 3;
    for (const r of rings) {
      const t = r.age / Q.ring;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.arc(sx(r.x, 1, W), sy(r.alt, 1, H), Q.reach * Math.sqrt(t), 0, Math.PI * 2); ctx.stroke();
    }
    for (const f of fx) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5)); ctx.fillStyle = f.color;
      const x = sx(f.x, 1, W), y = sy(f.alt, 1, H);
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.life * f.spin);
      const w = Q.chip;
      ctx.fillRect(-w / 2, -Q.chip / 2, w, Q.chip); ctx.restore();
    }
    ctx.restore();
  }

  // Die Gondel bleibt auch am oberen Umkehrpunkt erkennbar.
  V.playerScale = function(g,W,H,ppm=cam?.ppm || 1) {
    if(g.L.low)return ppm;
    if(g.L.pass){
      const zoom=ppm/lens(W,H);
      return Math.max(24,Math.min(W*.25,H*.253,194,Math.max(108,H*.182)*Math.pow(zoom,.77)))/24;
    }
    const normal=lens(W,H);
    const flight=Math.min(A.maxHeight,W*A.flightWidth,Math.max(normal*VIS*24,Math.min(H*A.flightHeight,A.minHeight*1.45)));
    return Math.max(A.heroEnd,flight*ppm/normal)/24;
  };
  V.draw = function(c,g,W,H,dt,quiet=false,landscapeOnly=false,details=false){
    const base=cam;
    if(shake>0){
      const a=K.shake*shake/cam.ppm;
      cam={...base,x:base.x+Math.sin(tremor*E.spring*2)*a,alt:base.alt+Math.sin(tremor*E.spring*3)*a};
    }
    scene.setRiver(g.L.lesson || g.L.free ? null : g.L.river);
    if(g.L.low) {
      const far=lens(W,H);
      scene.setCamera(cam.x,cam.alt*cam.ppm/far,far);
    } else scene.setCamera(cam.x,cam.alt,cam.ppm);
    scene.setTime(g.simT/g.L.timeScale);
    scene.update(dt); scene.draw(W,H,g);
    if(landscapeOnly){scene.drawFront();cam=base;return;}
    field(c,g,W,H,quiet);
    if(!g.L.lesson && !g.L.free && !g.L.low && (!g.L.pass || g.L.target))wagon(c,g,W,H);
    if(!quiet && g.plan)HB.abq.chart.drawOnRoute(c,g,W,H,V);
    if(!quiet && !g.L.low && (g.replay || (details && g.phase==='done'))){
      const R=T.replay;
      const style=g.replay ? {width:R.path} : {width:R.path*.87,dash:[4,3]};
      drawLine(c,g.track,W,H,{...style,width:style.width+1.25,color:R.shadow,alpha:R.alpha});
      drawLine(c,g.track,W,H,{...style,color:R.stroke});
    }
    if(!quiet && !g.L.low) {
      if(details && g.phase==='fly' && !g.L.lesson && !g.replay && !g.scan && g.summitAt==null)history(c,g,W,H);
      if(details && !g.scan)HB.abq.survey.currents(c,g,W,H,V);
      HB.abq.survey.draw(c,g,W,H,V);
      if(details)ghost(c,g,W,H);
    }
    objects(c,g,W,H,quiet);
    const b=g.st.balloon;
    balloon(c,sx(b.x,1,W),sy(b.altitude,1,H),V.playerScale(g,W,H),g,W,H,quiet);
    drawFx(c,W,H);scene.drawFront();
    cam=base;
  };
  V.reset=()=>{bumpAge=Infinity;intensity=0;rings=[];fire=exhaust=refresh=0;trajectory=[];fx=[];cam=null;shake=0;};
  HB.abq.view=V;
})(globalThis.HB);
