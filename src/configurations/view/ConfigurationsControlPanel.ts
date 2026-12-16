import { Range } from "scenerystack/dot";
import type { Node } from "scenerystack/scenery";
import { HBox, Text, VBox } from "scenerystack/scenery";
import { NumberControl, PhetFont, TimeControlNode } from "scenerystack/scenery-phet";
import { AquaRadioButtonGroup, ComboBox, RectangularPushButton } from "scenerystack/sun";
import type { Tandem } from "scenerystack/tandem";
import {
  FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
  FLAT_RECTANGULAR_BUTTON_OPTIONS,
  LIGHT_SURFACE_TEXT_FILL,
  SOLAR_SYSTEM_MODELS_COMBO_BOX_OPTIONS,
} from "../../common/SolarSystemModelsButtonOptions.js";
import {
  createCompactNumberControlOptions,
  createCompactSliderRow,
} from "../../common/SolarSystemModelsControlOptions.js";
import { SolarSystemModelsPanel } from "../../common/SolarSystemModelsPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import SolarSystemModelsColors from "../../SolarSystemModelsColors.js";
import {
  ANIMATION_RATE_RANGE,
  PANEL_CONTENT_SPACING,
  PANEL_WIDTH,
  PAUSE_TIME_RANGE,
  SEMIMAJOR_AXIS_RANGE,
} from "../../SolarSystemModelsConstants.js";
import type { ConfigurationsModel } from "../model/ConfigurationsModel.js";
import { PRESET_KEYS } from "../model/ConfigurationsPlanet.js";
import { EventAction } from "../model/EventAction.js";

const LABEL_FONT = new PhetFont(12);
const TITLE_FONT = new PhetFont({ size: 12, weight: "bold" });
const MAX_LABEL_WIDTH = PANEL_WIDTH - 60;

