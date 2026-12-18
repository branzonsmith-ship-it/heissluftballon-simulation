HB.scenarios.register({
  id: 'hoehe-halten',
  title: '2 · Höhe halten',
  intro: 'Ballonfahrer:innen können nur heizen oder Luft ablassen. Halte den Ballon 30 Sekunden ' +
    'zwischen 270 und 330 m. Tipp: Ein Ballon reagiert träge – heize kurz und früh.',
  initial: { balloon: { innerTemp: 273.15 + 72 } },
  update(state, events, st, dt) {
    const h = state.balloon.altitude;
    st.held = st.held || 0;
    const inBand = h >= 270 && h <= 330;
    if (st.success) return;
    if (inBand) st.held += dt;
    else st.held = 0;
    if (st.held >= 30) {
      st.success = 'Geschafft! Du hast die Höhe 30 s gehalten. Gemerkt? Man muss handeln, bevor der Ballon reagiert.';
      st.message = '';
      return;
    }
    st.message = inBand
      ? `Im Zielbereich: ${Math.floor(st.held)} / 30 s`
      : `Ziel: 270–330 m. Aktuell ${Math.round(h)} m.`;
  },
});
