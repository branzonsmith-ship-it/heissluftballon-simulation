// Hinweise sind Lesezugriffe. Der Höhenregler erhält weder Zielpositionen noch Hinweise.
(function(HB) {
  'use strict';
  const {sim:S,tune:T}=HB.abq;
  function guide(g,trim,aim,cut) {
    const L=g.L,b=g.st.balloon;
    const wind=S.windAt(g,b.x,b.altitude);
    const back=g.marker?.landed || (!g.marker && L.target && b.x<L.target.x-L.target.r);
    const braking=trim && trim.target<0 && !b.onGround && b.vy<=-L.trialBrake &&
      g.sandbags && !g.drops.some(d=>d.time>=(g.returnAt??0));
    if(aim?.hit)return ['marker','M    Jetzt den Marker abwerfen'];
    if(L.leg) {
      const valley=L.id==='cappadocia';
      if(trim) {
        if(valley && b.altitude>=L.climbAt && trim.target===T.trim.lower && b.x<L.field.x0)
          return ['burn','↑    Steig in den Höhenwind nach rechts'];
        if(trim.target>T.trim.approach && b.x>=L.descentX)
          return ['vent',valley?'↓    Lass dich vom Talwind zurücktragen':'↓    Für den Anflug tiefer gehen'];
        if(trim.target===T.trim.approach && (valley?b.x<=L.finalX && b.vx<0:b.x>=L.finalX))
          return ['vent','↓    Jetzt beim Wagen landen'];
        if(braking)return ['bag','S    Ein Sack bremst den Fall'];
      }
      if(valley) {
        if(b.x<L.field.x0 && wind<T.wind.calm && b.vx>=-L.returnSpeed && b.altitude<L.climbAt)return ['','Die Luft im Tal steht fast still.'];
        if(b.x<L.field.x0 && b.altitude<L.upper && wind<T.wind.calm)
          return ['',trim?'Der Höhenwind liegt über der Kaltluft.':'Steig über die kalte Luft im Tal.'];
        if(b.x>L.descentX && wind>0)return ['','Der Talwind trägt dich zurück zum Wagen.'];
        if(b.vx>0 && b.x<L.descentX)return ['','Fahre über den Wagen hinaus.'];
      } else {
        if(aim)return ['','Der Ring zeigt, wo der Marker landet.'];
        if(!g.marker && b.x<L.target.x+L.target.r)return ['','Der Seewind trägt den Marker nach rechts.'];
        if(b.x<L.descentX)return ['','Bleib im Seewind. Das Landefeld liegt weiter rechts.'];
      }
      return ['','Lande zwischen den beiden Windsäcken.'];
    }
    if(trim && back) {
      if(!g.returning && trim.target<T.trim.windChange && b.x<L.target.x+T.trim.climbCue)
        return ['burn','↑    Steig in den Wind nach rechts'];
      if(trim.target>=T.trim.windChange && b.x>=L.descentX)
        return ['vent','↓    Zurück in den Bodenwind'];
      if(g.returning && trim.target===T.trim.approach && b.x<=T.trim.landAt && b.vx<0)
        return ['vent','↓    Jetzt beim Wagen landen'];
      if(g.returning && braking)return ['bag','S    Ein Sack bremst den Fall'];
    }
    if(g.phaseT<T.cue.firstClimb) {
      if(b.onGround)return ['','Die Luft wird wärmer.'];
      if(b.vy>T.cue.coast && cut)return ['','Flamme aus. Der Ballon steigt weiter.'];
    }
    if(aim)return ['','Der Ring zeigt, wo der Marker landet.'];
    if(!g.marker && !back)return ['','Wirf den Marker ins rote X.'];
    if(!g.returning && back && wind>0 && b.vx<0)return ['','Der Wind dreht vor dem Ballon.'];
    if(!trim && !g.returning && back)return ['','Oben weht der Wind zurück.'];
    if(!trim && b.x>=L.descentX)return ['','Zum Landen in den Bodenwind sinken.'];
    if(g.returning && !b.onGround)return ['','Lande zwischen den beiden Windsäcken.'];
    return ['',''];
  }
  HB.abq.guide=guide;
})(globalThis.HB);
