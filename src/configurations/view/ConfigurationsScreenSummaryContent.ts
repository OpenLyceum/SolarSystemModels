/**
 * ConfigurationsScreenSummaryContent.ts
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
 * currentDetailsContent names each planet (or gives its orbit radius when no
 * preset matches), the target's elongation, the current time, and (if locked)
 * the current configuration, so the paragraph updates as the sim runs.
 */
import { DerivedProperty } from "scenerystack/axon";
import { toFixed } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { StringManager } from "../../i18n/StringManager.js";
import type { ConfigurationsModel } from "../model/ConfigurationsModel.js";
import { eventNameLabel } from "./eventNameLabel.js";

export class ConfigurationsScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: ConfigurationsModel) {
    const a11y = StringManager.getInstance().getConfigurationsA11yStrings();
    const strings = StringManager.getInstance().getConfigurationsStrings();

    // Ordered to match PRESET_KEYS: mercury, venus, earth, mars, jupiter, saturn.
    const planetLabelProperties = [
      strings.mercuryStringProperty,
      strings.venusStringProperty,
      strings.earthStringProperty,
      strings.marsStringProperty,
      strings.jupiterStringProperty,
      strings.saturnStringProperty,
    ] as const;

    // The preset index is −1 when the orbit radius matches no planet.
    const describePlanet = (presetIndex: number, semimajorAxis: number): string =>
      planetLabelProperties[presetIndex]?.value ??
      StringUtils.fillIn(a11y.orbitRadiusPatternStringProperty.value, { radius: toFixed(semimajorAxis, 2) });

    const describeElongation = (degrees: number): string => {
      const patternProperty = {
        E: a11y.elongationEastPatternStringProperty,
        W: a11y.elongationWestPatternStringProperty,
      }[model.elongationLabelProperty.value];
      return StringUtils.fillIn((patternProperty ?? a11y.elongationPatternStringProperty).value, {
        degrees: toFixed(Math.abs(degrees), 1),
      });
    };

    // Event labels are resolved via eventNameLabel() inside the derivation; the a11y
    // patterns update after them on a locale change, so the text refreshes.
    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        model.preset1IndexProperty,
        model.preset2IndexProperty,
        model.semimajorAxis1Property,
        model.semimajorAxis2Property,
        model.elongationDegProperty,
        model.elongationLabelProperty,
        model.timeProperty,
        model.currentConfigurationProperty,
        a11y.currentDetailsTemplateStringProperty,
        a11y.currentConfigurationTemplateStringProperty,
        a11y.orbitRadiusPatternStringProperty,
        a11y.elongationPatternStringProperty,
        a11y.elongationEastPatternStringProperty,
        a11y.elongationWestPatternStringProperty,
        ...planetLabelProperties,
      ],
      () => {
        const configName = eventNameLabel(model.currentConfigurationProperty.value);
        return StringUtils.fillIn(a11y.currentDetailsTemplateStringProperty.value, {
          observer: describePlanet(model.preset1IndexProperty.value, model.semimajorAxis1Property.value),
          target: describePlanet(model.preset2IndexProperty.value, model.semimajorAxis2Property.value),
          elongation: describeElongation(model.elongationDegProperty.value),
          time: toFixed(model.timeProperty.value, 2),
          configuration:
            configName === ""
              ? ""
              : StringUtils.fillIn(a11y.currentConfigurationTemplateStringProperty.value, { name: configName }),
        }).trim();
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
