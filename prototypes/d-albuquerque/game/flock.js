// Silhouetten hinter dem Grat. Die beiden Schwingen knicken nacheinander
// ab. Auch beim Flügelschlag bleibt die Strichstärke unter der des Windmessers.
(function(HB) {
  'use strict';
  const K=HB.abq.tune.cranes;
  const still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function draw(c,project,t,W) {
    if(still || t<K.start || t>K.end)return;
    const x=K.origin-K.speed*(t-K.start);
    const fade=Math.min(1,(t-K.start)/K.fade,(K.end-t)/K.fade);
    c.save();c.lineJoin='round';c.lineCap='round';c.strokeStyle=K.ink;
    for(const [dx,dy,size,offset] of K.formation) {
      const p=project(x+dx,K.altitude+dy,K.depth);
      const w=K.length*size*p.k;
      if(p.x < -w || p.x>W+w)continue;
      const phase=t*K.hz*Math.PI*2+offset;
      const arm=-Math.sin(phase)*w*K.sweep;
      const tip=arm-Math.sin(phase-K.lag)*w*K.sweep;
      const y=p.y+Math.sin(phase)*w*K.bob;
      c.globalAlpha=K.opacity*fade*size;
      c.lineWidth=Math.max(K.minimum,w*K.stroke);
      c.beginPath();c.moveTo(p.x-w*.46,y);c.lineTo(p.x+w*.38,y);
      for(const side of [-1,1]) {
        c.moveTo(p.x-w*.08,y);
        c.lineTo(p.x+side*w*.17,y+arm+side*w*.06);
        c.lineTo(p.x+w*.22+side*w*.31,y+tip+side*w*.13);
      }
      c.stroke();
    }
    c.restore();
  }
  HB.abq.flock={draw};
})(globalThis.HB);
