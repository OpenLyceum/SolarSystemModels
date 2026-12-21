/**
 * SolarSystemModelsPreferencesNode.ts
 *
 * Custom preferences UI shown in Preferences → Simulation. Controls are bound
 * to SolarSystemModelsPreferencesModel Properties (whose initial values come
 * from solarSystemModelsQueryParameters).
 */

import { Text, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { Checkbox } from "scenerystack/sun";
import type { Tandem } from "scenerystack/tandem";
import { StringManager } from "../i18n/StringManager.js";
import SolarSystemModelsColors from "../SolarSystemModelsColors.js";
import SolarSystemModelsNamespace from "../SolarSystemModelsNamespace.js";
import type { SolarSystemModelsPreferencesModel } from "./SolarSystemModelsPreferencesModel.js";

/** Preferences dialog content sits on a light background regardless of color profile. */
const PREFERENCES_TEXT_FILL = SolarSystemModelsColors.controlSurfaceTextColorProperty;

export class SolarSystemModelsPreferencesNode extends VBox {
  public constructor(preferencesModel: SolarSystemModelsPreferencesModel, tandem?: Tandem) {
    const prefStrings = StringManager.getInstance().getPreferences();

    const header = new Text(prefStrings.titleStringProperty, {
      font: new PhetFont({ size: 18, weight: "bold" }),
      fill: PREFERENCES_TEXT_FILL,
    });

    const showConstellationsCheckbox = new Checkbox(
      preferencesModel.showConstellationsProperty,
      new Text(prefStrings.showConstellationsStringProperty, {
        font: new PhetFont(14),
        fill: PREFERENCES_TEXT_FILL,
        maxWidth: 480,
      }),
      {
        checkboxColor: PREFERENCES_TEXT_FILL,
        checkboxColorBackground: SolarSystemModelsColors.controlSurfaceColorProperty,
        spacing: 8,
        ...(tandem && { tandem: tandem.createTandem("showConstellationsCheckbox") }),
      },
    );

    super({
      align: "left",
      spacing: 12,
      children: [header, showConstellationsCheckbox],
    });
  }
}

SolarSystemModelsNamespace.register("SolarSystemModelsPreferencesNode", SolarSystemModelsPreferencesNode);