export class ConfigurationsControlPanel extends SolarSystemModelsPanel {
  public constructor(model: ConfigurationsModel, listParent: Node) {
    const s = StringManager.getInstance().getConfigurationsStrings();
    const a11y = StringManager.getInstance().getConfigurationsA11yStrings();

    const labelOpts = {
      font: LABEL_FONT,
      fill: SolarSystemModelsColors.textColorProperty,
      maxWidth: MAX_LABEL_WIDTH,
    } as const;

    // ── Observer planet preset ComboBox ───────────────────────────────────
    const presetLabels = [
      s.mercuryStringProperty,
      s.venusStringProperty,
      s.earthStringProperty,
      s.marsStringProperty,
      s.jupiterStringProperty,
      s.saturnStringProperty,
    ];

    // Item value −1 is the `<presets>` placeholder (non-selectable prompt),
    // matching the AS ComboBox that starts at index 0 = "<presets>".
    const makePlaceholder = (tandemName: string) => ({
      value: -1,
      createNode: (_tandem: Tandem) => new Text(s.presetsStringProperty, { ...labelOpts }),
      tandemName,
    });

    const observer1Items = [
      makePlaceholder("presetsObserver1Item"),
      ...PRESET_KEYS.map((key, i) => ({
        value: i,
        createNode: (_tandem: Tandem) => new Text(presetLabels[i] ?? s.earthStringProperty, { ...labelOpts }),
        tandemName: `${key}Observer1Item`,
      })),
    ];

    const observer2Items = [
      makePlaceholder("presetsObserver2Item"),
      ...PRESET_KEYS.map((key, i) => ({
        value: i,
        createNode: (_tandem: Tandem) => new Text(presetLabels[i] ?? s.earthStringProperty, { ...labelOpts }),
        tandemName: `${key}Observer2Item`,
      })),
    ];

    const preset1Combo = new ComboBox(model.preset1IndexProperty, observer1Items, listParent, {
      ...SOLAR_SYSTEM_MODELS_COMBO_BOX_OPTIONS,
      accessibleName: a11y.controls.observerPlanetStringProperty,
      accessibleHelpText: a11y.controls.observerPlanetHelpTextStringProperty,
    });
    preset1Combo.addLinkedElement(model.preset1IndexProperty);

    const preset2Combo = new ComboBox(model.preset2IndexProperty, observer2Items, listParent, {
      ...SOLAR_SYSTEM_MODELS_COMBO_BOX_OPTIONS,
      accessibleName: a11y.controls.targetPlanetStringProperty,
      accessibleHelpText: a11y.controls.targetPlanetHelpTextStringProperty,
    });
    preset2Combo.addLinkedElement(model.preset2IndexProperty);

    // When preset index changes, apply preset. Both planets landing on the same
    // orbit has no synodic period, so revert the combo box if that's rejected.
    // Defer the revert: writing the Property from its own listener is Axon reentry.
    model.preset1IndexProperty.lazyLink((idx, oldIdx) => {
      const key = PRESET_KEYS[idx];
      if (key !== undefined && !model.applyPreset(1, key)) {
        queueMicrotask(() => {
          if (model.preset1IndexProperty.value === idx) {
            model.preset1IndexProperty.value = oldIdx;
          }
        });
      }
    });
    model.preset2IndexProperty.lazyLink((idx, oldIdx) => {
      const key = PRESET_KEYS[idx];
      if (key !== undefined && !model.applyPreset(2, key)) {
        queueMicrotask(() => {
          if (model.preset2IndexProperty.value === idx) {
            model.preset2IndexProperty.value = oldIdx;
          }
        });
      }
    });

    // ── Axis NumberControls (Flash: label | value | slider on one row) ─────
    const axis1Control = new NumberControl(
      s.semimajorAxisStringProperty,
      model.semimajorAxis1Property,
      new Range(SEMIMAJOR_AXIS_RANGE.min, SEMIMAJOR_AXIS_RANGE.max),
      createCompactNumberControlOptions({
        delta: 0.01,
        numberDisplayOptions: { decimalPlaces: 2 },
        accessibleName: a11y.controls.observerAxisStringProperty,
        accessibleHelpText: a11y.controls.observerAxisHelpTextStringProperty,
      }),
    );
    const axis2Control = new NumberControl(
      s.semimajorAxisStringProperty,
      model.semimajorAxis2Property,
      new Range(SEMIMAJOR_AXIS_RANGE.min, SEMIMAJOR_AXIS_RANGE.max),
      createCompactNumberControlOptions({
        delta: 0.01,
        numberDisplayOptions: { decimalPlaces: 2 },
        accessibleName: a11y.controls.targetAxisStringProperty,
        accessibleHelpText: a11y.controls.targetAxisHelpTextStringProperty,
      }),
    );

    // Sync slider changes through setSemimajorAxis (updates periods/epochs).
    // When axes would be equal, nudge away like Flash setSemimajorAxisFromSlider.
    const AXIS_DELTA = 0.01;
    const nudgeAxis = (id: 1 | 2, attempted: number, previous: number): void => {
      const other = id === 1 ? model.semimajorAxis2Property.value : model.semimajorAxis1Property.value;
      const prop = id === 1 ? model.semimajorAxis1Property : model.semimajorAxis2Property;
      let nudged: number;
      if (attempted >= SEMIMAJOR_AXIS_RANGE.max - 1e-12) {
        nudged = SEMIMAJOR_AXIS_RANGE.max - AXIS_DELTA;
      } else if (attempted <= SEMIMAJOR_AXIS_RANGE.min + 1e-12) {
        nudged = SEMIMAJOR_AXIS_RANGE.min + AXIS_DELTA;
      } else if (previous < other) {
        nudged = other + AXIS_DELTA;
      } else {
        nudged = other - AXIS_DELTA;
      }
      nudged = Math.min(SEMIMAJOR_AXIS_RANGE.max, Math.max(SEMIMAJOR_AXIS_RANGE.min, nudged));
      if (Math.abs(nudged - other) < 1e-10 || !model.setSemimajorAxis(id, nudged, false)) {
        if (prop.value !== previous) {
          prop.value = previous;
        }
      }
    };

    // NumberControl already wrote `v`. setSemimajorAxis is a no-op write on success
    // (same value). On collision it must nudge to a *different* value — defer that
    // so we are not inside this Property's notification (Axon reentry: 0.25→0.26).
    model.semimajorAxis1Property.lazyLink((v, oldV) => {
      if (!model.setSemimajorAxis(1, v, false)) {
        queueMicrotask(() => {
          if (model.semimajorAxis1Property.value === v) {
            nudgeAxis(1, v, oldV);
          }
        });
      }
    });
    model.semimajorAxis2Property.lazyLink((v, oldV) => {
      if (!model.setSemimajorAxis(2, v, false)) {
        queueMicrotask(() => {
          if (model.semimajorAxis2Property.value === v) {
            nudgeAxis(2, v, oldV);
          }
        });
      }
    });

    // ── TimeControlNode ───────────────────────────────────────────────────
    const timeControlNode = new TimeControlNode(model.timer.isPlayingProperty, {
      playPauseStepButtonOptions: {
        ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
        stepForwardButtonOptions: {
          ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS.stepForwardButtonOptions,
          listener: () => {
            if (!model.timer.isPlayingProperty.value) {
              model.step(1 / 60, true);
            }
          },
        },
      },
      scale: 0.85,
    });

    // Flash: "animation rate:" shares a row with its slider.
    const animRateRow = createCompactSliderRow(
      s.animationRateStringProperty,
      model.animationRateProperty,
      new Range(ANIMATION_RATE_RANGE.min, ANIMATION_RATE_RANGE.max),
      { accessibleName: a11y.controls.animationRateStringProperty },
    );

    // ── Reset time button ─────────────────────────────────────────────────
    const resetTimeButton = new RectangularPushButton({
      content: new Text(s.resetTimeStringProperty, { ...labelOpts, fill: LIGHT_SURFACE_TEXT_FILL }),
      listener: () => model.resetTime(),
      accessibleName: a11y.controls.resetTimeStringProperty,
      accessibleContextResponse: a11y.responses.timeResetStringProperty,
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
    });

    // ── Event action radio group ──────────────────────────────────────────
    const eventActionLabel = new Text(s.eventActionStringProperty, {
      font: TITLE_FONT,
      fill: SolarSystemModelsColors.textColorProperty,
      maxWidth: MAX_LABEL_WIDTH,
    });
    const eventActionItems = [
      {
        value: EventAction.RUN,
        createNode: (_t: Tandem) => new Text(s.runStringProperty, labelOpts),
      },
      {
        value: EventAction.PAUSE,
        createNode: (_t: Tandem) => new Text(s.pauseStringProperty, labelOpts),
      },
      {
        value: EventAction.STOP,
        createNode: (_t: Tandem) => new Text(s.stopStringProperty, labelOpts),
      },
    ];
    const eventActionGroup = new AquaRadioButtonGroup(model.eventActionProperty, eventActionItems, {
      orientation: "horizontal",
      spacing: 8,
      stretch: false,
      accessibleName: a11y.controls.eventActionStringProperty,
      accessibleHelpText: a11y.controls.eventActionHelpTextStringProperty,
    });

    // ── Pause time control ────────────────────────────────────────────────
    const pauseTimeControl = new NumberControl(
      s.pauseTimeStringProperty,
      model.pauseTimeProperty,
      new Range(PAUSE_TIME_RANGE.min, PAUSE_TIME_RANGE.max),
      createCompactNumberControlOptions({
        delta: 1,
        numberDisplayOptions: { decimalPlaces: 0 },
        accessibleName: a11y.controls.pauseTimeStringProperty,
        accessibleHelpText: a11y.controls.pauseTimeHelpTextStringProperty,
      }),
    );

    const content = new VBox({
      children: [
        new Text(s.observerPlanetStringProperty, {
          font: TITLE_FONT,
          fill: SolarSystemModelsColors.textColorProperty,
        }),
        preset1Combo,
        axis1Control,
        new Text(s.targetPlanetStringProperty, {
          font: TITLE_FONT,
          fill: SolarSystemModelsColors.textColorProperty,
        }),
        preset2Combo,
        axis2Control,
        timeControlNode,
        animRateRow,
        new HBox({ children: [resetTimeButton], spacing: 8 }),
        eventActionLabel,
        eventActionGroup,
        pauseTimeControl,
      ],
      spacing: PANEL_CONTENT_SPACING,
      align: "left",
    });

    super(content, { minWidth: PANEL_WIDTH });
  }
}
