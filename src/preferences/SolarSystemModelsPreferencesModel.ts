/**
 * SolarSystemModelsPreferencesModel.ts
 *
 * Model for the simulation-specific preferences shown in Preferences →
 * Simulation. Each preference Property takes its initial value from the
 * corresponding query parameter in solarSystemModelsQueryParameters.
 *
 * The sim's one preference is whether the zodiac constellation figures are
 * drawn around the orbit views. The `ptolemaicPlanet` query parameter is
 * startup-only and is read by PtolemaicScreen instead.
 */

import { BooleanProperty } from "scenerystack/axon";
import type { Tandem } from "scenerystack/tandem";
import SolarSystemModelsNamespace from "../SolarSystemModelsNamespace.js";
import solarSystemModelsQueryParameters from "./solarSystemModelsQueryParameters.js";

export class SolarSystemModelsPreferencesModel {
  /** Whether both screens draw the zodiac constellation figures. */
  public readonly showConstellationsProperty: BooleanProperty;

  public constructor(tandem?: Tandem) {
    this.showConstellationsProperty = new BooleanProperty(
      solarSystemModelsQueryParameters.showConstellations,
      tandem ? { tandem: tandem.createTandem("showConstellationsProperty") } : undefined,
    );
  }

  public reset(): void {
    this.showConstellationsProperty.reset();
  }
}

SolarSystemModelsNamespace.register("SolarSystemModelsPreferencesModel", SolarSystemModelsPreferencesModel);
