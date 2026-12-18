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
    const x = Math.abs(state.balloon.x);
    st.task = x < 300 ? `Fahre mit dem Wind 300 m weit (jetzt ${Math.round(x)} m).` : 'Frei fahren – oder weiter zum Parcours.';
    st.progress = Math.min(1, x / 300);
    if (x >= 300 && !st.done) {
      st.done = true;
      st.lesson = 'Seitwärts steuern kann ein Ballon nicht – nur die Höhe wählen. Der Wind macht den Rest. ' +
        'Auf der nächsten Tafel brauchst du alles zugleich.';
    }
  },
});
