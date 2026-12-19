// Nur im Versuch 10 vor balloon.js laden. Kein Patch in Prototyp D.
// Die Messung bezieht sich auf Meereshöhe, das Spiel auf den Startplatz.
(function(){
 const profile=h=>Column.air(SoundingSettings.site+h);
 HB.physics.atmosphere={...HB.physics.atmosphere,
   pressure:(_,h)=>profile(h).p,outsideTemp:(_,h)=>profile(h).T,
   density:(p,T)=>p/(Column.R*T)};
 const K=RiseSettings;
 for(const key of ['burnSeconds','startTemp','rate','endHeight','endDrift','grain'])
   TakeSettings[key]=K[key];
 Object.assign(TakeSettings.sound,K.sound);
})();
