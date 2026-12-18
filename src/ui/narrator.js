// Erzähler: ein Satz in Alltagssprache, der beschreibt, was gerade geschieht und warum.
// Reine Funktion von state (kein DOM) – läuft auch in Node und ist dort getestet.
(function (HB) {
  'use strict';
  HB.ui = HB.ui || {};

  const deg = (k) => Math.round(k - 273.15);
  const kg = (v) => Math.round(Math.abs(v));

  function narrate(state) {
    const b = state.balloon, d = state.derived, c = state.controls;
    const tin = deg(b.innerTemp), tout = deg(d.outsideTemp);
    const net = d.netKg; // + = Hülle leichter als verdrängte Luft
    const vy = b.vy;
    const has = (fig) => state.unlocked.figures.includes(fig);

    if (d.overheated) {
      return `Die Hülle ist ${tin}° heiß – heißer darf sie nicht werden, sonst nimmt der Stoff Schaden.`;
    }

    if (b.onGround) {
      if (net < 0) {
        if (c.burner) {
          return `Die Flamme heizt die Luft in der Hülle auf ${tin}°. Warme Luft dehnt sich aus und quillt unten hinaus – ` +
            `es bleiben weniger Luftteilchen drin. Noch ${kg(net)} kg zu schwer.`;
        }
        return `Innen ${tin}°, außen ${tout}°. Die Hülle samt Korb ist noch ${kg(net)} kg schwerer als die Luft, die sie verdrängt.`;
      }
      return `Die Hülle ist jetzt leichter als die Luft um sie herum – gleich hebt sie ab.`;
    }

    // In der Luft: Trägheit zuerst erklären, das ist das Überraschende
    if (net > 4 && vy < -0.3) return `Der Ballon fällt noch – aber er ist schon ${kg(net)} kg leichter als seine Umgebung. Gleich bremst er.`;
    if (net < -4 && vy > 0.3) return `Er steigt noch aus Schwung – ist aber schon ${kg(net)} kg zu schwer. Gleich kehrt er um.`;

    if (Math.abs(net) <= 4) {
      return `Gleichgewicht: Die Hülle samt Last wiegt so viel wie die Luft, die sie verdrängt. Der Ballon schwebt.` +
        (has('forces') ? ' Pfeil A und Pfeil B sind gleich lang.' : '');
    }
    if (net > 0) {
      const why = c.burner ? `Die Flamme hält die Luft innen bei ${tin}°.` : `Innen ${tin}°, außen ${tout}°.`;
      return `${why} Die Hülle ist ${kg(net)} kg leichter als die Luft, die sie verdrängt – darum steigt sie.`;
    }
    if (c.vent) {
      return `Durch das Ventil oben entweicht warme Luft, unten strömt kalte nach. Die Hülle wird schwerer und sinkt.`;
    }
    return `Die Luft in der Hülle kühlt ab (${tin}°). Jetzt ist die Hülle ${kg(net)} kg schwerer als ihre Umgebung – sie sinkt.`;
  }

  HB.ui.narrate = narrate;
})(globalThis.HB = globalThis.HB || {});
