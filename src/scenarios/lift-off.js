HB.scenarios.register({
  id: 'abheben',
  title: '1 · Warum steigt warme Luft?',
  intro: 'Ein Ballon hat keinen Motor, der nach oben drückt. Er wiegt nur weniger als die Luft, ' +
    'die er verdrängt. Beobachte die Luft-Lupe, während du heizt.',
  initial: { balloon: { innerTemp: 273.15 + 45 } },
  update(state, events, st) {
    const d = state.derived, b = state.balloon;
    const lift = events.find((e) => e.type === 'liftoff');
    if (lift && !st.success) {
      st.success = `Abgehoben bei ${Math.round(lift.innerTemp - 273.15)} °C! Die Luft in der Hülle wiegt jetzt ` +
        `${Math.round(d.displacedAirMass - d.innerAirMass)} kg weniger als die Außenluft, die sie verdrängt – ` +
        `genug für ${Math.round(d.mass)} kg Ballon und Personen.`;
    }
    if (!st.success) {
      st.message = `Heize auf. Es fehlen noch ${Math.max(0, Math.round(-d.netKg))} kg Tragkraft ` +
        `(Ziel: ca. ${Math.round(d.equilibriumTemp - 273.15)} °C innen).`;
    } else {
      st.message = b.onGround ? 'Noch einmal? Neustart mit R.' : 'Jetzt: Was passiert, wenn du den Brenner loslässt?';
    }
  },
});
