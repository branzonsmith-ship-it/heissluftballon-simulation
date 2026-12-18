// Tafel VIII: der Parcours. Alles Gelernte zugleich, die Instrumente sind das Cockpit.
HB.lessons.register({
  id: 'parcours',
  numeral: 'VIII',
  title: 'Der Parcours',
  mode: 'course',
  course: 'dorf',
  intro: 'Über Dorf, Leitung und Brücke ins Zielfeld. Steuern kannst du nur nach oben und unten – der Wind tut den Rest.',
  unlocks: { controls: ['burner', 'vent', 'time'], params: [], figures: ['cockpit'] },
  initial: { balloon: { innerTemp: 273.15 + 70 } },
  update(state, events, st) {
    const c = state.course, b = state.balloon, def = c.def;
    HB.courses.play.update(state, events);
    st.progress = Math.max(0, Math.min(1, b.x / def.goal.from));
    if (c.won && !st.done) {
      st.done = true;
      st.lesson = `Gelandet nach ${Math.round(state.time / 60)} Minuten. Wer den Ballon durch die Luftschichten führt, ` +
        'denkt in Wärme, Gewicht und Wind zugleich – so wie echte Ballonfahrer.';
    }
    if (c.crashed) { st.failed = c.crashReason; st.task = 'Noch einmal: R drücken.'; return; }
    const ahead = HB.courses.play.ahead(def, b.x, Math.sign(state.derived.wind) || 1, b.altitude);
    const toGoal = def.goal.from - b.x;
    if (toGoal < 120 && toGoal > -80) st.task = 'Das Zielfeld! Sanft aufsetzen – langsamer als 1,5 m/s.';
    else if (ahead && ahead.dist < 120) st.task = ahead.bottom > 5
      ? `Voraus: ${ahead.name} – darüber oder darunter durch? Unterkante ${Math.round(ahead.bottom)} m, Oberkante ${Math.round(ahead.top)} m.`
      : `Voraus: ${ahead.name}, ${Math.round(ahead.top)} m hoch, in ${Math.round(ahead.dist)} m.`;
    else st.task = `Noch ${Math.max(0, Math.round(toGoal))} m bis zum Zielfeld.`;
    st.warn = '';
  },
});
