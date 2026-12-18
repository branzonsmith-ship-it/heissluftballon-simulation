// Szenario-Register. Jede Szenario-Datei ruft HB.scenarios.register({...}) auf.
// Aufbau eines Szenarios: siehe CLAUDE.md → "Szenario hinzufügen".
(function (HB) {
  'use strict';
  const items = [];
  HB.scenarios = {
    register(s) {
      if (!s.id || !s.title) throw new Error('Szenario braucht id und title');
      items.push(s);
    },
    list() { return items.slice(); },
    get(id) { return items.find((s) => s.id === id) || items[0]; },
  };
})(globalThis.HB = globalThis.HB || {});
