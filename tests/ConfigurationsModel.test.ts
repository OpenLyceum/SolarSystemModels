import { Tandem } from "scenerystack/tandem";
import { beforeEach, describe, expect, it } from "vitest";
import { ConfigurationsModel } from "../src/configurations/model/ConfigurationsModel.js";
import { PLANET_PRESETS, PRESET_KEYS } from "../src/configurations/model/ConfigurationsPlanet.js";
import { EventAction } from "../src/configurations/model/EventAction.js";
import { ConfigurationsScreenView } from "../src/configurations/view/ConfigurationsScreenView.js";
import { SolarSystemModelsPreferencesModel } from "../src/preferences/SolarSystemModelsPreferencesModel.js";

describe("ConfigurationsModel", () => {
  let model: ConfigurationsModel;

  beforeEach(() => {
    model = new ConfigurationsModel();
  });

  // Kepler's third law

  it("Earth has orbital period 1 yr", () => {
    model.setSemimajorAxis(1, 1.0, true);
    expect(model.period1Property.value).toBeCloseTo(1.0, 5);
  });

  it("Jupiter period = 5.2^1.5 yr", () => {
    model.setSemimajorAxis(1, 5.2, true);
    expect(model.period1Property.value).toBeCloseTo(5.2 ** 1.5, 3);
  });

  it("Mars period = 1.52^1.5 yr", () => {
    model.setSemimajorAxis(2, 1.52, true);
    expect(model.period2Property.value).toBeCloseTo(1.52 ** 1.5, 4);
  });

  // Angle advances with time

  it("planet angle advances proportionally to time", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.epochAngle1Property.value = 0;
    model.setTime(0.5); // half year
    const expected = ((2 * Math.PI * 0.5) / 1.0) % (2 * Math.PI);
    expect(model.angle1Property.value).toBeCloseTo(expected, 4);
  });

  // Elongation geometry (inner observer a1=1, outer target a2=2.4)

  it("opposition: both at same angle => elongation ~180 deg", () => {
    // inner observer (a1) and outer target (a2) at same angle = opposition
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 2.4, true);
    model.epochAngle1Property.value = 0;
    model.epochAngle2Property.value = 0; // same direction
    model.setTime(0);
    const elong = model.elongationDegProperty.value;
    expect(Math.abs(Math.abs(elong) - 180)).toBeLessThan(1);
  });

  it("conjunction: target at opposite side => elongation ~0 deg", () => {
    // inner observer (a1) and outer target (a2) at opposite angles = conjunction
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 2.4, true);
    model.epochAngle1Property.value = 0;
    model.epochAngle2Property.value = Math.PI; // opposite side
    model.setTime(0);
    const elong = model.elongationDegProperty.value;
    expect(Math.abs(elong)).toBeLessThan(1);
  });

  it("inferior conjunction (outer obs, inner target, same angle) => elongation ~0 deg", () => {
    // a1=2.4 (outer observer), a2=0.5 (inner target), both at same angle
    model.setSemimajorAxis(2, 0.5, true); // change a2 first to avoid conflict
    model.setSemimajorAxis(1, 2.4, true);
    model.epochAngle1Property.value = 0;
    model.epochAngle2Property.value = 0; // both at same angle => inferior conjunction
    model.setTime(0);
    const elong = model.elongationDegProperty.value;
    expect(Math.abs(elong)).toBeLessThan(1);
  });

  // Observer at (1, 0) AU, so the Sun is seen at longitude 180° and a target at
  // (0, ±2.4) AU is 67.4° from it. East is toward increasing longitude.
  it("a target at lower longitude than the Sun is west of it", () => {
    model.epochAngle2Property.value = Math.PI / 2;
    expect(model.elongationDegProperty.value).toBeCloseTo((Math.atan2(2.4, 1) * 180) / Math.PI, 6);
    expect(model.elongationLabelProperty.value).toBe("W");
  });

  it("a target at higher longitude than the Sun is east of it", () => {
    model.epochAngle2Property.value = (3 * Math.PI) / 2;
    expect(model.elongationDegProperty.value).toBeCloseTo((-Math.atan2(2.4, 1) * 180) / Math.PI, 6);
    expect(model.elongationLabelProperty.value).toBe("E");
  });

  // Synodic period

  it("Earth + Mars synodic period matches formula", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 1.52, true);
    const p1 = 1.0 ** 1.5;
    const p2 = 1.52 ** 1.5;
    const expected = 1 / (1 / p1 - 1 / p2);
    expect(model.synodicPeriodProperty.value).toBeCloseTo(expected, 3);
  });

  // Event times list

  it("eventTimesList[0] = 0", () => {
    expect(model.eventTimesListProperty.value[0]).toBe(0);
  });

  it("eventTimesList[2] = synodicPeriod/2", () => {
    const T = model.synodicPeriodProperty.value;
    expect(model.eventTimesListProperty.value[2]).toBeCloseTo(T / 2, 5);
  });

  it("eventTimesList[1] + eventTimesList[3] = synodicPeriod", () => {
    const T = model.synodicPeriodProperty.value;
    const times = model.eventTimesListProperty.value;
    expect(times[1] + times[3]).toBeCloseTo(T, 5);
  });

  // Guard equal axes

  it("setSemimajorAxis returns false when equal to other axis", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 2.4, true);
    const result = model.setSemimajorAxis(1, 2.4, true); // same as axis 2
    expect(result).toBe(false);
    expect(model.semimajorAxis1Property.value).toBeCloseTo(1.0, 5);
  });

  // setSemimajorAxis preserves angle

  it("setSemimajorAxis keepEpoch=false preserves current angle", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.epochAngle1Property.value = 0;
    model.setTime(0.25);
    const angleBefore = model.angle1Property.value;
    model.setSemimajorAxis(1, 2.0, false);
    const angleAfter = model.angle1Property.value;
    expect(Math.abs(angleBefore - angleAfter)).toBeLessThan(0.01);
  });

  // Giant outer planet

  it("a=10 AU synodic period is finite and positive", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 10.0, true);
    expect(Number.isFinite(model.synodicPeriodProperty.value)).toBe(true);
    expect(model.synodicPeriodProperty.value).toBeGreaterThan(0);
  });

  // reset()

  it("reset() restores defaults", () => {
    model.setSemimajorAxis(2, 5.2, true);
    model.setTime(10);
    model.reset();
    expect(model.semimajorAxis1Property.value).toBeCloseTo(1.0, 5);
    expect(model.semimajorAxis2Property.value).toBeCloseTo(2.4, 5);
    expect(model.timeProperty.value).toBeCloseTo(0, 5);
  });

  // resetTime()

  it("resetTime() sets time to 0 and clears epoch angles", () => {
    model.setTime(5);
    model.epochAngle1Property.value = 1.5;
    model.epochAngle2Property.value = 2.0;
    model.resetTime();
    expect(model.timeProperty.value).toBeCloseTo(0, 5);
    expect(model.epochAngle1Property.value).toBeCloseTo(0, 5);
    expect(model.epochAngle2Property.value).toBeCloseTo(0, 5);
  });

  // EventAction enum

  it("default eventAction is RUN", () => {
    expect(model.eventActionProperty.value).toBe(EventAction.RUN);
  });

  // Event names for inner observer

  it("inner observer (a1 < a2): event[0] = opposition", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 2.4, true);
    const names = model.eventNamesProperty.value;
    expect(names[0]).toBe("opposition");
    expect(names[2]).toBe("conjunction");
  });

  // Event names for outer observer

  it("outer observer (a1 > a2): event[0] = inferior conjunction", () => {
    // Must change a2 first to avoid conflict with initial a2=2.4
    model.setSemimajorAxis(2, 0.5, true); // now a2=0.5
    model.setSemimajorAxis(1, 2.4, true); // now a1=2.4 > a2=0.5
    const names = model.eventNamesProperty.value;
    expect(names[0]).toBe("inferiorConjunction");
    expect(names[2]).toBe("superiorConjunction");
  });

  it("rejects equal semimajor axes and leaves periods consistent", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 2.4, true);
    const p1Before = model.period1Property.value;
    const p2Before = model.period2Property.value;
    expect(model.setSemimajorAxis(1, 2.4, true)).toBe(false);
    expect(model.semimajorAxis1Property.value).toBeCloseTo(1.0, 8);
    expect(model.period1Property.value).toBeCloseTo(p1Before, 8);
    expect(model.period2Property.value).toBeCloseTo(p2Before, 8);
  });

  it("slewToEvent locks onto the target cycle and event", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 2.4, true);
    model.setTime(0);
    model.slewToEvent(1, 0);
    // Advance past the slew duration
    for (let i = 0; i < 40; i++) {
      model.step(0.05);
    }
    expect(model.lockedOnEventProperty.value).toBe(true);
    expect(model.lockedEventIndexProperty.value).toBe(0);
    expect(model.currentCycleNumberProperty.value).toBe(1);
  });

  it("setTimeFromTimelineDrag snaps within time threshold", () => {
    model.setSemimajorAxis(1, 1.0, true);
    model.setSemimajorAxis(2, 2.4, true);
    model.setTime(0);
    const synodic = model.synodicPeriodProperty.value;
    const nearOpposition = 0.01; // years from t=0 opposition
    model.setTimeFromTimelineDrag(nearOpposition, true, 0.05);
    expect(model.lockedOnEventProperty.value).toBe(true);
    expect(model.lockedEventIndexProperty.value).toBe(0);
    expect(model.timeProperty.value).toBeCloseTo(0, 5);
    // Far from events: no snap
    model.setTimeFromTimelineDrag(synodic * 0.25, true, 0.001);
    expect(model.lockedOnEventProperty.value).toBe(false);
  });
});

