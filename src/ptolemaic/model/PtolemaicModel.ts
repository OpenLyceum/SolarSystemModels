import type { TReadOnlyProperty } from "scenerystack/axon";
import { BooleanProperty, DerivedProperty, EnumerationProperty, NumberProperty } from "scenerystack/axon";
import { Range, Vector2 } from "scenerystack/dot";
import type { TModel } from "scenerystack/joist";
import { TimeModel } from "../../common/TimeModel.js";
import {
  APOGEE_ANGLE_RANGE,
  ECCENTRICITY_RANGE,
  EPICYCLE_SIZE_RANGE,
  MOTION_RATE_RANGE,
  PATH_DURATION_RANGE,
  PTOLEMAIC_ANIMATION_RATE_RANGE,
  PTOLEMAIC_DEFAULT_ANIMATION_RATE,
  PTOLEMAIC_DEFERENT_RADIUS,
  PTOLEMAIC_SUN_ORBIT_RADIUS,
  PTOLEMAIC_SUN_RATE,
} from "../../SolarSystemModelsConstants.js";
import type { PlanetPresetKey } from "./PtolemaicPlanet.js";
import { PLANET_PRESETS, PlanetType, PRESET_KEYS } from "./PtolemaicPlanet.js";

const TWO_PI = 2 * Math.PI;

/** Half-width (days) of the interval used to find the direction of apparent motion. */
const RETROGRADE_HALF_STEP = 0.01;

function mod2pi(x: number): number {
  return ((x % TWO_PI) + TWO_PI) % TWO_PI;
}

type MemorySnapshot = {
  epicycleSize: number;
  eccentricity: number;
  motionRate: number;
  apogeeAngle: number;
  planetType: PlanetType;
  sunAngle: number;
  anomaly: number;
};

export class PtolemaicModel implements TModel {
  // ── Composed timing model (isPlaying + wall-clock time) ───────────────────
  public readonly timer: TimeModel;

  // ── Animation rate: days-per-second (AS slider value 1–500) ───────────────
  public readonly animationRateProperty: NumberProperty;

  // ── Physical parameters ────────────────────────────────────────────────────
  public readonly epicycleSizeProperty: NumberProperty;
  public readonly eccentricityProperty: NumberProperty;
  public readonly motionRateProperty: NumberProperty;
  public readonly apogeeAngleProperty: NumberProperty;
  public readonly planetTypeProperty: EnumerationProperty<PlanetType>;
  public readonly presetKeyProperty: NumberProperty; // index into preset keys

  // ── Dynamic state (angles in radians, time in days) ───────────────────────
  public readonly sunAngleProperty: NumberProperty;
  public readonly anomalyProperty: NumberProperty;
  public readonly ptolemaicTimeProperty: NumberProperty;

  // ── Display toggles ────────────────────────────────────────────────────────
  public readonly showDeferentProperty: BooleanProperty;
  public readonly showEpicycleProperty: BooleanProperty;
  public readonly showPlanetVectorProperty: BooleanProperty;
  public readonly showEquantVectorProperty: BooleanProperty;
  public readonly showEarthSunLineProperty: BooleanProperty;
  public readonly showEpicyclePlanetLineProperty: BooleanProperty;

  // ── Path trail duration ────────────────────────────────────────────────────
  public readonly pathDurationProperty: NumberProperty; // years

  // ── Derived positions (model coords, y-up) ────────────────────────────────
  public readonly deferentCenterProperty: TReadOnlyProperty<Vector2>;
  public readonly equantPositionProperty: TReadOnlyProperty<Vector2>;
  public readonly epicycleCenterProperty: TReadOnlyProperty<Vector2>;
  public readonly planetPositionProperty: TReadOnlyProperty<Vector2>;
  public readonly sunPositionProperty: TReadOnlyProperty<Vector2>;
  public readonly eclipticLongitudeProperty: TReadOnlyProperty<number>;
  /** True while the planet's apparent motion is backward (ecliptic longitude decreasing). */
  public readonly isRetrogradeProperty: TReadOnlyProperty<boolean>;

  /**
   * Monotonically increasing counter bumped whenever the orbit trail should be
   * cleared (parameter change, sun drag, reset). The view listens to this.
   */
  public readonly trailClearProperty: NumberProperty;

  /** True when a stored memory snapshot exists (drives Recall button enabled state). */
  public readonly hasMemoryProperty: BooleanProperty;

  /** True when current parameters diverge from the selected preset (drives OK button enabled state). */
  public readonly presetIsDirtyProperty: BooleanProperty;

  /** True while the parameters in use equal those of the preset selected in the list. */
  public readonly matchesPresetProperty: TReadOnlyProperty<boolean>;

  private memory: MemorySnapshot | null = null;
  private applyingPreset = false;
  private readonly initialPreset: PlanetPresetKey;

