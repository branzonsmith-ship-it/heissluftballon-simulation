// Tafel VI: Höhenskala und Gipfelhöhe. Zeitraffer, weil der Aufstieg lange dauert.
HB.lessons.register({
  id: 'hoehe',
  numeral: 'VI',
  title: 'Die Höhe',
  intro: 'Sechs Menschen an Bord, die Zeit läuft zehnmal schneller. Heize, so viel du willst.',
  unlocks: { controls: ['burner', 'vent'], params: [], figures: ['particles', 'lens', 'scale'] },
  initial: { params: { passengers: 6 }, balloon: { innerTemp: 273.15 + 100 }, controls: { timeScale: 10 } },
  update(state, events, st) {
    const b = state.balloon;
    st.task = `Wie hoch kommst du? Rekord: ${Math.round(b.maxAltitude)} m.`;
    st.progress = Math.min(0.95, b.maxAltitude / 2500);
    if (b.altitude > 500 && state.derived.overheated && Math.abs(b.vy) < 0.5) {
      st.done = true; st.progress = 1;
      st.lesson = `Gipfel bei etwa ${Math.round(b.altitude)} m. Oben ist die Luft dünner – auch außen sind weniger Teilchen. ` +
        'Die verdrängte Luft wiegt weniger, und irgendwann reicht selbst die heißeste Hülle nicht mehr.';
    }
  },
});
