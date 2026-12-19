// Tafel IV: Personen zusteigen lassen.
HB.lessons.register({
  id: 'last',
  numeral: 'IV',
  title: 'Die Last',
  intro: 'Jeder Mensch an Bord wiegt etwa 80 kg. Lass sie einsteigen.',
  unlocks: { controls: ['burner', 'vent'], params: ['passengers'], figures: ['forces'] },
  initial: { params: { passengers: 1 }, balloon: { innerTemp: 273.15 + 60 } },
  update(state, events, st) {
    const n = state.params.passengers;
    st.task = n < 5 ? `Lass mindestens fünf Menschen einsteigen (jetzt ${n}) – und heb ab.` : 'Fünf an Bord. Jetzt abheben!';
    st.progress = Math.min(1, n / 5) * (state.balloon.onGround ? 0.8 : 1);
    if (n >= 5 && state.balloon.altitude > 15) {
      st.done = true;
      st.lesson = 'Mehr Last braucht mehr Unterschied zwischen innen und außen – also heißere Luft. ' +
        'Pfeil B wird länger, A muss mithalten.';
    }
  },
});