  /**
   * @param initialPreset - planet preset shown at startup and restored by Reset All
   *   (the `ptolemaicPlanet` query parameter in the running sim)
   */
  public constructor(initialPreset: PlanetPresetKey = "mars") {
    this.timer = new TimeModel();
    this.initialPreset = initialPreset;
    const preset = PLANET_PRESETS[initialPreset];

    this.animationRateProperty = new NumberProperty(PTOLEMAIC_DEFAULT_ANIMATION_RATE, {
      range: new Range(PTOLEMAIC_ANIMATION_RATE_RANGE.min, PTOLEMAIC_ANIMATION_RATE_RANGE.max),
    });

    this.epicycleSizeProperty = new NumberProperty(preset.epicycleSize, {
      range: new Range(EPICYCLE_SIZE_RANGE.min, EPICYCLE_SIZE_RANGE.max),
    });
    this.eccentricityProperty = new NumberProperty(preset.eccentricity, {
      range: new Range(ECCENTRICITY_RANGE.min, ECCENTRICITY_RANGE.max),
    });
    this.motionRateProperty = new NumberProperty(preset.motionRate, {
      range: new Range(MOTION_RATE_RANGE.min, MOTION_RATE_RANGE.max),
    });
    this.apogeeAngleProperty = new NumberProperty(preset.apogeeAngle, {
      range: new Range(APOGEE_ANGLE_RANGE.min, APOGEE_ANGLE_RANGE.max),
    });
    this.planetTypeProperty = new EnumerationProperty(preset.planetType);

    this.presetKeyProperty = new NumberProperty(PRESET_KEYS.indexOf(initialPreset), {
      range: new Range(0, PRESET_KEYS.length - 1),
      numberType: "Integer",
    });

    this.sunAngleProperty = new NumberProperty(0);
    this.anomalyProperty = new NumberProperty(0);
    this.ptolemaicTimeProperty = new NumberProperty(0);

    this.showDeferentProperty = new BooleanProperty(true);
    this.showEpicycleProperty = new BooleanProperty(true);
    this.showPlanetVectorProperty = new BooleanProperty(false);
    this.showEquantVectorProperty = new BooleanProperty(false);
    this.showEarthSunLineProperty = new BooleanProperty(false);
    this.showEpicyclePlanetLineProperty = new BooleanProperty(false);

    this.pathDurationProperty = new NumberProperty(2.5, {
      range: new Range(PATH_DURATION_RANGE.min, PATH_DURATION_RANGE.max),
    });

    this.trailClearProperty = new NumberProperty(0);
    this.hasMemoryProperty = new BooleanProperty(false);
    this.presetIsDirtyProperty = new BooleanProperty(false);

    // Shared dependencies array for geometry derived properties
    const geomDeps = [
      this.epicycleSizeProperty,
      this.eccentricityProperty,
      this.apogeeAngleProperty,
      this.planetTypeProperty,
      this.sunAngleProperty,
      this.anomalyProperty,
    ] as const;

    this.deferentCenterProperty = new DerivedProperty(geomDeps, (_re, ecc, apogDeg) =>
      PtolemaicModel.computeDeferentCenter(ecc, apogDeg),
    );

    // The equant is the deferent center's mirror point across the Earth-centered
    // deferent circle: twice as far from Earth, along the same apogee direction.
    this.equantPositionProperty = new DerivedProperty(geomDeps, (_re, ecc, apogDeg) =>
      PtolemaicModel.computeDeferentCenter(ecc, apogDeg).timesScalar(2),
    );

    this.epicycleCenterProperty = new DerivedProperty(geomDeps, (_re, ecc, apogDeg, type, sun, anomaly) => {
      return PtolemaicModel.computeEpicycleCenter(ecc, apogDeg, type, sun, anomaly);
    });

    this.planetPositionProperty = new DerivedProperty(geomDeps, PtolemaicModel.computePlanetPosition);

    this.sunPositionProperty = new DerivedProperty(
      [this.sunAngleProperty],
      (sun) => new Vector2(PTOLEMAIC_SUN_ORBIT_RADIUS * Math.cos(sun), PTOLEMAIC_SUN_ORBIT_RADIUS * Math.sin(sun)),
    );

    this.eclipticLongitudeProperty = new DerivedProperty([this.planetPositionProperty], (pos) =>
      Math.atan2(pos.y, pos.x),
    );

    this.isRetrogradeProperty = new DerivedProperty(
      [...geomDeps, this.motionRateProperty] as const,
      (re, ecc, apogDeg, type, sun, anomaly, motionRate) => {
        const sunStep = PTOLEMAIC_SUN_RATE * RETROGRADE_HALF_STEP;
        const anomalyStep = ((motionRate * Math.PI) / 180) * RETROGRADE_HALF_STEP;
        const before = PtolemaicModel.computePlanetPosition(
          re,
          ecc,
          apogDeg,
          type,
          sun - sunStep,
          anomaly - anomalyStep,
        );
        const after = PtolemaicModel.computePlanetPosition(
          re,
          ecc,
          apogDeg,
          type,
          sun + sunStep,
          anomaly + anomalyStep,
        );
        // The sign of the cross product is the sign of the longitude change.
        return before.x * after.y - before.y * after.x < 0;
      },
    );

    this.matchesPresetProperty = new DerivedProperty(
      [
        this.presetKeyProperty,
        this.epicycleSizeProperty,
        this.eccentricityProperty,
        this.motionRateProperty,
        this.apogeeAngleProperty,
        this.planetTypeProperty,
      ],
      (presetIndex, epicycleSize, eccentricity, motionRate, apogeeAngle, planetType) => {
        const key = PRESET_KEYS[presetIndex];
        const selected = key === undefined ? null : PLANET_PRESETS[key];
        return (
          selected !== null &&
          epicycleSize === selected.epicycleSize &&
          eccentricity === selected.eccentricity &&
          motionRate === selected.motionRate &&
          apogeeAngle === selected.apogeeAngle &&
          planetType === selected.planetType
        );
      },
    );

    // Combo box selection change marks the preset as dirty (AS: enableButton).
    // The OK button applies the preset when clicked — it does NOT auto-apply.
    this.presetKeyProperty.lazyLink(() => {
      if (!this.applyingPreset) {
        this.presetIsDirtyProperty.value = true;
      }
    });

    // Any manual parameter change marks the preset as dirty (AS: each slider's
    // change handler calls setPresetsButton.setEnabled(true)).
    const dirtyParams = [
      this.epicycleSizeProperty,
      this.eccentricityProperty,
      this.motionRateProperty,
      this.apogeeAngleProperty,
      this.planetTypeProperty,
    ] as const;
    for (const prop of dirtyParams) {
      prop.lazyLink(() => {
        if (!this.applyingPreset) {
          this.presetIsDirtyProperty.value = true;
        }
      });
    }

    // Any change to a trajectory parameter invalidates the trail (AS clearPath).
    const clearTrailParams = [
      this.epicycleSizeProperty,
      this.eccentricityProperty,
      this.apogeeAngleProperty,
      this.planetTypeProperty,
      this.motionRateProperty,
      this.pathDurationProperty,
    ] as const;
    for (const prop of clearTrailParams) {
      prop.lazyLink(() => this.clearTrail());
    }
  }

