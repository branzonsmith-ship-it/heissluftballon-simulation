# Phenomena worth turning into play, ranked

Scores from 1 (low) to 5 (high). Validity means how well the effect is supported by the data and physics in this folder. Cost is computational cost at run time, where 1 is free. Rank weighs gameplay potential and perceptibility first.

| # | Phenomenon | Evidence here | Validity | Perceptible | Gameplay | Cost | State |
|---|---|---|---|---|---|---|---|
| 1 | **Same ground, different sky.** Two mornings look alike from the field, and only one lets the balloon come home. | Pair 1 in BOX.md: landings 75 m and 1.1 km from the field at best, 4 to 5 km apart with swapped inputs. Both mornings confirmed by radiosonde | 5 | 5 with a pilot balloon, 1 without | 5 | 1 | data and replay ready |
| 2 | **Opposing wind layers.** South below, north above. | Box on 25 of 80 mornings in the analysis and on 20 of 79 in the radiosonde, turning height 200 to 880 m | 4 | 5 | 5 | 1 | ready |
| 3 | **The pilot balloon bends.** A probe shows the wind above before the player commits. | Drift error falls from 9.1 km to 187 m. Best smoothing window 60 s | 4 | 5 | 5 | 1 | ready |
| 4 | **The limp ribbon.** A balloon drifting with the air feels no wind. The fabric strip moves only while the balloon crosses from one layer into another. | The flight model already computes the relative wind. The largest wind change within 200 m of height is 3.7 m/s on the median morning and reaches 9.3 m/s | 5 | 4 | 4 | 1 | needs only rendering |
| 5 | **The inversion is a shelf.** The same burn buys far less height in a strong inversion, and a balloon inside it holds its height almost by itself. | Lift lost per 100 m of climb: 0.5 kg in the game atmosphere, 12 kg on the median real morning. Same inputs peak at 611 m or 1253 m | 4 | 4 | 4 | 1 | ready through `lib/aircraft.js` |
| 6 | **Cold morning, warm morning.** One identical burn: 304 m at 268 K, 89 m at 283 K, no lift-off at 303 K. | Unmodified game model | 5 | 5 | 4 | 1 | already in the game model |
| 7 | **Thin air.** At Albuquerque the same balloon needs 14 K more heat and carries 157 kg less. On a hot afternoon it cannot climb however long the burner runs. | AUDIT.md row 1 | 5 | 4 | 4 | 1 | needs site pressure in the game |
| 8 | **The box closes after sunrise.** The ground warms by 7 K in three hours, the inversion vanishes, the layers mix. | Four days of hourly analyses | 3 | 3 | 4 | 1 | time interpolation ready, convection not modelled |
| 9 | **A reading goes stale.** Analyses one hour apart differ by 1.6 to 1.8 m/s, columns 17 km apart by 1.5 to 1.7 m/s. | `results/validation.json`, 80 mornings. Includes the error of the analysis, about 2 m/s | 3 | 3 | 3 | 1 | numbers ready |
| 10 | **Air cools as the balloon climbs.** 1.2 K per 100 m inside the envelope. | Physics, AUDIT.md row 4 | 5 | 2 | 2 | 1 | proposed, not applied |
| 11 | **Sun and cloud shadow change the fuel bill.** | Literature only. Not quantified here | 3 | 3 | 3 | 2 | open |
| 12 | **Fuel burns off, the balloon gets lighter.** 21 kg per hour or more. | AUDIT.md row 6 | 4 | 2 on short flights | 2, more on journeys | 1 | proposed |
| 13 | **Thermals and daytime gusts.** | Gust strength follows shear and stability. No thermals yet | 2 | 4 | 3 | 2 | open |
| 14 | **Humid air is lighter.** 9 kg of lift. | AUDIT.md row 7 | 5 | 1 | 1 | 1 | in the library, not worth a level |

## Notes on the top entries

- Entries 1 to 3 are one experiment: look at the ribbon, release the probe, watch where it bends, decide. The data say the ground wind alone is worthless for that decision and one probe is nearly enough.
- Entry 4 costs nothing and may be the most elegant teaching moment in the catalogue. Most people expect wind in their face on a balloon. There is none, except in shear.
- Entry 5 helps the mechanic the player already enjoys. Real morning air makes low, level flight more forgiving than the game atmosphere does.
- Molecular pictures add understanding for entries 6 and 7 (fewer molecules per volume in warm or thin air). They add nothing to the dynamics.