it("stops on an event reached exactly at the frame boundary", () => {
  const model = new ConfigurationsModel();
  const eventTime = model.eventTimesListProperty.value[1];
  model.setTime(eventTime - 0.01);
  model.eventActionProperty.value = EventAction.STOP;
  model.timer.isPlayingProperty.value = true;
  model.step(0.01 * 2 * Math.PI);
  expect(model.timer.isPlayingProperty.value).toBe(false);
  expect(model.lockedEventIndexProperty.value).toBe(1);
});

it("advances one frame while paused when requested by the step button", () => {
  const model = new ConfigurationsModel();
  model.step(1 / 60, true);
  expect(model.timeProperty.value).toBeGreaterThan(0);
  expect(model.timer.isPlayingProperty.value).toBe(false);
});

it("animationRateProperty defaults to 1 and resets", () => {
  const model = new ConfigurationsModel();
  expect(model.animationRateProperty.value).toBe(1);
  model.animationRateProperty.value = 2.5;
  model.reset();
  expect(model.animationRateProperty.value).toBe(1);
});

it("stepping both model and view advances elapsed time once per frame", () => {
  const model = new ConfigurationsModel();
  const view = new ConfigurationsScreenView(model, new SolarSystemModelsPreferencesModel(), { tandem: Tandem.OPT_OUT });
  model.timer.isPlayingProperty.value = true;

  const dt = 0.25;
  model.step(dt);
  view.step(dt);

  const innerPeriod = Math.min(model.period1Property.value, model.period2Property.value);
  const expectedYears = (dt * model.animationRateProperty.value * innerPeriod) / (2 * Math.PI);
  expect(model.timeProperty.value).toBeCloseTo(expectedYears, 8);
});

