import { Multilink, Property, type TReadOnlyProperty } from "scenerystack/axon";
import { Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { ModelViewTransform2 } from "scenerystack/phetcommon";
import { Circle, Node, Path, Rectangle, RichDragListener, Text } from "scenerystack/scenery";
import { ArrowNode, PhetFont, ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { Tandem } from "scenerystack/tandem";
import { Utterance } from "scenerystack/utterance-queue";
import { CelestialBodyNode } from "../../common/CelestialBodyNode.js";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../../common/SolarSystemModelsButtonOptions.js";
import { ZodiacConstellationNode } from "../../common/ZodiacConstellationNode.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { SolarSystemModelsPreferencesModel } from "../../preferences/SolarSystemModelsPreferencesModel.js";
import SolarSystemModelsColors from "../../SolarSystemModelsColors.js";
import {
  ORBIT_VIEW_CENTER_X,
  ORBIT_VIEW_CENTER_Y,
  ORBIT_VIEW_SCALE,
  PANEL_INTER_GAP,
  PTOLEMAIC_DEFERENT_RADIUS,
  PTOLEMAIC_SUN_ORBIT_RADIUS,
  SCREEN_VIEW_MARGIN,
  ZODIAC_LABEL_RADIUS,
} from "../../SolarSystemModelsConstants.js";
import type { PtolemaicModel } from "../model/PtolemaicModel.js";
import { PlanetType } from "../model/PtolemaicPlanet.js";
import { PtolemaicControlPanel } from "./PtolemaicControlPanel.js";
import { PtolemaicDisplayPanel } from "./PtolemaicDisplayPanel.js";
import { PtolemaicKeyPanel } from "./PtolemaicKeyPanel.js";
import { PtolemaicPathTrail } from "./PtolemaicPathTrail.js";
import { PtolemaicScreenSummaryContent } from "./PtolemaicScreenSummaryContent.js";
import { PtolemaicTimeControls } from "./PtolemaicTimeControls.js";
import { PtolemaicTimeReadout } from "./PtolemaicTimeReadout.js";
import { PtolemaicZodiacStrip } from "./PtolemaicZodiacStrip.js";

// Zodiac glyphs (Unicode), Aries→Pisces — matches the Flash symbol-font ring.
const ZODIAC_SIGNS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];

export type PtolemaicScreenViewOptions = ScreenViewOptions;

/** Horizontal gap between the key panel and its neighbours (zodiac strip, Reset All). */
const KEY_PANEL_GAP = 8;

export class PtolemaicScreenView extends ScreenView {
  private readonly pathTrail: PtolemaicPathTrail;
  private readonly mvtProperty: TReadOnlyProperty<ModelViewTransform2>;
  private readonly keyPanel: PtolemaicKeyPanel;

  public constructor(
    model: PtolemaicModel,
    preferences: SolarSystemModelsPreferencesModel,
    providedOptions?: PtolemaicScreenViewOptions,
  ) {
    const options = optionize<PtolemaicScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      {
        screenSummaryContent: new PtolemaicScreenSummaryContent(model),
      },
      providedOptions,
    );
    super(options);

    // ── Model–view transform (constant for Ptolemaic) ──────────────────────
    const mvt = ModelViewTransform2.createSinglePointScaleInvertedYMapping(
      Vector2.ZERO,
      new Vector2(ORBIT_VIEW_CENTER_X, ORBIT_VIEW_CENTER_Y),
      ORBIT_VIEW_SCALE,
    );
    // Constant MVT for the Ptolemaic orbit diagram (scale does not change).
    this.mvtProperty = new Property(mvt);

    // ── Background ─────────────────────────────────────────────────────────
    const background = new Rectangle(0, 0, this.layoutBounds.width, this.layoutBounds.height, {
      fill: SolarSystemModelsColors.backgroundColorProperty,
    });
    this.addChild(background);

    // ── Orbital area background ────────────────────────────────────────────
    const orbitAreaBg = new Rectangle(0, 0, ORBIT_VIEW_CENTER_X * 2 + 20, this.layoutBounds.height, {
      fill: SolarSystemModelsColors.orbitAreaBackgroundColorProperty,
    });
    this.addChild(orbitAreaBg);

    // ── Zodiac constellation star field ──────────────────────────────────
    const constellationNode = new ZodiacConstellationNode(ORBIT_VIEW_CENTER_X, ORBIT_VIEW_CENTER_Y);
    this.addChild(constellationNode);
    preferences.showConstellationsProperty.link((show) => {
      constellationNode.visible = show;
    });

    // ── Zodiac sign border tick marks at sign boundaries ─────────────────
    const tickInnerR = 250;
    const tickOuterR = 270;
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6; // 0°, 30°, 60°, ... (sign boundaries)
      const tick = new Path(null, {
        stroke: SolarSystemModelsColors.zodiacTickColorProperty,
        lineWidth: 1,
      });
      const x1 = ORBIT_VIEW_CENTER_X + Math.cos(angle) * tickInnerR;
      const y1 = ORBIT_VIEW_CENTER_Y - Math.sin(angle) * tickInnerR;
      const x2 = ORBIT_VIEW_CENTER_X + Math.cos(angle) * tickOuterR;
      const y2 = ORBIT_VIEW_CENTER_Y - Math.sin(angle) * tickOuterR;
      tick.shape = new Shape().moveTo(x1, y1).lineTo(x2, y2);
      this.addChild(tick);
    }

    // ── Zodiac sign labels at sign centers (+15°) ─────────────────────────
    for (let i = 0; i < 12; i++) {
      const angle = ((i + 0.5) * Math.PI) / 6; // 15°, 45°, 75°, ... (sign centers)
      const vx = ORBIT_VIEW_CENTER_X + Math.cos(angle) * ZODIAC_LABEL_RADIUS;
      // Inverted Y: positive y in model = up in view, so negate for angle
      const vy = ORBIT_VIEW_CENTER_Y - Math.sin(angle) * ZODIAC_LABEL_RADIUS;
      const label = new Text(ZODIAC_SIGNS[i] ?? "", {
        font: new PhetFont(10),
        fill: SolarSystemModelsColors.zodiacLabelColorProperty,
        centerX: vx,
        centerY: vy,
        maxWidth: 55,
      });
      this.addChild(label);
    }

    // ── Path trail (behind orbit circles) ─────────────────────────────────
    this.pathTrail = new PtolemaicPathTrail(model, mvt);
    this.addChild(this.pathTrail);

    // ── Deferent circle ────────────────────────────────────────────────────
    const deferentCircle = new Path(null, {
      stroke: SolarSystemModelsColors.deferentColorProperty,
      lineWidth: 1.5,
      visibleProperty: model.showDeferentProperty,
    });
    this.addChild(deferentCircle);

    model.deferentCenterProperty.link((center) => {
      const vc = mvt.modelToViewPosition(center);
      const vr = ORBIT_VIEW_SCALE * PTOLEMAIC_DEFERENT_RADIUS;
      deferentCircle.shape = Shape.circle(vc.x, vc.y, vr);
    });

    // ── Epicycle circle ────────────────────────────────────────────────────
    const epicycleCircle = new Path(null, {
      stroke: SolarSystemModelsColors.epicycleColorProperty,
      lineWidth: 1.5,
      visibleProperty: model.showEpicycleProperty,
    });
    this.addChild(epicycleCircle);

    Multilink.multilink([model.epicycleCenterProperty, model.epicycleSizeProperty], (center, size) => {
      const vc = mvt.modelToViewPosition(center);
      const vr = ORBIT_VIEW_SCALE * size;
      epicycleCircle.shape = Shape.circle(vc.x, vc.y, vr);
    });

    // ── Sun orbit reference circle (faint) ────────────────────────────────
    const sunOrbitVr = ORBIT_VIEW_SCALE * PTOLEMAIC_SUN_ORBIT_RADIUS;
    const sunOrbitViewCenter = mvt.modelToViewPosition(Vector2.ZERO);
    const sunOrbitCircle = new Path(Shape.circle(sunOrbitViewCenter.x, sunOrbitViewCenter.y, sunOrbitVr), {
      stroke: SolarSystemModelsColors.sunOrbitReferenceColorProperty,
      lineWidth: 1,
    });
    this.addChild(sunOrbitCircle);

    // ── Equant point marker (always visible) ───────────────────────────────
    const equantMarker = new Path(null, {
      stroke: SolarSystemModelsColors.equantColorProperty,
      lineWidth: 1.5,
    });
    this.addChild(equantMarker);

    model.equantPositionProperty.link((eq) => {
      const ve = mvt.modelToViewPosition(eq);
      const arm = 6;
      equantMarker.shape = new Shape()
        .moveTo(ve.x - arm, ve.y)
        .lineTo(ve.x + arm, ve.y)
        .moveTo(ve.x, ve.y - arm)
        .lineTo(ve.x, ve.y + arm);
    });

    // ── Equant→epicycle vector line (toggle) ───────────────────────────────
    // AS _equantVectorMC: lineStyle(1, 0xA0A0A0) from equant point to epicycle center.
    const equantLine = new Path(null, {
      stroke: SolarSystemModelsColors.vectorColorProperty,
      lineWidth: 1,
      visibleProperty: model.showEquantVectorProperty,
    });
    this.addChild(equantLine);

    Multilink.multilink([model.equantPositionProperty, model.epicycleCenterProperty], (eq, epi) => {
      const ve = mvt.modelToViewPosition(eq);
      const vc = mvt.modelToViewPosition(epi);
      equantLine.shape = new Shape().moveTo(ve.x, ve.y).lineTo(vc.x, vc.y);
    });

    // ── Eccentric (deferent) center dot ────────────────────────────────────
    const eccentricDot = new Circle(4, {
      fill: SolarSystemModelsColors.eccentricColorProperty,
    });
    this.addChild(eccentricDot);
    model.deferentCenterProperty.link((center) => {
      const vc = mvt.modelToViewPosition(center);
      eccentricDot.translation = vc;
    });

    // ── Earth–Sun arrow (optional) ─────────────────────────────────────────
    const earthSunArrow = new ArrowNode(0, 0, 1, 0, {
      stroke: null,
      fill: SolarSystemModelsColors.vectorColorProperty,
      headWidth: 8,
      headHeight: 6,
      tailWidth: 2,
      visibleProperty: model.showEarthSunLineProperty,
    });
    this.addChild(earthSunArrow);

    model.sunPositionProperty.link((sunPos) => {
      const vs = mvt.modelToViewPosition(sunPos);
      const vEarth = mvt.modelToViewPosition(Vector2.ZERO);
      earthSunArrow.setTailAndTip(vEarth.x, vEarth.y, vs.x, vs.y);
    });

    // ── Epicycle–planet arrow (optional) ──────────────────────────────────
    const epicyclePlanetArrow = new ArrowNode(0, 0, 1, 0, {
      stroke: null,
      fill: SolarSystemModelsColors.vectorColorProperty,
      headWidth: 8,
      headHeight: 6,
      tailWidth: 2,
      visibleProperty: model.showEpicyclePlanetLineProperty,
    });
    this.addChild(epicyclePlanetArrow);

    Multilink.multilink([model.epicycleCenterProperty, model.planetPositionProperty], (epiCenter, planet) => {
      const ve = mvt.modelToViewPosition(epiCenter);
      const vp = mvt.modelToViewPosition(planet);
      epicyclePlanetArrow.setTailAndTip(ve.x, ve.y, vp.x, vp.y);
    });

    // ── Planet vector arrow (Earth→planet line of sight) ──────────────────
    // AS extends the line of sight to 250 px (out to the zodiac ring).
    const planetVectorArrow = new ArrowNode(0, 0, 1, 0, {
      stroke: null,
      fill: SolarSystemModelsColors.vectorColorProperty,
      headWidth: 10,
      headHeight: 8,
      tailWidth: 2,
      visibleProperty: model.showPlanetVectorProperty,
    });
    this.addChild(planetVectorArrow);

    model.planetPositionProperty.link((planet) => {
      const vEarth = mvt.modelToViewPosition(Vector2.ZERO);
      const vp = mvt.modelToViewPosition(planet);
      const dirX = vp.x - vEarth.x;
      const dirY = vp.y - vEarth.y;
      const len = Math.hypot(dirX, dirY) || 1;
      const targetX = vEarth.x + (dirX / len) * 250;
      const targetY = vEarth.y + (dirY / len) * 250;
      planetVectorArrow.setTailAndTip(vEarth.x, vEarth.y, targetX, targetY);
    });

    // ── Earth at origin (static) ───────────────────────────────────────────
    const earthViewPos = mvt.modelToViewPosition(Vector2.ZERO);
    const earthNode = new Circle(9, {
      fill: SolarSystemModelsColors.earthColorProperty,
      centerX: earthViewPos.x,
      centerY: earthViewPos.y,
    });
    this.addChild(earthNode);

    // ── Sun node (draggable) ───────────────────────────────────────────────
    const ptolemaicA11y = StringManager.getInstance().getPtolemaicA11yStrings();
    const planetTypeUtterance = new Utterance();
    const planetTypeListener = (planetType: PlanetType): void => {
      planetTypeUtterance.alert =
        planetType === PlanetType.SUPERIOR
          ? ptolemaicA11y.responses.planetTypeSuperiorStringProperty
          : ptolemaicA11y.responses.planetTypeInferiorStringProperty;
      this.addAccessibleContextResponse(planetTypeUtterance);
    };
    model.planetTypeProperty.lazyLink(planetTypeListener);
    this.disposeEmitter.addListener(() => {
      model.planetTypeProperty.unlink(planetTypeListener);
    });

    const sunNode = new CelestialBodyNode(model.sunPositionProperty, this.mvtProperty, {
      radius: 11,
      fill: SolarSystemModelsColors.sunColorProperty,
      cursor: "pointer",
      tagName: "div",
      focusable: true,
      accessibleName: ptolemaicA11y.controls.sunDragStringProperty,
      accessibleHelpText: ptolemaicA11y.controls.sunDragHelpTextStringProperty,
    });
    this.addChild(sunNode);

    sunNode.addInputListener(
      new RichDragListener({
        tandem: Tandem.OPT_OUT,
        dragListenerOptions: {
          drag: (_event, listener) => {
            const modelPos = mvt.viewToModelPosition(listener.modelPoint);
            model.setSunAngle(Math.atan2(modelPos.y, modelPos.x));
          },
        },
        keyboardDragListenerOptions: {
          keyboardDragDirection: "leftRight",
          dragDelta: 0.05,
          shiftDragDelta: 0.01,
          drag: (_event, listener) => {
            model.setSunAngle(model.sunAngleProperty.value + listener.modelDelta.x);
          },
        },
      }),
    );

    // ── Planet node ────────────────────────────────────────────────────────
    const planetNode = new CelestialBodyNode(model.planetPositionProperty, this.mvtProperty, {
      radius: 7,
      fill: SolarSystemModelsColors.planetColorProperty,
    });
    this.addChild(planetNode);

    // ── Zodiac strip (below orbit area) ───────────────────────────────────
    const zodiacStrip = new PtolemaicZodiacStrip(model);
    zodiacStrip.left = 0;
    zodiacStrip.bottom = this.layoutBounds.maxY - SCREEN_VIEW_MARGIN;
    this.addChild(zodiacStrip);

    // Reconstruct the orbit trail + zodiac ghosting whenever the trajectory-
    // determining state changes (covers animation, sun-drag, and param edits).
    const trailDeps = [
      model.anomalyProperty,
      model.sunAngleProperty,
      model.epicycleSizeProperty,
      model.eccentricityProperty,
      model.apogeeAngleProperty,
      model.planetTypeProperty,
      model.motionRateProperty,
      model.pathDurationProperty,
      model.trailClearProperty,
    ] as const;
    Multilink.multilink(trailDeps, () => {
      this.pathTrail.update(model);
      zodiacStrip.updateGhosting(this.pathTrail.lonArray, model.eclipticLongitudeProperty.value);
    });

    // ── Right-side panels ──────────────────────────────────────────────────
    const controlPanel = new PtolemaicControlPanel(model, this);
    controlPanel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    controlPanel.top = SCREEN_VIEW_MARGIN;
    this.addChild(controlPanel);

    const displayPanel = new PtolemaicDisplayPanel(model);
    displayPanel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    displayPanel.top = controlPanel.bottom + PANEL_INTER_GAP;
    this.addChild(displayPanel);

    const timeControls = new PtolemaicTimeControls(model);
    timeControls.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    timeControls.top = displayPanel.bottom + PANEL_INTER_GAP;
    this.addChild(timeControls);

    const timeReadout = new PtolemaicTimeReadout(model);
    timeReadout.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    timeReadout.top = timeControls.bottom + PANEL_INTER_GAP;
    this.addChild(timeReadout);

    const keyPanel = new PtolemaicKeyPanel();
    this.keyPanel = keyPanel;

    // ── Reset All button ───────────────────────────────────────────────────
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

    // The key sits between the zodiac strip and Reset All (it used to run under
    // the button); maxWidth scales it down to fit that gap.
    keyPanel.maxWidth = resetAllButton.left - zodiacStrip.right - 2 * KEY_PANEL_GAP;
    keyPanel.right = resetAllButton.left - KEY_PANEL_GAP;
    keyPanel.top = timeReadout.bottom + PANEL_INTER_GAP;
    this.addChild(keyPanel);

    // ── pdomOrder (Tab order) ──────────────────────────────────────────────
    this.addChild(
      new Node({
        pdomOrder: [controlPanel, displayPanel, timeControls, timeReadout, keyPanel, resetAllButton],
      }),
    );
  }

  public reset(): void {
    // Trail + ghosting rebuild automatically via the Multilink on model state.
    this.keyPanel.reset();
  }
}
