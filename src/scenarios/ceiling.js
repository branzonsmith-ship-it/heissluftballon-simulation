HB.scenarios.register({
  id: 'gipfel',
  title: '5 · Wie hoch kommst du?',
  intro: 'Sechs Personen an Bord, Zeitraffer 10×. Heize so viel du willst. Irgendwann steigt der Ballon trotzdem nicht weiter. ' +
    'Beobachte die Teilchen außen und die Luft-Lupe: Was ändert sich mit der Höhe?',
  initial: { params: { passengers: 6 }, balloon: { innerTemp: 273.15 + 95 }, controls: { timeScale: 10 } },
  update(state, events, st) {
    const b = state.balloon;
    st.message = `Höhe ${Math.round(b.altitude)} m · Rekord ${Math.round(b.maxAltitude)} m`;
    if (!st.success && b.altitude > 500 && state.derived.overheated && Math.abs(b.vy) < 0.5) {
      st.success = `Gipfelhöhe erreicht: ca. ${Math.round(b.altitude)} m. Oben ist die Luft dünner – ` +
        'auch die verdrängte Luft wiegt weniger. Die Tragkraft schrumpft, bis sie genau das Gewicht trägt.';
    }
  },
});
