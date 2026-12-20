// Montagezeit in Flugsekunden. Dieselbe Lichtquelle für alle Bildschichten und für die Wiederholung.
(function(HB) {
  'use strict';
  const K=HB.abq.tune.daylight;
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function at(def,t,base) {
    t+=def.offset||0;
    if(def.evening) {
      const e=HB.abq.tune.evening;
      const night=smooth((t-e.start)/e.duration);
      const day=1-night,run=base.run+night*1.4;
      return {...base,t,dawn:false,night,edge:-K.penumbra+night*(K.edgeHeight+K.penumbra),
        rise:day,day,run,castX:-base.side*run,cast:base.cast*(.18+.82*day),
        warmth:Math.round((1.04-night*.56)*64)/64};
    }
    const dawn=!def.kind && !def.photo;
    const rise=dawn?smooth(t/K.climb):1;
    const edge=dawn?K.edgeHeight*(1-rise/smooth(K.sunrise/K.climb)):-K.penumbra;
    const day=smooth(.5-edge/K.penumbra);
    const run=base.run*(1+(1-rise)*K.length);
    return {...base,t,dawn,edge,rise,day,run,castX:-base.side*run,cast:base.cast*(K.indirect+(1-K.indirect)*day)};
  }
  // Weltwinkel der Sonnenscheibe. Das Objektiv gilt auch für das Spiegelbild.
  function position(s,project) {
    const p=project(0,0,K.depth), unit=p.k/(1-K.depth);
    return {x:p.x+unit*(K.east-K.travel*s.rise),y:p.y-unit*(K.start+K.incline*s.rise),r:unit*K.radius};
  }
  function sunrise(c,s,project) {
    if(!s.dawn)return;
    const {x,y,r}=position(s,project);
    const spread=r*K.bloom;
    const halo=c.createRadialGradient(x,y,r*.2,x,y,spread);
    halo.addColorStop(0,'#fff0c8');halo.addColorStop(.15,'#ffb067bf');
    halo.addColorStop(.39,'#fa784650');halo.addColorStop(1,'#e3421e00');
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=K.glare*(1-s.rise*.38);
    c.fillStyle=halo;c.fillRect(x-spread,y-spread,spread*2,spread*2);
    c.globalAlpha=1;c.fillStyle=K.disc;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    c.restore();
  }
  // Schlieren liegen in der Wasserfläche und folgen dem Azimut der Sonne.
  function reflection(c,s,project,top,depth) {
    if(!s.dawn||!s.day)return;
    const {x,r}=position(s,project);
    const random=HB.abq.paper.rng(K.seed);
    c.save();c.clip();c.globalCompositeOperation='screen';
    for(let i=0;i<K.glints;i++) {
      const v=random(),w=r*(.3+random()*3)*(1+v);
      const dx=(random()-.5)*r*(3+v*5);
      const a=.5+.5*Math.sin(i+s.t*K.flicker);
      c.fillStyle=i%3?'#ffc165':K.disc;c.globalAlpha=a*s.day*K.reflect;
      c.fillRect(x+dx-w/2,top+depth*v,w,.55+random()*.83);
    }
    c.restore();
  }
  // Leichter Schatten im Tal. Die Kammlinie bekommt zuerst das direkte Licht.
  function valley(c,s,W,H,skyline,ground) {
    if(!s.dawn || s.t>=K.sunrise*(1+K.linger))return;
    const t=s.t/K.sunrise;
    const y=skyline+(ground-skyline)*t;
    const fade=c.createLinearGradient(0,y-K.feather*H,0,y+K.feather*H);
    fade.addColorStop(0,'#ffffff00');fade.addColorStop(.56,K.rock);fade.addColorStop(1,K.floor);
    c.save();c.globalCompositeOperation='multiply';
    c.globalAlpha=1-smooth(t-K.linger);c.fillStyle=fade;c.fillRect(0,0,W,H);
    c.globalAlpha=K.twilight*(1-s.rise);c.fillStyle=K.sky;c.fillRect(0,0,W,H);
    c.restore();
  }
  HB.abq.daylight={at,position,sunrise,reflection,valley};
})(globalThis.HB);
