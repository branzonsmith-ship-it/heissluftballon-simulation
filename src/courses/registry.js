// Parcours-Register. Ein Parcours ist reine DATEN (siehe docs/parcours.md), damit später auch
// echte Orte (Höhenprofile, Gebäudehöhen aus OpenStreetMap o. ä.) importiert werden können.
(function (HB) {
  'use strict';
  const items = [];
  HB.courses = {
    register(def) {
      if (!def.id || !def.terrain || !def.goal) throw new Error('Parcours braucht id, terrain und goal');
      items.push(def);
    },
    get(id) { return items.find((c) => c.id === id); },
    list() { return items.slice(); },
  };
})(globalThis.HB = globalThis.HB || {});
