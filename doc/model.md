# Solar System Models — Model

Two geometric constructions explain reversals against a fixed zodiac.
See [implementation notes](implementation-notes.md) for the clocks and timeline.

## Overview

In this port of the NAAP lab, students track the same observable, a planet's
apparent longitude, in two different frames.

- **Ptolemaic System** reconstructs the Earth-centered (geocentric) explanation: each planet rides a
  small circle (the *epicycle*) whose center travels around a larger circle (the *deferent*) centered
  near, but not exactly on, the Earth. Presets cover Venus, Mars, Jupiter, and Saturn (Mercury has no
  preset). Students can store/recall parameter sets and watch a zodiac longitude trail.
- **Planetary Configurations** shows the Sun-centered (heliocentric) explanation: **planet 1 is always
  the observer** and **planet 2 is always the target**, both on circular orbits. Retrograde motion is
  the geometric effect of one body periodically overtaking the other. A timeline schedules synodic
  events with RUN, PAUSE, or STOP actions at each alignment.

## Quantities and units

| Quantity | Symbol | Units | Range |
|---|---|---|---|
| Epicycle size (Ptolemaic) | R_e | deferent radii | 0 – **0.75** |
| Eccentricity (Ptolemaic) | ecc | deferent radii | 0 – **0.2** |
| Motion rate (Ptolemaic) | — | °/day | **0.01 – 4.5** |
| Apogee angle (Ptolemaic) | — | degrees | 0 – 360 |
| Elapsed time (Ptolemaic) | t | days | 0 – ∞ |
| Path trail duration | — | years | 0.3 – 10 (default 2.5) |
| Animation rate (Ptolemaic) | — | days per second | 1 – 500 (default 100) |
| Semimajor axis (Configurations) | a₁, a₂ | AU | **0.25 – 10** |
| Orbital period (Configurations) | P | years | derived: *a*^1.5 |
| Elongation | — | degrees, signed (− = East, + = West) | up to 180° in magnitude |
| Elapsed time (Configurations) | t | years | signed, initially 0 |
| Animation rate (Configurations) | — | inner angular speed, rad/s | 0 – 6 (default 1) |

## Governing equations

### Ptolemaic System — deferent, epicycle, and equant

The deferent has a fixed radius (normalized to 1) but is offset from Earth by the eccentricity, along
the apogee direction. The *equant* sits twice as far from Earth as the deferent's center, on the same
line. Motion around the deferent is uniform **as seen from the equant**, not from Earth.

Which angle drives the deferent depends on whether the planet is **superior** (Mars, Jupiter, Saturn) or
**inferior** (Mercury, Venus):

- **Superior planets**: deferent driven by the planet's orbital angle (`anomaly`); epicycle locked to the
  Sun's angle.
- **Inferior planets**: deferent follows the Sun's angle; epicycle follows the planet's orbital angle.

The diagram Sun follows a radius of 2.25 deferent units at 0.0172025806756283
rad/day. The trail and elapsed-year conversion use 365.24667 days per year.
The initial Mars preset uses an epicycle radius of 0.658333, eccentricity 0.1,
apogee 106.667° and motion 0.52406°/day. The Sun and planet drive angles
start at zero. The zodiac longitude is atan2(y, x) of the planet relative to
Earth. Retrograde segments run toward decreasing longitude across the wrap.

### Planetary### Planetary Configurations — Kepler orbits and synodic events

For circular orbits about the Sun, the period in years follows Kepler’s third law.

```
period = semimajorAxis^1.5    (AU and years)
```

**Elongation** measures the target's apparent position relative to the Sun from the observer's viewpoint.

The synodic period measures the interval between repeats of one configuration.

```
T_syn = 1 / (1/P_inner − 1/P_outer)
```

Event names depend on which orbit lies closer to the Sun.

| Inner observer (*a*₁ &lt; *a*₂) | Outer observer (*a*₁ &gt; *a*₂) |
|---|---|
| 1. Opposition | 1. Inferior conjunction |
| 2. Eastern quadrature | 2. Greatest elongation (W) |
| 3. Conjunction | 3. Superior conjunction |
| 4. Western quadrature | 4. Greatest elongation (E) |

Within each synodic cycle, event times are `[0, t_Q, T_syn/2, T_syn − t_Q]` where
`t_Q = acos(a_inner/a_outer) / ω_syn`. The schedule also depends on starting epoch angles via a
cycle offset. With ω_syn = 2π/T_syn, add the initial longitude of the outer
planet minus that of the inner planet, wrapped to one turn and divided by ω_syn.
Both angles start at zero. The initial radii are 1 and 2.4 AU, so the first
alignment is opposition. The Configurations time display uses 365.24 days per year.

RUN passes events by default. PAUSE counts down (setting 1–15 seconds,
initially 5). STOP waits for manual restart. A rate of *r* advances the
model by *r* × P_inner / (2π) years per second of model stepping.

## Simplifications and assumptions

The heliocentric model omits inclination, eccentricity and mutual perturbations.
Equal radii would have no finite synodic cycle and are excluded. Presets
change radius without supplying a dated ephemeris. Ptolemaic distances are
diagram units. Its trail reconstructs the past using the current parameters,
so changing the model can change the entire trace.

## References

- [NAAP Solar System Models student guide](https://astro.unl.edu/naap/ssm/naap_ssm_sg.pdf).
- [Pinned UNL Flash sources](https://github.com/astroUNL/flash-animations/tree/79f31b77d222bd08a3b99ef57fb1f6f5da7b31c1).
  The decompilation targets are ptolemaic023-C and configurationsSimulator044-C.
  The fixed Ptolemaic presets transcribe the Flash planet table. The zodiac
  background uses its constellation coordinates and line segments.
