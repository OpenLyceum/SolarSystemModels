/**
 * main.ts
 *
 * Entry point for the simulation. Initializes SceneryStack, creates the
 * screens, and starts the main event loop.
 *
 * !! CRITICAL IMPORT ORDER !!
 * brand.js MUST be the first import. Each module imports the next, so the import nesting is
 *
 *   main → brand → splash → assert → init
 *
 * and therefore the actual EXECUTION order (deepest import runs first) is the reverse:
 *
 *   init → assert → splash → brand → main
 *
 * SceneryStack requires this exact load order. Never reorder these imports.
 */

// brand.js MUST be first; importing it runs the whole chain (init→assert→splash→brand) before main.
import "./brand.js";

import { onReadyToLaunch, PreferencesModel, Sim } from "scenerystack/sim";
import { Tandem } from "scenerystack/tandem";
import { ConfigurationsScreen } from "./configurations/ConfigurationsScreen.js";
import { StringManager } from "./i18n/StringManager.js";
import { SolarSystemModelsPreferencesModel } from "./preferences/SolarSystemModelsPreferencesModel.js";
import { SolarSystemModelsPreferencesNode } from "./preferences/SolarSystemModelsPreferencesNode.js";
import { PtolemaicScreen } from "./ptolemaic/PtolemaicScreen.js";
import SolarSystemModelsColors from "./SolarSystemModelsColors.js";

onReadyToLaunch(() => {
  const stringManager = StringManager.getInstance();
  const screenNames = stringManager.getScreenNames();

  // Simulation-specific preferences; initial values come from solarSystemModelsQueryParameters.
  const simPreferences = new SolarSystemModelsPreferencesModel(Tandem.ROOT.createTandem("preferences"));

  const screens = [
    new PtolemaicScreen(simPreferences, {
      // The screen name Property updates automatically when the locale changes
      name: screenNames.ptolemaicStringProperty,
      tandem: Tandem.ROOT.createTandem("ptolemaicScreen"),
      backgroundColorProperty: SolarSystemModelsColors.backgroundColorProperty,
    }),
    new ConfigurationsScreen(simPreferences, {
      // The screen name Property updates automatically when the locale changes
      name: screenNames.configurationsStringProperty,
      tandem: Tandem.ROOT.createTandem("configurationsScreen"),
      backgroundColorProperty: SolarSystemModelsColors.backgroundColorProperty,
    }),
  ];

  const sim = new Sim(stringManager.getTitleStringProperty(), screens, {
    preferencesModel: new PreferencesModel({
      visualOptions: {
        // Adds a "Projector Mode" toggle in Preferences → Visual
        supportsProjectorMode: true,
        // Adds the Preferences → Visual toggle for mouse/touch hover highlights.
        // Keyboard focus highlights are always on. See Baton ACCESSIBILITY.md → Feature flags.
        supportsInteractiveHighlights: true,
      },
      simulationOptions: {
        customPreferences: [
          {
            createContent: (tandem: Tandem) => new SolarSystemModelsPreferencesNode(simPreferences, tandem),
          },
        ],
      },
      localizationOptions: {
        // Adds a language picker in Preferences → Language
        supportsDynamicLocale: true,
      },
    }),

    // Optional: fill in credits shown in Help → About
    credits: {
      leadDesign: "NAAP / OpenLyceum",
      softwareDevelopment: "OpenLyceum",
      team: "OpenLyceum",
      qualityAssurance: "OpenLyceum",
    },
  });

  sim.start();
});