describe("ConfigurationsModel axis changes", () => {
  const SATURN = PRESET_KEYS.indexOf("saturn");
  const MARS = PRESET_KEYS.indexOf("mars");
  const EARTH = PRESET_KEYS.indexOf("earth");

  function createWithView(): ConfigurationsModel {
    const model = new ConfigurationsModel();
    new ConfigurationsScreenView(model, new SolarSystemModelsPreferencesModel(), { tandem: Tandem.OPT_OUT });
    return model;
  }

  it("choosing a preset at t ≠ 0 leaves both planets where they are", () => {
    const model = createWithView();
    model.setTime(0.8);
    const angle1 = model.angle1Property.value;
    const angle2 = model.angle2Property.value;

    model.preset2IndexProperty.value = MARS;
    expect(model.semimajorAxis2Property.value).toBe(PLANET_PRESETS.mars);
    expect(model.period2Property.value).toBeCloseTo(PLANET_PRESETS.mars ** 1.5, 10);
    expect(model.angle2Property.value).toBeCloseTo(angle2, 8);

    model.preset1IndexProperty.value = SATURN;
    expect(model.angle1Property.value).toBeCloseTo(angle1, 8);
    expect(model.timeProperty.value).toBe(0.8);
  });

  it("writing an axis directly, as a slider does, keeps the planet's angle and updates its period", () => {
    const model = new ConfigurationsModel();
    model.setTime(0.8);
    const angle2 = model.angle2Property.value;
    model.semimajorAxis2Property.value = 1.52;
    expect(model.angle2Property.value).toBeCloseTo(angle2, 8);
    expect(model.period2Property.value).toBeCloseTo(1.52 ** 1.5, 10);
    expect(model.preset2IndexProperty.value).toBe(MARS);
  });

  it("changing an axis while locked on a conjunction does not move time by a cycle", () => {
    const model = new ConfigurationsModel();
    model.setTimeByCycleAndEventNumbers(0, 2);
    const time = model.timeProperty.value;
    const angle1 = model.angle1Property.value;
    model.setSemimajorAxis(2, 5.2);
    expect(model.timeProperty.value).toBeCloseTo(time, 8);
    expect(model.angle1Property.value).toBeCloseTo(angle1, 8);
    expect(model.currentConfigurationProperty.value).toBe("conjunction");
  });

  it("Reset All restores both orbits from Mars observing Earth", async () => {
    const model = createWithView();
    model.preset1IndexProperty.value = MARS;
    model.preset2IndexProperty.value = EARTH;
    model.setTime(3);
    expect(model.semimajorAxis1Property.value).toBe(PLANET_PRESETS.mars);
    expect(model.semimajorAxis2Property.value).toBe(PLANET_PRESETS.earth);

    model.reset();
    await Promise.resolve();
    expect(model.semimajorAxis1Property.value).toBe(1);
    expect(model.semimajorAxis2Property.value).toBe(2.4);
    expect(model.synodicPeriodProperty.value).toBeCloseTo(1 / (1 - 2.4 ** -1.5), 10);
    expect(model.angle1Property.value).toBe(0);
    expect(model.angle2Property.value).toBe(0);
  });

  it("a slider that lands on the other orbit moves just past it, keeping the planet's angle", async () => {
    const model = new ConfigurationsModel();
    model.setTime(0.8);
    const angle1 = model.angle1Property.value;
    model.semimajorAxis1Property.value = 2.4;
    await Promise.resolve();
    expect(model.semimajorAxis1Property.value).toBeCloseTo(2.41, 10);
    expect(model.period1Property.value).toBeCloseTo(2.41 ** 1.5, 10);
    expect(model.angle1Property.value).toBeCloseTo(angle1, 8);
  });

  it("a slider that collides at the end of its range moves back inside it", async () => {
    const model = new ConfigurationsModel();
    model.setSemimajorAxis(2, 10);
    model.semimajorAxis1Property.value = 10;
    await Promise.resolve();
    expect(model.semimajorAxis1Property.value).toBeCloseTo(9.99, 10);
  });

  it("choosing the preset the other planet is on is rejected", async () => {
    const model = createWithView();
    model.preset2IndexProperty.value = EARTH;
    await Promise.resolve();
    expect(model.preset2IndexProperty.value).toBe(-1);
    expect(model.semimajorAxis2Property.value).toBe(2.4);
  });
});

