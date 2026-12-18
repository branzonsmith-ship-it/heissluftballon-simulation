HB.scenarios.register({
  id: 'morgens',
  title: '4 · Warum fahren Ballone morgens?',
  intro: 'Sommernachmittag, 34 °C, vier Personen an Bord. Versuch abzuheben. ' +
    'Dann stell die Außentemperatur auf einen kühlen Morgen (12 °C) und vergleiche.',
  initial: { params: { groundTemp: 273.15 + 34, passengers: 4 }, balloon: { innerTemp: 273.15 + 80 } },
  update(state, events, st) {
    const d = state.derived;
    const needC = d.equilibriumTemp - 273.15;
    const outC = state.params.groundTemp - 273.15;
    const limit = HB.physics.constants.MAX_INNER_TEMP - 273.15;
    if (events.some((e) => e.type === 'liftoff') && outC <= 20 && !st.success) {
      st.success = 'Am kühlen Morgen reicht viel weniger Hitze. Je kälter die Außenluft, desto größer ' +
        'der Unterschied zur Innenluft – und desto mehr trägt die Hülle. Dazu kommt: morgens ist es windstill.';
    }
    st.message = needC > limit
      ? `Bei ${Math.round(outC)} °C draußen bräuchtest du ${Math.round(needC)} °C innen. Die Hülle hält nur ${limit} °C aus.`
      : `Bei ${Math.round(outC)} °C draußen reichen ${Math.round(needC)} °C innen zum Schweben.`;
  },
});
