# Physikalisches Modell

Ziel: qualitativ richtig, quantitativ plausibel, in Echtzeit. Alle Werte in `src/physics/constants.js`.

## Atmosphäre
- Temperatur nimmt linear ab: `T(h) = T_Boden − 0,0065 K/m · h` (Standardatmosphäre).
- Druck: barometrische Höhenformel `p = p0 · (1 − L·h/T0)^(g/(R·L))`.
- Dichte: ideales Gas `ρ = p / (R·T)`, R = 287,05 J/(kg·K).

## Kräfte (vertikal)
- **Auftrieb** = Gewicht der verdrängten Außenluft: `ρ_außen · V · g`.
- **Gewicht der Innenluft**: `ρ_innen · V · g`. Die Hülle ist unten offen, innen herrscht Außendruck,
  also gilt dieselbe Formel mit der Innentemperatur.
- **Gewicht** von Hülle, Korb, Brenner (350 kg) und Personen (je 80 kg).
- **Luftwiderstand**: `½ ρ c_w A v²`, c_w = 0,5, A = Querschnitt einer Kugel gleichen Volumens.
- Trägheit: Ballon + Innenluft + ½ verdrängte Luft (mitbewegte Luftmasse). Dadurch reagiert der
  Ballon so träge wie ein echter.

**Schwebetemperatur**: Temperatur, bei der Auftrieb = Gewicht, `T = p / (R · (ρ_außen − m/V))`.
Mit Standardwerten (2800 m³, 590 kg, 15 °C) ≈ 75 °C – realistisch.

## Wärmehaushalt
- Brenner: 3 MW, wirkt auf die Innenluftmasse: `dT/dt = P / (m_innen · c_p)` ≈ 1 K/s.
- Verlust durch die Hülle: Newton'sche Abkühlung, `k = 0,0016 /s` (≈ 10–20 % Brennerzeit zum Schweben).
- Ventil: zusätzlich `0,035 /s`.
- Obergrenze 120 °C (Hüllenstoff).

## Wind (vorbereitet)
- Windprofil nach Potenzgesetz `u(h) = u10 · (h/10 m)^0,14`.
- Horizontaler Luftwiderstand zieht den Ballon auf Windgeschwindigkeit; am Boden haftet er.

## Bewusste Vereinfachungen
Konstantes Hüllenvolumen, keine Sonneneinstrahlung, keine Feuchte, kein Gasverbrauch, Ventil wirkt nur
als zusätzliche Kühlung.