describe("ConfigurationsModel keyboard steps", () => {
  for (const id of [1, 2] as const) {
    for (const step of [0.05, 0.01, -0.05, -0.01]) {
      it(`planet ${id} leaves an event with a ${step} rad step, then stops on the next one`, () => {
        const model = new ConfigurationsModel();
        const period = id === 1 ? model.period1Property.value : model.period2Property.value;
        model.setTimeByCycleAndEventNumbers(0, 0);

        model.stepTimeByPlanetAngle(id, step, true);
        expect(model.lockedOnEventProperty.value).toBe(false);
        expect(model.timeProperty.value).toBeCloseTo((step * period) / (2 * Math.PI), 10);

        for (let i = 0; i < 2000 && !model.lockedOnEventProperty.value; i++) {
          model.stepTimeByPlanetAngle(id, step, true);
        }
        const [, firstQuadrature, , secondQuadrature] = model.eventTimesListProperty.value;
        const forward = step > 0;
        expect(model.lockedEventIndexProperty.value).toBe(forward ? 1 : 3);
        expect(model.timeProperty.value).toBeCloseTo(
          forward ? firstQuadrature : secondQuadrature - model.synodicPeriodProperty.value,
          10,
        );
      });
    }
  }

  it("does not stop on events with snapping off", () => {
    const model = new ConfigurationsModel();
    model.setTime(-0.001);
    model.stepTimeByPlanetAngle(1, 0.05, false);
    expect(model.lockedOnEventProperty.value).toBe(false);
    expect(model.timeProperty.value).toBeCloseTo(0.05 / (2 * Math.PI) - 0.001, 10);
  });
});

