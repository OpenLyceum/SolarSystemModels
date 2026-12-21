import { DerivedProperty, Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { ModelViewTransform2, StringUtils } from "scenerystack/phetcommon";
import { Circle, Node, Path, Rectangle, RichDragListener, Text } from "scenerystack/scenery";
import { PhetFont, ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { RectangularPushButton } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import { Utterance } from "scenerystack/utterance-queue";
import { CelestialBodyNode } from "../../common/CelestialBodyNode.js";
import { CurvedText } from "../../common/CurvedText.js";
import {
  FLAT_RECTANGULAR_BUTTON_OPTIONS,
  FLAT_RESET_ALL_BUTTON_OPTIONS,
  LIGHT_SURFACE_TEXT_FILL,
} from "../../common/SolarSystemModelsButtonOptions.js";
import { ZodiacConstellationNode } from "../../common/ZodiacConstellationNode.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { SolarSystemModelsPreferencesModel } from "../../preferences/SolarSystemModelsPreferencesModel.js";
import SolarSystemModelsColors from "../../SolarSystemModelsColors.js";
import {
  CONFIGURATIONS_ORBIT_CENTER_X,
  CONFIGURATIONS_ORBIT_CENTER_Y,
  CONFIGURATIONS_ORBIT_MARGIN,
  PANEL_INTER_GAP,
  SCREEN_VIEW_MARGIN,
} from "../../SolarSystemModelsConstants.js";
import type { ConfigurationsModel } from "../model/ConfigurationsModel.js";
import { ConfigurationsControlPanel } from "./ConfigurationsControlPanel.js";
import { ConfigurationsDisplayPanel } from "./ConfigurationsDisplayPanel.js";
import { ConfigurationsElongationIndicator } from "./ConfigurationsElongationIndicator.js";
import { ConfigurationsScreenSummaryContent } from "./ConfigurationsScreenSummaryContent.js";
import { ConfigurationsTimeline } from "./ConfigurationsTimeline.js";
import { ConfigurationsTimeReadout } from "./ConfigurationsTimeReadout.js";
import { ConfigurationsZodiacStrip } from "./ConfigurationsZodiacStrip.js";
import { eventNameLabel } from "./eventNameLabel.js";

const ORBIT_AREA_SIZE = CONFIGURATIONS_ORBIT_CENTER_X * 2 + 20;

function buildMvt(a1: number, a2: number): ModelViewTransform2 {
  const maxA = Math.max(a1, a2);
  // scale so that maxA AU fits within the orbit area minus margin
  const scale = (CONFIGURATIONS_ORBIT_CENTER_X - CONFIGURATIONS_ORBIT_MARGIN) / maxA;
  return ModelViewTransform2.createSinglePointScaleInvertedYMapping(
    Vector2.ZERO,
    new Vector2(CONFIGURATIONS_ORBIT_CENTER_X, CONFIGURATIONS_ORBIT_CENTER_Y),
    scale,
  );
}

export type ConfigurationsScreenViewOptions = ScreenViewOptions;

export class ConfigurationsScreenView extends ScreenView {
  // Rebuilt whenever the orbital radii change, so its scale always fits both orbits.
  private readonly mvtProperty: TReadOnlyProperty<ModelViewTransform2>;

  public constructor(
    model: ConfigurationsModel,
    preferences: SolarSystemModelsPreferencesModel,
    providedOptions?: ConfigurationsScreenViewOptions,
  ) {
    const options = optionize<ConfigurationsScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      {
        screenSummaryContent: new ConfigurationsScreenSummaryContent(model),
      },
      providedOptions,
    );
    super(options);

    this.mvtProperty = new DerivedProperty(
      [model.semimajorAxis1Property, model.semimajorAxis2Property] as const,
      (a1, a2) => buildMvt(a1, a2),
    );

    const a11y = StringManager.getInstance().getConfigurationsA11yStrings();
    const s = StringManager.getInstance().getConfigurationsStrings();

    // ── Background ──────────────────────────────────────────────────────────
    const background = new Rectangle(0, 0, this.layoutBounds.width, this.layoutBounds.height, {
      fill: SolarSystemModelsColors.backgroundColorProperty,
    });
    this.addChild(background);

    // ── Orbit area background ───────────────────────────────────────────────
    const orbitAreaBg = new Rectangle(0, 0, ORBIT_AREA_SIZE, this.layoutBounds.height, {
      fill: SolarSystemModelsColors.configurationsOrbitAreaBackgroundColorProperty,
    });
    this.addChild(orbitAreaBg);

    // ── Zodiac constellation star field ─────────────────────────────────────
    const constellationNode = new ZodiacConstellationNode(CONFIGURATIONS_ORBIT_CENTER_X, CONFIGURATIONS_ORBIT_CENTER_Y);
    this.addChild(constellationNode);
    preferences.showConstellationsProperty.link((show) => {
      constellationNode.visible = show;
    });

    // ── Orbit circles (solid, matching AS) ──────────────────────────────────
    const orbit1Circle = new Path(null, {
      stroke: SolarSystemModelsColors.observerPlanetColorProperty,
      lineWidth: 1,
    });
    const orbit2Circle = new Path(null, {
      stroke: SolarSystemModelsColors.targetPlanetColorProperty,
      lineWidth: 1,
    });
    this.addChild(orbit1Circle);
    this.addChild(orbit2Circle);

    // ── Orbit labels (curved along the orbit arc, AS: CurvedText) ───────────
    const orbitLabel1 = new CurvedText(
      s.observerPlanetStringProperty,
      new PhetFont(10),
      SolarSystemModelsColors.observerPlanetColorProperty,
    );
    orbitLabel1.visibleProperty = model.showOrbitLabelsProperty;
    const orbitLabel2 = new CurvedText(
      s.targetPlanetStringProperty,
      new PhetFont(10),
      SolarSystemModelsColors.targetPlanetColorProperty,
    );
    orbitLabel2.visibleProperty = model.showOrbitLabelsProperty;
    this.addChild(orbitLabel1);
    this.addChild(orbitLabel2);

    // ── Elongation indicator ────────────────────────────────────────────────
    const elongationIndicator = new ConfigurationsElongationIndicator(
      model,
      this.mvtProperty,
      ORBIT_AREA_SIZE,
      this.layoutBounds.height,
    );
    this.addChild(elongationIndicator);

    // ── Sun at origin ───────────────────────────────────────────────────────
    const sunNode = new Circle(12, { fill: SolarSystemModelsColors.sunColorProperty });
    this.addChild(sunNode);

    const updateSunPos = () => {
      sunNode.translation = this.mvtProperty.value.modelToViewPosition(Vector2.ZERO);
    };
    updateSunPos();

    // ── Observer planet (blue) ──────────────────────────────────────────────
    const observerNode = new CelestialBodyNode(model.pos1Property, this.mvtProperty, {
      radius: 8,
      fill: SolarSystemModelsColors.observerPlanetColorProperty,
      cursor: "pointer",
      tagName: "div",
      focusable: true,
      accessibleName: a11y.controls.observerDragStringProperty,
      accessibleHelpText: a11y.controls.observerDragHelpTextStringProperty,
    });
    this.addChild(observerNode);

    // ── Target planet (grey) ────────────────────────────────────────────────
    const targetNode = new CelestialBodyNode(model.pos2Property, this.mvtProperty, {
      radius: 8,
      fill: SolarSystemModelsColors.targetPlanetColorProperty,
      cursor: "pointer",
      tagName: "div",
      focusable: true,
      accessibleName: a11y.controls.targetDragStringProperty,
      accessibleHelpText: a11y.controls.targetDragHelpTextStringProperty,
    });
    this.addChild(targetNode);

    // ── Planet drag listeners (freeze/thaw animation during drag, matching AS) ─
    // Flash Orbits Diagram Planet.as: store press angle offset so the planet
    // does not jump when the cursor is off-center on the disc.
    const TWO_PI = 2 * Math.PI;
    /** Flash Orbits Diagram.as snapDistance (px). */
    const PLANET_SNAP_DISTANCE_PX = 10;
    const wrapAngleDelta = (delta: number): number => {
      let d = delta;
      if (d < -Math.PI) {
        d += TWO_PI;
      }
      if (d > Math.PI) {
        d -= TWO_PI;
      }
      return d;
    };
    const mod2pi = (a: number): number => ((a % TWO_PI) + TWO_PI) % TWO_PI;

    /** Flash: angleThreshold = acos(1 − snap²/(2R²)) from screen orbit radius. */
    const planetSnapAngle = (id: 1 | 2): number => {
      const a = id === 1 ? model.semimajorAxis1Property.value : model.semimajorAxis2Property.value;
      const rPx = Math.abs(this.mvtProperty.value.modelToViewDeltaX(a));
      if (rPx < 1e-6) {
        return 0;
      }
      const cosThreshold = 1 - (PLANET_SNAP_DISTANCE_PX * PLANET_SNAP_DISTANCE_PX) / (2 * rPx * rPx);
      if (cosThreshold < -1) {
        return 0;
      }
      return Math.acos(Math.min(1, cosThreshold));
    };

    const makePlanetDrag = (id: 1 | 2, node: Node) => {
      let wasPlaying = false;
      let angleOffset = 0;
      let angleThreshold = Math.PI / 12;
      const beginDrag = (): void => {
        wasPlaying = model.timer.isPlayingProperty.value;
        model.freezeAnimation();
        model.timer.isPlayingProperty.value = false;
        angleThreshold = planetSnapAngle(id);
      };
      node.addInputListener(
        new RichDragListener({
          tandem: Tandem.OPT_OUT,
          dragListenerOptions: {
            press: (_event, listener) => {
              beginDrag();
              const modelPos = this.mvtProperty.value.viewToModelPosition(listener.modelPoint);
              const clickAngle = Math.atan2(modelPos.y, modelPos.x);
              const planetAngle = id === 1 ? model.angle1Property.value : model.angle2Property.value;
              angleOffset = wrapAngleDelta(clickAngle - planetAngle);
            },
            drag: (event, listener) => {
              const shiftKey = (event.domEvent as MouseEvent | null)?.shiftKey ?? false;
              const modelPos = this.mvtProperty.value.viewToModelPosition(listener.modelPoint);
              const clickAngle = Math.atan2(modelPos.y, modelPos.x);
              const angle = mod2pi(clickAngle - angleOffset);
              const snap = model.snapToEventsProperty.value;
              if (shiftKey) {
                model.setEpochAngleByPlanetAngle(id, angle, snap, angleThreshold);
              } else {
                model.setTimeByPlanetAngle(id, angle, snap, angleThreshold);
              }
            },
            release: () => {
              model.thawAnimation(wasPlaying);
            },
          },
          keyboardDragListenerOptions: {
            keyboardDragDirection: "leftRight",
            dragDelta: 0.05,
            shiftDragDelta: 0.01,
            start: beginDrag,
            drag: (_event, listener) => {
              const planetAngle = id === 1 ? model.angle1Property.value : model.angle2Property.value;
              const angle = mod2pi(planetAngle + listener.modelDelta.x);
              const snap = model.snapToEventsProperty.value;
              model.setTimeByPlanetAngle(id, angle, snap, angleThreshold);
            },
            end: () => {
              model.thawAnimation(wasPlaying);
            },
          },
        }),
      );
    };
    makePlanetDrag(1, observerNode);
    makePlanetDrag(2, targetNode);

    // ── Update orbit circles + labels when the transform or radii change ────
    const updateOrbits = () => {
      const mvt = this.mvtProperty.value;
      const a1 = model.semimajorAxis1Property.value;
      const a2 = model.semimajorAxis2Property.value;
      const center = mvt.modelToViewPosition(Vector2.ZERO);

      const r1 = mvt.modelToViewDeltaX(a1);
      orbit1Circle.shape = Shape.circle(center.x, center.y, r1);

      const r2 = mvt.modelToViewDeltaX(a2);
      orbit2Circle.shape = Shape.circle(center.x, center.y, r2);

      // Flash Orbits Diagram: curved role labels ("observer's / target planet").
      orbitLabel1.setCurve(center.x, center.y, r1);
      orbitLabel2.setCurve(center.x, center.y, r2);

      // Update planet node positions to use new MVT
      updateSunPos();
    };

    Multilink.multilink(
      [
        this.mvtProperty,
        model.semimajorAxis1Property,
        model.semimajorAxis2Property,
        s.observerPlanetStringProperty,
        s.targetPlanetStringProperty,
      ] as const,
      updateOrbits,
    );

    // ── Zodiac strip at bottom ──────────────────────────────────────────────
    const zodiacStrip = new ConfigurationsZodiacStrip(model);
    zodiacStrip.left = 0;
    zodiacStrip.bottom = this.layoutBounds.maxY - SCREEN_VIEW_MARGIN;
    this.addChild(zodiacStrip);

    // ── Timeline (right side, below controls) ───────────────────────────────
    const timeline = new ConfigurationsTimeline(model);
    // Positioned after panels are placed
    this.addChild(timeline);

    // ── Right-side panels ───────────────────────────────────────────────────
    const controlPanel = new ConfigurationsControlPanel(model, this);
    controlPanel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    controlPanel.top = SCREEN_VIEW_MARGIN;
    this.addChild(controlPanel);

    const displayPanel = new ConfigurationsDisplayPanel(model);
    displayPanel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    displayPanel.top = controlPanel.bottom + PANEL_INTER_GAP;
    this.addChild(displayPanel);

    // Time readout lives in the (empty) top-left corner of the orbit area; the
    // right column has room only for the controls and the timeline.
    const timeReadout = new ConfigurationsTimeReadout(model);
    timeReadout.left = SCREEN_VIEW_MARGIN;
    timeReadout.top = SCREEN_VIEW_MARGIN;
    this.addChild(timeReadout);

    // ── Countdown cancel button (AS: clickToCancelMC) ───────────────────────
    const configUtterance = new Utterance();
    const configListener = (config: typeof model.currentConfigurationProperty.value): void => {
      const name = eventNameLabel(config);
      if (name.length > 0) {
        configUtterance.alert = StringUtils.fillIn(a11y.responses.configurationReachedPatternStringProperty.value, {
          name,
        });
        this.addAccessibleContextResponse(configUtterance);
      }
    };
    model.currentConfigurationProperty.lazyLink(configListener);
    this.disposeEmitter.addListener(() => {
      model.currentConfigurationProperty.unlink(configListener);
    });

    const cancelButton = new RectangularPushButton({
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
      content: new Text(s.cancelCountdownStringProperty, {
        font: new PhetFont(12),
        fill: LIGHT_SURFACE_TEXT_FILL,
      }),
      listener: () => model.cancelCountdown(),
      visibleProperty: new DerivedProperty([model.countdownRemainingProperty], (r) => r > 0),
      accessibleName: a11y.controls.cancelCountdownStringProperty,
      accessibleContextResponse: a11y.responses.countdownCanceledStringProperty,
    });
    cancelButton.centerX = CONFIGURATIONS_ORBIT_CENTER_X;
    cancelButton.centerY = CONFIGURATIONS_ORBIT_CENTER_Y;
    this.addChild(cancelButton);

    // Timeline below the display panel, left-aligned with the column so it clears Reset All.
    timeline.left = controlPanel.left;
    timeline.top = displayPanel.bottom + PANEL_INTER_GAP;

    // ── Zero Counter button (AS: zeroTimelineTime — display-only offset) ───
    const zeroCounterButton = new RectangularPushButton({
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
      content: new Text(s.zeroCounterStringProperty, {
        font: new PhetFont(12),
        fill: LIGHT_SURFACE_TEXT_FILL,
      }),
      listener: () => model.zeroTimelineCounter(),
      accessibleName: s.zeroCounterStringProperty,
      accessibleContextResponse: a11y.responses.counterZeroedStringProperty,
    });
    // Beneath the time readout it zeroes.
    zeroCounterButton.left = timeReadout.left;
    zeroCounterButton.top = timeReadout.bottom + PANEL_INTER_GAP;
    this.addChild(zeroCounterButton);

    // ── Reset All button ────────────────────────────────────────────────────
    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        model.reset();
        this.reset();
      },
      right: this.layoutBounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });
    this.addChild(resetAllButton);

    // ── pdomOrder ────────────────────────────────────────────────────────────
    this.addChild(
      new Node({
        pdomOrder: [
          controlPanel,
          displayPanel,
          timeReadout,
          timeline,
          zeroCounterButton,
          observerNode,
          targetNode,
          zodiacStrip,
          cancelButton,
          resetAllButton,
        ],
      }),
    );

    // Trigger initial orbit draw
    updateOrbits();
  }

  public reset(): void {
    // model.reset() handles all state
  }
}