  // ── Geometry helpers ───────────────────────────────────────────────────────

  private static computeDeferentCenter(ecc: number, apogDeg: number): Vector2 {
    const ap = (apogDeg * Math.PI) / 180;
    return new Vector2(ecc * Math.cos(ap), ecc * Math.sin(ap));
  }

  private static computeEpicycleCenter(
    ecc: number,
    apogDeg: number,
    type: PlanetType,
    sun: number,
    anomaly: number,
  ): Vector2 {
    const ap = (apogDeg * Math.PI) / 180;
    const deferentCenter = PtolemaicModel.computeDeferentCenter(ecc, apogDeg);
    const equantAngle = ap;
    const equantDistance = ecc;

    const drive = type === PlanetType.SUPERIOR ? anomaly : sun;
    const phi = drive - equantAngle;
    const sRaw = (equantDistance / PTOLEMAIC_DEFERENT_RADIUS) * Math.sin(Math.PI - phi);
    const s = Math.max(-1, Math.min(1, sRaw));
    const psi = phi - Math.asin(s);
    const thetaDef = equantAngle + psi;

    return deferentCenter.plusXY(
      PTOLEMAIC_DEFERENT_RADIUS * Math.cos(thetaDef),
      PTOLEMAIC_DEFERENT_RADIUS * Math.sin(thetaDef),
    );
  }

  private static computePlanetPosition(
    this: void,
    re: number,
    ecc: number,
    apogDeg: number,
    type: PlanetType,
    sun: number,
    anomaly: number,
  ): Vector2 {
    const epicCenter = PtolemaicModel.computeEpicycleCenter(ecc, apogDeg, type, sun, anomaly);
    const epiDrive = type === PlanetType.SUPERIOR ? sun : anomaly;
    return epicCenter.plusXY(re * Math.cos(epiDrive), re * Math.sin(epiDrive));
  }

  /**
   * Compute the planet position for an arbitrary (anomaly, sunAngle) pair using
   * the *current* physical parameters. Used by the trail resampler so it can
   * reconstruct the path at uniform time steps independent of frame rate.
   */
  public samplePlanetPosition(anomaly: number, sunAngle: number): Vector2 {
    return PtolemaicModel.computePlanetPosition(
      this.epicycleSizeProperty.value,
      this.eccentricityProperty.value,
      this.apogeeAngleProperty.value,
      this.planetTypeProperty.value,
      sunAngle,
      anomaly,
    );
  }

