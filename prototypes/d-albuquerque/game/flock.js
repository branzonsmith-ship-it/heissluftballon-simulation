// Zwei Ausschnitte desselben Kranichs. Die beiden Schwingen sitzen vor und
// hinter dem Rumpf. Die Handschwinge folgt der Armschwinge etwas verzögert.
(function(HB) {
  'use strict';
  const K=HB.abq.tune.cranes;
  const still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function wing(c,img,phase,far) {
    const sign=far?-1:1;
    const arm=K.sweep*Math.sin(phase), hand=K.sweep*Math.sin(phase-K.lag);
    const dy=a=>Math.sin(a)-sign*K.elevation*Math.cos(a);
    const dx=a=>sign*K.angle*Math.cos(a);
    function panel(y,h,a) {
      c.save();c.transform(1,0,dx(a),dy(a),0,0);
      c.drawImage(img,0,y,img.width,h,-K.pivot,0,img.width,h);c.restore();
    }
    c.save();
    if(far)c.globalAlpha*=K.far;
    panel(0,K.joint+1,arm);
    c.translate(dx(arm)*K.joint,dy(arm)*K.joint);
    panel(K.joint,img.height-K.joint,hand);
    c.restore();
  }
  function draw(c,project,t,W) {
    const {crane,wing:feathers}=HB.abq.images;
    if(still || !crane?.ready || !feathers?.ready || t<K.start || t>K.end)return;
    const x=K.origin-K.speed*(t-K.start);
    const fade=Math.min(1,(t-K.start)/K.fade,(K.end-t)/K.fade);
    for(const [dx,dy,size,offset] of K.formation) {
      const p=project(x+dx,K.altitude+dy,K.depth);
      const width=K.length*size*p.k;
      if(p.x < -width || p.x>W+width)continue;
      const beat=t*K.hz*Math.PI*2+offset;
      const s=width/crane.width;
      c.save();c.translate(p.x,p.y-Math.sin(beat)*width*K.bob);
      c.globalAlpha=K.opacity*fade;
      c.scale(s,s);
      wing(c,feathers,beat,true);
      c.drawImage(crane,-K.rootX,-K.rootY);
      wing(c,feathers,beat,false);
      c.restore();
    }
  }
  HB.abq.flock={draw};
})(globalThis.HB);
