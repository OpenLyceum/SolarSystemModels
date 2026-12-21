/**
 * preferences.test.ts
 *
 * Query-parameter defaults, the preferences model, the startup Ptolemaic preset,
 * and the constellation figures following the preference live on both screens.
 */

import type { Node } from "scenerystack/scenery";
import { Tandem } from "scenerystack/tandem";
import { describe, expect, it } from "vitest";
import { ZodiacConstellationNode } from "../src/common/ZodiacConstellationNode.js";
import { ConfigurationsModel } from "../src/configurations/model/ConfigurationsModel.js";
import { ConfigurationsScreenView } from "../src/configurations/view/ConfigurationsScreenView.js";
import { SolarSystemModelsPreferencesModel } from "../src/preferences/SolarSystemModelsPreferencesModel.js";
import solarSystemModelsQueryParameters from "../src/preferences/solarSystemModelsQueryParameters.js";
import { PtolemaicModel } from "../src/ptolemaic/model/PtolemaicModel.js";
import { PLANET_PRESETS, PlanetType, PRESET_KEYS } from "../src/ptolemaic/model/PtolemaicPlanet.js";
import { PtolemaicScreenView } from "../src/ptolemaic/view/PtolemaicScreenView.js";

function constellationNodes(root: Node): Node[] {
  const found: Node[] = [];
  const visit = (node: Node) => {
    if (node instanceof ZodiacConstellationNode) {
      found.push(node);
    }
    node.children.forEach(visit);
  };
  visit(root);
  return found;
}

describe("solarSystemModelsQueryParameters", () => {
  it("defaults to Mars and to drawing the constellations", () => {
    expect(solarSystemModelsQueryParameters.ptolemaicPlanet).toBe("mars");
    expect(solarSystemModelsQueryParameters.showConstellations).toBe(true);
  });
});

describe("SolarSystemModelsPreferencesModel", () => {
  it("initializes showConstellations from the query parameter and restores it on reset", () => {
    const preferences = new SolarSystemModelsPreferencesModel();
    expect(preferences.showConstellationsProperty.value).toBe(true);
    preferences.showConstellationsProperty.value = false;
    preferences.reset();
    expect(preferences.showConstellationsProperty.value).toBe(true);
  });
});

describe("PtolemaicModel initial preset", () => {
  it("opens on the requested preset and Reset All returns to it", () => {
    const model = new PtolemaicModel("venus");
    expect(model.presetKeyProperty.value).toBe(PRESET_KEYS.indexOf("venus"));
    expect(model.planetTypeProperty.value).toBe(PlanetType.INFERIOR);
    expect(model.epicycleSizeProperty.value).toBe(PLANET_PRESETS.venus.epicycleSize);

    model.applyPreset("saturn");
    model.reset();
    expect(model.presetKeyProperty.value).toBe(PRESET_KEYS.indexOf("venus"));
    expect(model.epicycleSizeProperty.value).toBe(PLANET_PRESETS.venus.epicycleSize);
    expect(model.presetIsDirtyProperty.value).toBe(false);
  });
});

describe("showConstellations preference", () => {
  it("hides and shows the constellation figures live on both screens", () => {
    const preferences = new SolarSystemModelsPreferencesModel();
    const views = [
      new PtolemaicScreenView(new PtolemaicModel(), preferences, { tandem: Tandem.OPT_OUT }),
      new ConfigurationsScreenView(new ConfigurationsModel(), preferences, { tandem: Tandem.OPT_OUT }),
    ];
    for (const view of views) {
      const nodes = constellationNodes(view);
      expect(nodes.length).toBe(1);
      expect(nodes.every((node) => node.visible)).toBe(true);
    }
    preferences.showConstellationsProperty.value = false;
    for (const view of views) {
      expect(constellationNodes(view).every((node) => !node.visible)).toBe(true);
    }
  });
});
