// Tafel VII: Alles frei, inklusive Wind und Hüllengröße. Keine Aufgabe.
HB.lessons.register({
  id: 'freie-fahrt',
  numeral: 'VII',
  title: 'Freie Fahrt',
  intro: 'Alles, was du gelernt hast – und der Wind.',
  unlocks: {
    controls: ['burner', 'vent', 'time'],
    params: ['passengers', 'groundTemp', 'volume', 'windSpeed'],
    figures: ['particles', 'forces', 'lens', 'scale', 'thermometer'],
  },
  initial: { params: { windSpeed: 3 }, balloon: { innerTemp: 273.15 + 70 } },
  update(state, events, st) {
    st.task = 'Fahre, wohin der Wind dich trägt.';
    st.progress = null;
  },
});
