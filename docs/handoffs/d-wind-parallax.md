# Handoff D – Wind-Modul und Parallaxe-Modul

Master-Prompt für eine eigene KI-Sitzung (vom Team freigegeben am 18.12.2026). Der Albuquerque-Prototyp
(`prototypes/d-albuquerque/`, Branch `claude/project-thread-vxhdzl`) nutzt dieselben Schnittstellen mit
einfachen Platzhaltern, damit die fertigen Module später direkt eingesetzt werden können.

```
You're building two standalone, reusable modules for a science-communication game about hot-air balloons (repo: github.com/branzonsmith-ship-it/heissluftballon-simulation – read CLAUDE.md first). Static HTML/JS, ES modules, no build step, no dependencies unless essential. Work on your own branch, commit and push after every meaningful step. Don't touch files outside your folders.

GAME CONTEXT (so the modules fit): side-view 2.5D game. Player scouts the winds (~30 s), commits to a plan, then flies with limited forward view, steering only by height: wind direction changes with altitude. First location: Albuquerque "box" (low wind one way, higher wind the other). Later: California coast (sea breeze + fog layer), Cappadocia (cold air draining down valleys).

MODULE 1 – wind/  
- API: createWindField(profile) → { wind(x, h, t) → {u, w}, layers() }. u = horizontal m/s, w = vertical (thermals, downdrafts).  
- Hand-authored profiles for the 3 locations as JSON (layers with height bands, speed, direction, gustiness, diurnal change over t).  
- Importer: fetch real hourly wind-by-pressure-level data from Open-Meteo for any lat/lon + date and convert it into the same profile format. Must work offline with the JSON fallback.  
- Pure functions, deterministic given a seed, unit-tested with node --test.

MODULE 2 – parallax/  
- API: createScene(canvas, sceneJSON) → { setCamera(x, h, zoom), update(dt), draw() }. Scene = list of layers {image|shape, depth 0..1, x, y, scale, sway}.  
- Camera follows a target; depth drives parallax speed, scale, and atmospheric tint (far = lighter, bluer, lower contrast). Support a fog band at a given height that hides what's inside/behind it.  
- Knows nothing about balloons or physics.

FAST ITERATION – build this first:  
- sandbox.html with a control panel (lil-gui from a CDN is fine): pick location, scrub time of day, drag a test balloon, toggle wind visualisation (streak particles, pibal balloon release), tweak every visual parameter live, "copy settings as JSON" button.  
- Screenshot script (Playwright) that renders each location at 3 times of day into docs/shots/, so changes can be reviewed without playing.

VISUAL SENSIBILITIES:  
- Photo-collage / paper cut-outs: every element reads as a flat cut-out with a slightly rough white or torn edge and a soft drop shadow onto the layer behind. Mix photographic textures with flat colour shapes.  
- Restrained palette per location (5–6 colours): Albuquerque = desert ochre, Sangre de Cristo purple at dusk, sky cyan; coast = fog grey, Pacific teal, coral; Cappadocia = pale tuff pink, sunrise orange.  
- Depth by atmospheric perspective, not detail: far layers lighter and bluer, near layers saturated and darker.  
- Subtle analogue life: paper grain, slight halftone or print misregistration on far layers, cut-outs swaying 1–2 px, optional stop-motion stepping (12 fps) for set pieces.  
- Readability beats beauty: height must always be readable at a glance; wind must be visible (streaks, smoke, flags, drifting pibal), never only as numbers. No UI numbers in the world.  
- Cartoony set pieces welcome (bird flocks, a small plane, other balloons drifting in the wind field), but they obey the wind field.

DONE WHEN: sandbox shows all 3 locations with visible, distinct wind behaviour; tests pass; screenshots committed; README in each folder documents the API with a 10-line usage example.
```
