// Vorführung: folgt denselben leuchtenden Tasten wie der Pilot. Keine Schreibzugriffe
// auf Position, Tempo oder Temperatur. "stage" ist nur eine Hilfe für das Testprotokoll.
(function(HB) {
  'use strict';
  function create(){return {stage:'marker', waiting:null};}
  function control(ap,g) {
    const S=HB.abq.sim, A=HB.abq.tuning.lesson;
    if(g.phase==='scout') {
      if(!g.pibals.length) S.releasePibal(g);
      if(Object.keys(g.known).length===S.BANDS) S.launch(g);
      return;
    }
    const cue=g.aid.cue;
    if(!cue) { ap.waiting=null; return; }
    if(ap.waiting!==cue) { ap.waiting=cue; ap.when=g.phaseT+A.demoReaction; }
    if(g.phaseT<ap.when)return;
    if(cue==='marker') S.dropMarker(g);
    else S.press(g,cue);
    ap.stage=cue==='marker'?'climb':cue==='vent'?'down':g.aid.braked?'home':'return';
    ap.waiting=null;
  }
  HB.abq.autopilot={create,control};
})(globalThis.HB=globalThis.HB||{});
