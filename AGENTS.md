# AGENTS.md — Solar System Models

Sim-specific context for AI assistants. General SceneryStack guidance: [OpenLyceum/.github/AGENTS.md](https://github.com/OpenLyceum/.github/blob/main/AGENTS.md).

## Project

SceneryStack port of the NAAP **Solar System Models** lab. Two screens compare geocentric (Ptolemaic deferent + epicycle) and heliocentric (planetary configurations) explanations for retrograde motion. Architecture and formulas: [doc/model.md](doc/model.md), [doc/implementation-notes.md](doc/implementation-notes.md).

- **Ptolemaic System** (`src/ptolemaic/`) — Earth-centered deferent, epicycle, and equant; zodiac longitude trail.
- **Planetary Configurations** (`src/configurations/`) — Sun-centered circular orbits; opposition, conjunction, elongation; synodic event timeline.

Shared code uses the `SolarSystemModels` prefix; per-screen code uses `Ptolemaic` / `Configurations`. Concept-named folders, no `-screen` suffix.

## Key files

| Area | Location |
|---|---|
| Screens | `src/ptolemaic/PtolemaicScreen.ts`, `src/configurations/ConfigurationsScreen.ts` |
| Models | `ptolemaic/model/PtolemaicModel.ts`, `PtolemaicPlanet.ts`, `configurations/model/ConfigurationsModel.ts`, `ConfigurationsPlanet.ts` |
| Shared zodiac data | `src/common/ZodiacConstellationsData.ts`, `ZodiacStripBackground.ts` |
| Shared UI | `src/common/SolarSystemModelsPanel.ts`, `SolarSystemModelsButtonOptions.ts`, `SolarSystemModelsControlOptions.ts` |
| Animation | `src/common/TimeModel.ts` (play/pause only; each screen model owns its `animationRateProperty`) |
| Colors / constants | `src/SolarSystemModelsColors.ts`, `src/SolarSystemModelsConstants.ts` |
| Strings | `src/i18n/StringManager.ts` |
| Preferences | `src/preferences/` — `?ptolemaicPlanet=` (startup Ptolemaic preset, read by `PtolemaicScreen`) and `?showConstellations=` (live `showConstellationsProperty`, drives `ZodiacConstellationNode` visibility on both screens) |
| Entry | `src/main.ts` |

## Model

Two **independent** screen models — no shared root state.

| Screen | Model | Notes |
|---|---|---|
| **Ptolemaic** | `PtolemaicModel` | Deferent + epicycle + **equant** (uniform motion as seen from equant, not Earth); superior vs inferior planet drives which angle follows the Sun; ecliptic longitude trail; store/recall memory; presets for Venus, Mars, Jupiter, Saturn |
| **Configurations** | `ConfigurationsModel` | Planet 1 = observer, planet 2 = target on circular orbits (`period = a^1.5` AU/years); signed elongation; synodic period `T_syn = 1/(1/P_inner − 1/P_outer)`; imperative timeline with RUN/PAUSE/STOP at alignments |

**Shared gotchas**

- Ptolemaic **superior** planets: deferent driven by planet anomaly, epicycle locked to Sun angle; **inferior** planets swap roles.
- Sun moves at fixed rate ≈ 2π/365.25 rad/day on a circle of radius **2.25** deferent units.
- **Split animation-rate semantics**: Ptolemaic uses `animationRateProperty` in **days/sec** (1–500); Configurations uses its own `animationRateProperty` as a **0–6×** multiplier. Neither model uses `TimeModel.timeProperty` for physics.
- Flash-faithful equant math lives in `computeEpicycleCenter` — preserve unless porting fidelity changes.

## Accessibility

Follows the shared [OpenLyceum accessibility convention](https://github.com/OpenLyceum/Baton/blob/main/ACCESSIBILITY.md).
Each screen registers `*ScreenSummaryContent` and explicit `pdomOrder` on its `*ScreenView`. A11y strings live under `a11y.ptolemaic` and `a11y.configurations` in each locale JSON, via `StringManager.getPtolemaicA11yStrings()` / `getConfigurationsA11yStrings()`. Keep `currentDetailsContent` live over model state; every interactive node needs an `accessibleName`.

Keyboard drags (all single-axis `RichDragListener`s, Shift = smaller step): Ptolemaic Sun (left/right); Configurations planets (left/right, sets time), timeline background (up/down — the `bg` Rectangle is the named focus stop, since the keyboard half lives there), and zodiac band (left/right pan). Each screen's `*KeyboardHelpContent` documents them with the `leftRight`/`upDown` key strings, plus the TimeControlNode's Alt+K.

## Testing

| Path | Purpose |
|---|---|
| `vitest.config.ts` | Test environment + `setupFiles`; `execArgv: ["--expose-gc"]` with memory-leak suite |
| `tests/setup.ts` | Canvas / AudioContext mocks + `init({ name: "…" })` before SceneryStack imports |
| `tests/**/*.test.ts` | Model/physics unit tests |
| `tests/memory-leak.test.ts` | WeakRef + `forceGC` dispose regression (fleet pattern) |

| File | Covers |
|---|---|
| `PtolemaicModel.test.ts` | Geometry, retrograde, superior/inferior swap, memory, trail |
| `ConfigurationsModel.test.ts` | Kepler, elongation, synodic, event times/names, slew, timeline, axis changes with the view attached, keyboard steps |
| `views.test.ts` | Timeline direction and event buttons, zodiac trail, Key panel |
| `browser/keyboard-and-pdom.spec.ts` | Arrow keys, summaries, focus (`npx playwright test tests/browser`) |
| `TimeModel.test.ts` | Play/pause, animation rate default |
| `memory-leak.test.ts` | Dispose regression |
| `preferences.test.ts` | Query-parameter defaults, startup preset, constellation toggle |

  Duration is 30s by default; override with `npm run test:fuzz -- 90` or `FUZZ_DURATION=90`.

## Development notes

- `ConfigurationsZodiacStrip` and `PtolemaicZodiacStrip` are separate view nodes; `MotionsOfTheSun/` cherry-picks constellation data and strip mapping from here.
- **`npm run decompile`** extracts NAAP Flash ActionScript via JPEXS FFDec from `../Baseline/Astronomy/flash-animations` into gitignored `NAAP/decompiled/`.
- After `npm run build`, the sim is installable offline via Workbox (`dist/manifest.webmanifest`).

## Compliance carve-outs

None.
