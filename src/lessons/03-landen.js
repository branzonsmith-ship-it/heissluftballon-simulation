// Tafel III: Das Ventil wird freigeschaltet. Sanft auf dem Feld landen.
HB.lessons.register({
  id: 'landen',
  numeral: 'III',
  title: 'Das Ventil',
  intro: 'Oben in der Hülle ist ein Ventil. Ziehst du daran, entweicht warme Luft.',
  unlocks: { controls: ['burner', 'vent'], params: [], figures: ['particles', 'forces', 'scale'] },
  initial: { balloon: { altitude: 300, innerTemp: 273.15 + 73 } },
  update(state, events, st) {
    const touch = events.find((e) => e.type === 'touchdown');
    const sink = Math.max(0, -state.balloon.vy);
    st.task = 'Lande sanft – langsamer als 1,5 Meter pro Sekunde.';
    if (!state.balloon.onGround) st.progress = 1 - Math.min(1, state.balloon.altitude / 300);
    if (touch) {
      if (touch.speed < 1.5) {
        st.done = true;
        st.lesson = 'Weniger warme Luft heißt: mehr kalte Luft strömt unten nach, die Hülle wird schwerer. ' +
          'Die Flamme bremst den Fall, das Ventil beschleunigt ihn.';
      } else {
        st.task = `Aufgesetzt mit ${touch.speed.toFixed(1).replace('.', ',')} m/s – zu hart. Noch einmal (R).`;
      }
    }
    if (!touch && sink > 2.5 && state.balloon.altitude < 60) st.warn = 'Zu schnell!';
    else st.warn = '';
  },
});
