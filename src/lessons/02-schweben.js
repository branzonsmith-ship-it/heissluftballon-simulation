// Tafel II: Kraftpfeile kommen dazu. Aufgabe: in einem Höhenband schweben – man lernt die Trägheit.
HB.lessons.register({
  id: 'schweben',
  numeral: 'II',
  title: 'Das Gleichgewicht',
  intro: 'Ein Ballon reagiert langsam. Wer schweben will, muss früh heizen – und früh aufhören.',
  unlocks: { controls: ['burner'], params: [], figures: ['particles', 'forces', 'band'] },
  initial: { balloon: { innerTemp: 273.15 + 72 } },
  band: [150, 250],
  update(state, events, st, dt) {
    const h = state.balloon.altitude;
    const [lo, hi] = this.band;
    st.held = st.held || 0;
    st.held = h >= lo && h <= hi ? st.held + dt : 0;
    st.progress = Math.min(1, st.held / 20);
    st.task = st.held > 0 ? `Halte die Höhe … ${Math.floor(st.held)} von 20 Sekunden.` : `Schwebe zwischen ${lo} und ${hi} Metern.`;
    if (st.held >= 20) {
      st.done = true;
      st.lesson = 'Steigen oder Sinken hängt am Unterschied zweier Kräfte: A hebt, B zieht. ' +
        'Sind beide gleich groß, schwebt der Ballon.';
    }
  },
});
