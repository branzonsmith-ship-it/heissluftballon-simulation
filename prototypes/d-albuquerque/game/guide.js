// Kurze Lesart der Instrumente. Im Bild erscheinen nur Beobachtungen,
// die auf der aktuellen Messung oder dem Zustand des Korbs beruhen.
(function(HB) {
  'use strict';
  const {sim:S,tune:T}=HB.abq;
  const list={
    hover:[
      'Sobald der Korb abhebt, startet die Uhr. Bleib 60 Flugsekunden unter der Drei-Meter-Linie, ohne aufzusetzen.',
      'Der Start zählt als erster Heizstoß. Den zweiten und dritten kannst du selbst auslösen oder beide in der Flugkurve planen.',
    ],
    salt:[
      'Abheben zündet den Brenner einmal. Das Ventil lässt heiße Luft oben aus der Hülle.',
      'Auch mit offenem Ventil steigt der Korb noch ein Stück. Entscheidend ist, wann du es öffnest.',
    ],
    skim:[
      'Der erste Heizstoß hebt dich an. Wann der zweite kommt, bestimmst du.',
      'Der Korb muss den Salzwall überqueren und dabei unter fünf Metern bleiben. Mit I siehst du die Grenze. Die Windsäcke markieren die Landung.',
    ],
    rescue:[
      'Der Anflug beginnt schon im Sinken. Ein Sack wiegt 15 kg. Du kannst ihn nur einmal abwerfen.',
      'Die Last ändert sich sofort. Der Korb braucht noch Zeit, um langsamer zu werden.',
    ],
    box:[
      'Der kleine weiße Ballon misst den Wind. Die Pfeile links zeigen, wohin er dich in jeder Höhe trägt.',
      'Wirf den Marker beim türkisfarbenen Wagen ab. Mit I siehst du die Flugbahn. Ein Fehlwurf lässt sich wiederholen.',
      'Für den Rückweg brauchst du Wind in die andere Richtung. Beim Sinken fährst du weiter.',
    ],
    coast:[
      'Mit I siehst du die Flugbahn des Markers. Auch im Fallen trägt ihn der Wind.',
      'Die Windsäcke stehen hinter dem Wagen. Im Landeanflug zählt die Strecke, die der Korb beim Sinken zurücklegt.',
    ],
    tuebingen:[
      'Der erste Buchenwald ist 42 m hoch. Die helle Wiese dahinter ist dein Landefeld. Halte den Korb bis zur letzten Baumkrone über den Wipfeln.',
      'Im Neckartal weht der Wind nach rechts. Oberhalb von 82 m kannst du in der Gegenströmung zurückfahren.',
    ],
    bhutan:[
      'Die Lichtung liegt zwischen zwei Graten. Der erste ist 83 m hoch. In der Windkarte siehst du die Konturen.',
      'Etwas über den Wipfeln dreht der Wind. Sink rechtzeitig wieder in die untere Schicht.',
    ],
    tibet:[
      'Wirf den Marker beim Wagen im Tal ab. Die beiden Pässe sind 148 und 331 m hoch. Die Karte zeigt dir die Form beider Hänge.',
      'In der mittleren Schicht trägt dich der Wind zurück. Wenn du höher steigst, kommst du über den letzten Pass. Ein Sandsack hilft beim Steigen.',
      'Hinter dem Pass beginnt bei 510 m die Wolkenschicht. Darüber kannst du so weit fliegen, wie du willst. Der höchste Wind trägt dich wieder zurück.',
    ],
    cappadocia:[
      'Im Tal bewegt sich die Luft kaum. Suche mit der Windsonde eine Strömung nach rechts.',
      'Auf der anderen Seite trägt die tiefere Luft dich zurück. Beim Sinken darfst du also zunächst am Feld vorbeifahren.',
    ],
    free:[
      'Hier gibt es keine Feldgrenze. Du kannst umkehren, so weit wie möglich fahren oder direkt wieder landen.',
      'Die Anzeige zählt die gesamte Strecke, auch auf dem Rückweg. Mit der Pausentaste kannst du ein Foto speichern.',
    ],
    heat:['Ein Heizstoß genügt. Schau auf den Korb, wenn die Flamme schon wieder aus ist.'],
    wind:['Der Wind ändert sich mit der Höhe. Beobachte den Windsack und die Fahrt des Korbs.'],
    weight:['Der zweite Korb sinkt mit seiner ganzen Last. Vergleiche beide Geschwindigkeiten beim Aufsetzen.'],
  };
  function lines(route,g,assist) {
    const text=[...list[route]];
    if(g.L.low)text.push('Unter „Flug planen“ verschiebst du den Eingriff. „So fliegen“ führt ihn zu diesem Zeitpunkt aus.');
    else if(!g.L.lesson) {
      text.push(assist?'Tippe auf eine Höhe oder nutze Höher und Tiefer. Die Höhenhilfe hält dein Ziel. Die unterste Stufe ist die Landung.':
        'Im Handflug hältst du Brenner oder Ventil gedrückt. Die heiße Luft wirkt nach dem Loslassen weiter.');
      if(g.L.analysis || g.L.morning)text.splice(2,1,'An jedem Morgen ändert sich der Wind. Prüfe mit der Sonde, in welcher Schicht der Rückweg möglich ist.');
    }
    return text;
  }
  function explain(route,g,assist) {
    if(g.L.pass)return list[route][g.summitAt!=null?2:g.st.balloon.altitude>100?1:0];
    if(g.L.low || g.L.lesson)return lines(route,g,assist)[g.L.low && g.low.when==null?1:0];
    if(!assist)return 'Der Brenner erwärmt die Luft. Das Ventil lässt heiße Luft ab. Beides wirkt verzögert.';
    if(g.st.balloon.vy<-1.2)return 'Ein abgeworfener Sandsack macht den Korb leichter. Die Sinkgeschwindigkeit ändert sich erst danach.';
    if(S.needsMarker(g))return 'Beim Abwurf vor dem Wagen trägt der Wind den Marker noch ein Stück weiter.';
    if(g.L.leg && !g.L.target)return list.cappadocia[g.st.balloon.altitude>150?1:0];
    if(g.L.free)return 'Eine tiefere oder höhere Luftschicht kann dich in eine andere Richtung tragen.';
    if(!g.L.leg && !g.returning)return 'Mit I siehst du den Wind. Wähle eine Höhe, in der er dich zurückträgt.';
    return 'Die letzte Stufe unter 18 m ist die Landung. Der Wind trägt dich auch im Sinkflug weiter.';
  }
  function observation(g,aim,trim) {
    if(!g.tookOff || g.phase!=='fly' || g.L.free)return '';
    const b=g.st.balloon,L=g.L;
    if(L.pass){
      if(g.summitAt!=null)return '';
      if(L.crest && b.x>=L.crest)return 'Wolkenbasis 510 m   ·   Steig weiter.';
      if(S.needsMarker(g))return aim?.hit?'Jetzt abwerfen.':b.x>390?'Auf 196 m trägt dich der Wind zum Wagen zurück.':'Abwurf beim Wagen im Tal.';
      const next=L.hills.find(q=>q.x>b.x-5);
      if(next && b.altitude<next.h+5 && b.x<next.x){
        if(L.crest)return 'Passhöhe '+next.h+' m   ·   Steig über die Gegenströmung.';
        if(L.pass==='wood')return next===L.hills[0]?'Der erste Grat liegt auf 83 m.':'Vor dem zweiten Grat liegt die Lichtung.';
        return next===L.hills[0]?'Baumkronen auf 42 m.':'Lande vor dem zweiten Waldstück.';
      }
      if(!L.crest && b.x>L.hills[0].x+20)return 'Zwischen den Windsäcken landen.';
      return '';
    }
    if(b.vy<=-L.impact && b.altitude<75)return 'Zu schnell für eine sichere Landung.';
    if(g.marker && !g.marker.landed)return '';
    if(S.needsMarker(g)) {
      if(aim?.hit)return 'Jetzt abwerfen';
      if(g.phaseT>2 && g.phaseT<8)return 'Der Wind trägt den Marker im Fallen weiter.';
      if(g.attempts && aim && (L.target.x-aim.x)*b.vx<0)return 'Der Wagen liegt hinter dir. Wo weht der Wind zurück?';
    }else if(!L.leg && !g.returning && b.vx<-.65 && S.reversal(g) && trim?.target<=T.trim.lower) {
      return 'Oben trägt dich der Wind zurück zum Start.';
    }else if(L.leg && !L.target && b.x<70 && trim?.target<200 && Object.values(g.known).some(v=>v>2)){
      return 'Die Sonde hat weiter oben Wind nach rechts gefunden.';
    }else if(trim?.target===T.trim.approach && Math.abs(b.altitude-T.trim.approach)<4){
      return 'Auf 18 m hält die Höhenhilfe den Korb in der Luft.';
    }
    return '';
  }
  HB.abq.guide={lines,explain,observation};
})(globalThis.HB);
