/**
 * PtolemaicScreenSummaryContent.ts
 *
 * The accessible screen summary read by screen readers (SceneryStack's
 * Interactive Description). It appears at the top of the parallel DOM and gives
 * a non-visual user a way to orient themselves and to re-read the simulation's
 * current state at any time.
 *
 * A summary has four regions (all optional, but provide at least the first
 * three in every sim for consistency across OpenLyceum):
 *   - playAreaContent       — what the play area contains
 *   - controlAreaContent    — what the controls do
 *   - currentDetailsContent — a LIVE paragraph describing current state
 *   - interactionHintContent — a short hint on how to get started
 *
 * currentDetailsContent gives the preset (and whether the current values still
 * match it), the parameters, the planet's zodiac sign and direction of apparent
 * motion, and the animation state, so the paragraph updates as the sim runs.
 */
import { DerivedProperty } from "scenerystack/axon";
import { toFixed } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { StringManager } from "../../i18n/StringManager.js";
import type { PtolemaicModel } from "../model/PtolemaicModel.js";
import { PlanetType } from "../model/PtolemaicPlanet.js";

export class PtolemaicScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: PtolemaicModel) {
    const a11y = StringManager.getInstance().getPtolemaicA11yStrings();
    const strings = StringManager.getInstance().getPtolemaicStrings();

    // Ordered to match PRESET_KEYS: venus, mars, jupiter, saturn.
    const presetLabelProperties = [
      strings.venusStringProperty,
      strings.marsStringProperty,
      strings.jupiterStringProperty,
      strings.saturnStringProperty,
    ] as const;

    // Signs in order of increasing ecliptic longitude, 30° each from 0°.
    const z = StringManager.getInstance().getZodiacStrings();
    const signLabelProperties = [
      z.ariesStringProperty,
      z.taurusStringProperty,
      z.geminiStringProperty,
      z.cancerStringProperty,
      z.leoStringProperty,
      z.virgoStringProperty,
      z.libraStringProperty,
      z.scorpiusStringProperty,
      z.sagittariusStringProperty,
      z.capricornStringProperty,
      z.aquariusStringProperty,
      z.piscesStringProperty,
    ] as const;
    const signIndexProperty = new DerivedProperty([model.eclipticLongitudeProperty], (longitude) => {
      const index = Math.floor((longitude * signLabelProperties.length) / (2 * Math.PI));
      return (index + signLabelProperties.length) % signLabelProperties.length;
    });

    // Use Ptolemaic's days/sec rate (not TimeModel's unused multiplier).
    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        model.presetKeyProperty,
        model.matchesPresetProperty,
        model.epicycleSizeProperty,
        model.eccentricityProperty,
        model.motionRateProperty,
        model.apogeeAngleProperty,
        model.planetTypeProperty,
        signIndexProperty,
        model.isRetrogradeProperty,
        model.timer.isPlayingProperty,
        model.animationRateProperty,
        a11y.currentDetailsTemplateStringProperty,
        a11y.presetMatchesPatternStringProperty,
        a11y.presetDiffersPatternStringProperty,
        a11y.superiorPlanetStringProperty,
        a11y.inferiorPlanetStringProperty,
        a11y.movingForwardStringProperty,
        a11y.movingBackwardStringProperty,
        a11y.playingStringProperty,
        a11y.pausedStringProperty,
        ...presetLabelProperties,
        ...signLabelProperties,
      ],
      () => {
        const presetPatternProperty = model.matchesPresetProperty.value
          ? a11y.presetMatchesPatternStringProperty
          : a11y.presetDiffersPatternStringProperty;
        const planetTypeProperty =
          model.planetTypeProperty.value === PlanetType.SUPERIOR
            ? a11y.superiorPlanetStringProperty
            : a11y.inferiorPlanetStringProperty;
        const directionProperty = model.isRetrogradeProperty.value
          ? a11y.movingBackwardStringProperty
          : a11y.movingForwardStringProperty;
        const playStateProperty = model.timer.isPlayingProperty.value
          ? a11y.playingStringProperty
          : a11y.pausedStringProperty;

        return StringUtils.fillIn(a11y.currentDetailsTemplateStringProperty.value, {
          presetStatus: StringUtils.fillIn(presetPatternProperty.value, {
            preset: presetLabelProperties[model.presetKeyProperty.value]?.value ?? "",
          }),
          planetType: planetTypeProperty.value,
          epicycleSize: toFixed(model.epicycleSizeProperty.value, 3),
          eccentricity: toFixed(model.eccentricityProperty.value, 3),
          motionRate: toFixed(model.motionRateProperty.value, 3),
          apogeeAngle: toFixed(model.apogeeAngleProperty.value, 1),
          sign: signLabelProperties[signIndexProperty.value]?.value ?? "",
          direction: directionProperty.value,
          playState: playStateProperty.value,
          rate: toFixed(model.animationRateProperty.value, 0),
        });
      },
    );

    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });
  }
}
