// Tafel I: Nur die Flamme. Man sieht die Teilchen auseinanderrücken und die Luft-Waage kippen.
HB.lessons.register({
  id: 'warme-luft',
  numeral: 'I',
  title: 'Warme Luft',
  intro: 'Halte die Flamme. Sieh dir an, was mit der Luft in der Hülle geschieht.',
  unlocks: { controls: ['burner'], params: [], figures: ['particles', 'lens'] },
  initial: { balloon: { innerTemp: 273.15 + 50 }, controls: { timeScale: 2 } },
  update(state, events, st) {
    const b = state.balloon;
    st.task = 'Bring den Ballon zum Abheben.';
    st.progress = Math.min(1, Math.max(0, (b.innerTemp - state.derived.outsideTemp) / (state.derived.equilibriumTemp - state.derived.outsideTemp)));
    if (b.altitude > 15) {
      st.done = true;
      st.lesson = 'Warme Luft ist dünner: Weniger Teilchen im selben Raum wiegen weniger. ' +
        'Die Hülle voll warmer Luft ist leichter als die kalte Luft, die sie verdrängt.';
    }
  },
});
