// Tafel V: Außentemperatur einstellbar. Warum Ballone morgens fahren.
HB.lessons.register({
  id: 'wetter',
  numeral: 'V',
  title: 'Das Wetter',
  intro: 'Ein heißer Sommernachmittag. Fünf Menschen wollen mitfahren.',
  unlocks: { controls: ['burner', 'vent'], params: ['groundTemp'], figures: ['particles', 'thermometer'] },
  initial: { params: { groundTemp: 273.15 + 34, passengers: 5 }, balloon: { innerTemp: 273.15 + 90 } },
  update(state, events, st) {
    const need = state.derived.equilibriumTemp - 273.15;
    const max = HB.physics.constants.MAX_INNER_TEMP - 273.15;
    st.task = need > max - 2
      ? `Bei ${Math.round(state.params.groundTemp - 273.15)}° draußen müsste die Hülle ${Math.round(need)}° heiß werden – sie hält nur ${max}°. Ändere das Wetter.`
      : `Jetzt reichen ${Math.round(need)}° in der Hülle. Heb ab!`;
    st.progress = state.balloon.onGround ? Math.max(0, Math.min(0.9, (max - need) / 20)) : 1;
    if (state.balloon.altitude > 15) {
      st.done = true;
      st.lesson = 'Es zählt der Unterschied zwischen innen und außen. In kalter Morgenluft reicht weniger Hitze – ' +
        'darum starten Ballone früh am Tag.';
    }
  },
});
