/**
 * solarSystemModelsQueryParameters.ts
 *
 * Sim-specific startup query parameters. This is the single place where every
 * sim-specific query parameter is declared and documented. Public-facing
 * parameters (intended for end users / sharing links) must set `public: true`.
 *
 * ── How to add a query parameter ──────────────────────────────────────────────
 * 1. Add an entry below with a `type`, `defaultValue`, and (if user-facing)
 *    `public: true`. Add `isValidValue` to bound numeric ranges.
 * 2. If it should also be user-editable at runtime, surface it as a preference
 *    in SolarSystemModelsPreferencesModel (initialize that Property from this query parameter).
 *
 * Usage: append e.g. `?ptolemaicPlanet=venus&showConstellations=false` to the sim URL.
 */

import { logGlobal } from "scenerystack/phet-core";
import { QueryStringMachine } from "scenerystack/query-string-machine";
import SolarSystemModelsNamespace from "../SolarSystemModelsNamespace.js";

// Must match PRESET_KEYS in ptolemaic/model/PtolemaicPlanet.ts (preferences may not import screen code).
const PTOLEMAIC_PLANETS = ["venus", "mars", "jupiter", "saturn"];

const solarSystemModelsQueryParameters = QueryStringMachine.getAll({
  /**
   * The planet preset the Ptolemaic System screen opens on (and returns to on
   * Reset All): venus, mars, jupiter or saturn. Mars, the classic retrograde
   * example, is the default. Pick venus to open on an inferior planet, whose
   * epicycle is locked to the Sun, so a class can compare the two cases from a
   * shared link. Startup-only: the preset combo box still changes it live.
   */
  ptolemaicPlanet: {
    type: "string",
    defaultValue: "mars",
    validValues: PTOLEMAIC_PLANETS,
    public: true,
  },

  /**
   * Whether the zodiac constellation figures (stick-figure stars around the
   * orbit view) are drawn on both screens. On by default: they anchor ecliptic
   * longitude to the sky a student would actually see. Turn them off for a
   * cleaner geometric diagram, e.g. on a projector.
   */
  showConstellations: {
    type: "boolean",
    defaultValue: true,
    public: true,
  },
});

SolarSystemModelsNamespace.register("solarSystemModelsQueryParameters", solarSystemModelsQueryParameters);

// Log query parameters (for the console / PhET-iO).
logGlobal("phet.chipper.queryParameters");

export default solarSystemModelsQueryParameters;
