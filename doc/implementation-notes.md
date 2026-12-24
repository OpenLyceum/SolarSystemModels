# Solar System Models — Implementation Notes

See the [model](model.md) for the equant construction and event order.

## Architecture

`PtolemaicModel` and `ConfigurationsModel` own independent clocks. Each uses
`TimeModel` for play state. Ptolemaic updates its own elapsed days and two
wrapped angles. Configurations derives positions from elapsed years, periods
and epoch angles. Their zodiac strips share artwork but have separate input
and trail behavior.

## Key design decisions

- Preserve the equant correction in `computeEpicycleCenter`. Uniform motion
  about the deferent center would erase the eccentricity-dependent angle correction.
  `samplePlanetPosition` lets `PtolemaicPathTrail` reconstruct the selected
  duration at 1.5-day intervals and join the last sample to the live point.
  The same longitudes feed the zodiac ghosts. A trail invalidation prompts
  reconstruction even after a Sun drag.
- `storeMemory` records orbital parameters, type and both angles. Recall pauses
  and restores them without rewinding elapsed days. `resetTime` zeroes the
  angles and clock while retaining parameters.
- Keep `PtolemaicKeyPanel` tabs nonempty: the description falls back to the first
  entry. To review the fixed presets or constellation snapshot against Flash,
  use `npm run decompile` and compare `PtolemaicPlanet.ts` and
  `ZodiacConstellationsData.ts` with the extracted tables.

## Changing a configuration

`setSemimajorAxis` updates a mutable period and normally adjusts the epoch
to preserve the current angle. `keepEpochFixed` retains the starting angle
instead. Sliders write the axis Property directly, and the model's own listener
(`onAxisWritten`) then updates the rest. The `writingAxes` flag keeps that listener
quiet while the model writes an axis itself, so an angle is corrected only once.
A collision adjustment is deferred to a microtask because the slider already wrote
the axis. It rechecks that the orbits still coincide before the 0.01 AU nudge, so
it cannot undo Reset All or a later edit.

`calculateSystemProperties` recomputes the synodic period, offset and four
event times together. The arrays in `EventNameKey.ts` have misleading names.
`OUTER_OBSERVER_EVENT_KEYS` applies when planet 1 is **inside** planet 2
(opposition first). `INNER_OBSERVER_EVENT_KEYS` applies when planet 1 is
**outside** (inferior conjunction first).

A slew takes precedence over the countdown and normal play. It uses cubic
ease-out over 0.65 seconds of model steps and locks to the requested cycle
and event. Keep the inclusive comparison against `nextEventTime` so landing
exactly on an event also stops. `ConfigurationsTimeline` recycles 28 hotspots
(seven cycles of four events). The slot follows from the cycle and event, so a
focused button keeps its event while time moves. Starting a drag cancels a slew
or countdown, and Play during a countdown continues at once.

## Accessibility

Left/right moves the Ptolemaic Sun, Configurations planets and zodiac band.
Up/down scrubs the timeline. Shift reduces the movement. Keep the accessible
name and focus on the timeline background rectangle that owns its keyboard
drag. The zodiac band has its own focus stop. Planet arrow keys use
`stepTimeByPlanetAngle`, which stops on an event only when a step reaches or
crosses it, because the pointer's snap zone is wider than a key step.

## Query parameters and preferences

Declared in `src/preferences/solarSystemModelsQueryParameters.ts`:

| Parameter | Type | Default | Effect |
|---|---|---|---|
| `ptolemaicPlanet` | string (`venus`, `mars`, `jupiter`, `saturn`) | `mars` | Startup preset on the Ptolemaic screen; `PtolemaicScreen` passes it to `PtolemaicModel`, so Reset All returns to it. Startup-only: the preset combo box already changes it live. The valid-value list mirrors `PRESET_KEYS` because preferences code may not import screen code. |
| `showConstellations` | boolean | `true` | Seeds `SolarSystemModelsPreferencesModel.showConstellationsProperty` (Preferences → Simulation). Both screen views link it to their `ZodiacConstellationNode` visibility. Live. |

## Testing

`tests/PtolemaicModel.test.ts` covers Mars retrograde motion, swapped drives,
memory, Sun drag invalidation and single-step frame timing across model and view.
`tests/ConfigurationsModel.test.ts` covers epoch preservation, equal-axis
rejection, elongation signs, both event orders, slew locking, timeline snapping,
a stop exactly on a frame boundary and single-step frame timing across model and view.
It also covers presets, sliders and Reset All with the view attached, and keyboard steps.
`tests/views.test.ts` covers timeline direction and event buttons, the zodiac trail and the Key panel.
`tests/browser/` drives the keyboard and parallel DOM (`npx playwright test tests/browser`).
`tests/preferences.test.ts` covers query-parameter defaults, the startup Ptolemaic
preset surviving Reset All and the constellation figures following the preference.
