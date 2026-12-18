HB.scenarios.register({
  id: 'landen',
  title: '3 · Sanfte Landung',
  intro: 'Du schwebst auf 400 m. Lande mit weniger als 1,5 m/s Sinkgeschwindigkeit. ' +
    'Das Ventil lässt heiße Luft oben heraus, der Brenner bremst den Fall.',
  initial: { balloon: { altitude: 400, innerTemp: 273.15 + 74 } },
  update(state, events, st) {
    const touch = events.find((e) => e.type === 'touchdown');
    if (touch) {
      if (touch.speed < 1.5) st.success = `Sanft gelandet mit ${touch.speed.toFixed(1)} m/s. Perfekt!`;
      else st.message = `Aufgesetzt mit ${touch.speed.toFixed(1)} m/s – etwas hart. Neustart mit R.`;
    }
    if (!st.success && !touch && !state.balloon.onGround) {
      st.message = `Höhe ${Math.round(state.balloon.altitude)} m · Sinkrate ${Math.max(0, -state.balloon.vy).toFixed(1)} m/s`;
    }
  },
});