describe("ConfigurationsModel time controls", () => {
  function playToFirstEvent(): ConfigurationsModel {
    const model = new ConfigurationsModel();
    model.eventActionProperty.value = EventAction.PAUSE;
    model.setTime(model.eventTimesListProperty.value[1] - 0.001);
    model.timer.isPlayingProperty.value = true;
    model.step(0.1);
    expect(model.countdownRemainingProperty.value).toBeGreaterThan(0);
    return model;
  }

  it("resetTime() also clears a zeroed counter", () => {
    const model = new ConfigurationsModel();
    model.setTime(5);
    model.zeroTimelineCounter();
    model.resetTime();
    expect(model.timeProperty.value + model.timelineTimeOffsetProperty.value).toBe(0);
  });

  it("a drag during a slew is not overwritten by it", () => {
    const model = new ConfigurationsModel();
    model.slewToEvent(0, 2);
    model.step(0.1);
    model.freezeAnimation();
    model.setTimeFromTimelineDrag(-0.3, false, 0);
    model.step(0.1);
    model.step(1);
    expect(model.timeProperty.value).toBe(-0.3);
  });

  it("Play during the pause at an event continues at once", () => {
    const model = playToFirstEvent();
    const time = model.timeProperty.value;
    model.timer.isPlayingProperty.value = true;
    expect(model.countdownRemainingProperty.value).toBe(0);
    model.step(0.1);
    expect(model.timeProperty.value).toBeGreaterThan(time);
  });

  it("canceling the pause at an event leaves the sim paused", () => {
    const model = playToFirstEvent();
    const time = model.timeProperty.value;
    model.cancelCountdown();
    model.step(10);
    expect(model.timer.isPlayingProperty.value).toBe(false);
    expect(model.timeProperty.value).toBe(time);
  });
});
