HB.scenarios.register({
  id: 'freiflug',
  title: 'Freier Flug',
  intro: 'Der Ballon ist aufgerüstet und schon vorgeheizt. Halte den Brenner, öffne das Ventil, ' +
    'spiel mit den Reglern. Rechts siehst du, warum er steigt oder sinkt.',
  initial: { balloon: { innerTemp: 273.15 + 65 } },
  update(state, events, st) {
    const b = state.balloon;
    if (b.onGround) st.message = 'Heize, bis die Tragkraft größer ist als das Gewicht.';
    else st.message = `Höchster Punkt bisher: ${Math.round(b.maxAltitude)} m.`;
  },
});