  /** Current per-day angular rates (radians/day). */
  public getSunRate(): number {
    return PTOLEMAIC_SUN_RATE;
  }

  public getAnomalyRate(): number {
    return (this.motionRateProperty.value * Math.PI) / 180;
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  public applyPreset(key: PlanetPresetKey): void {
    this.applyingPreset = true;
    const idx = PRESET_KEYS.indexOf(key);
    this.presetKeyProperty.value = idx;
    this.applyPresetData(PLANET_PRESETS[key]);
    this.presetIsDirtyProperty.value = false;
    this.applyingPreset = false;
  }

  private applyPresetData(preset: (typeof PLANET_PRESETS)[keyof typeof PLANET_PRESETS]): void {
    this.epicycleSizeProperty.value = preset.epicycleSize;
    this.eccentricityProperty.value = preset.eccentricity;
    this.apogeeAngleProperty.value = preset.apogeeAngle;
    this.motionRateProperty.value = preset.motionRate;
    this.planetTypeProperty.value = preset.planetType;
  }

  public setSunAngle(rad: number): void {
    // AS setSunAngle: wrap to [0, 2π) and clear the path trail.
    this.sunAngleProperty.value = ((rad % TWO_PI) + TWO_PI) % TWO_PI;
    this.clearTrail();
  }

  /** Bump the trail-clear signal (AS clearPath). */
  public clearTrail(): void {
    this.trailClearProperty.value += 1;
  }

  public resetTime(): void {
    this.ptolemaicTimeProperty.value = 0;
    this.sunAngleProperty.value = 0;
    this.anomalyProperty.value = 0;
    this.clearTrail();
  }

  public storeMemory(): void {
    this.memory = {
      epicycleSize: this.epicycleSizeProperty.value,
      eccentricity: this.eccentricityProperty.value,
      motionRate: this.motionRateProperty.value,
      apogeeAngle: this.apogeeAngleProperty.value,
      planetType: this.planetTypeProperty.value,
      sunAngle: this.sunAngleProperty.value,
      anomaly: this.anomalyProperty.value,
    };
    this.hasMemoryProperty.value = true;
  }

  public recallMemory(): void {
    if (this.memory !== null) {
      this.timer.isPlayingProperty.value = false;
      this.epicycleSizeProperty.value = this.memory.epicycleSize;
      this.eccentricityProperty.value = this.memory.eccentricity;
      this.motionRateProperty.value = this.memory.motionRate;
      this.apogeeAngleProperty.value = this.memory.apogeeAngle;
      this.planetTypeProperty.value = this.memory.planetType;
      this.sunAngleProperty.value = this.memory.sunAngle;
      this.anomalyProperty.value = this.memory.anomaly;
    }
  }

  public step(dt: number): void {
    if (this.timer.isPlayingProperty.value) {
      this.stepOnce(dt);
    }
  }

  /** Advance by dt seconds of animation whether playing or not (Step Forward button). */
  public stepOnce(dt: number): void {
    const dtDays = dt * this.animationRateProperty.value;
    const sunRate = this.getSunRate();
    const anomalyRate = this.getAnomalyRate();

    this.ptolemaicTimeProperty.value += dtDays;
    // Wrapped to [0, 2π) so these angles don't lose float precision over a
    // long play session — matches ConfigurationsModel's angle convention.
    this.sunAngleProperty.value = mod2pi(this.sunAngleProperty.value + sunRate * dtDays);
    this.anomalyProperty.value = mod2pi(this.anomalyProperty.value + anomalyRate * dtDays);
  }

  public reset(): void {
    this.timer.reset();
    this.animationRateProperty.reset();
    this.epicycleSizeProperty.reset();
    this.eccentricityProperty.reset();
    this.motionRateProperty.reset();
    this.apogeeAngleProperty.reset();
    this.planetTypeProperty.reset();
    this.presetKeyProperty.reset();
    this.sunAngleProperty.reset();
    this.anomalyProperty.reset();
    this.ptolemaicTimeProperty.reset();
    this.showDeferentProperty.reset();
    this.showEpicycleProperty.reset();
    this.showPlanetVectorProperty.reset();
    this.showEquantVectorProperty.reset();
    this.showEarthSunLineProperty.reset();
    this.showEpicyclePlanetLineProperty.reset();
    this.pathDurationProperty.reset();
    this.memory = null;
    this.hasMemoryProperty.reset();
    this.applyingPreset = true;
    this.applyPresetData(PLANET_PRESETS[this.initialPreset]);
    this.presetIsDirtyProperty.value = false;
    this.applyingPreset = false;
    this.clearTrail();
  }
}
