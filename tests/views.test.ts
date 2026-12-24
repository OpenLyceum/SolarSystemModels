/**
 * View-level regressions that need no browser: timeline direction and event buttons,
 * the zodiac strip's trail, the Key panel and what Reset All restores.
 */

import { Vector2 } from "scenerystack/dot";
import { type Node, Path, Rectangle, Text } from "scenerystack/scenery";
import { describe, expect, it } from "vitest";
import { ConfigurationsModel } from "../src/configurations/model/ConfigurationsModel.js";
import { ConfigurationsTimeline } from "../src/configurations/view/ConfigurationsTimeline.js";
import { StringManager } from "../src/i18n/StringManager.js";
import { PtolemaicModel } from "../src/ptolemaic/model/PtolemaicModel.js";
import { PtolemaicKeyPanel } from "../src/ptolemaic/view/PtolemaicKeyPanel.js";
import { PtolemaicZodiacStrip } from "../src/ptolemaic/view/PtolemaicZodiacStrip.js";
import {
  CONFIGURATIONS_TIMELINE_HEIGHT,
  ZODIAC_STRIP_HEIGHT,
  ZODIAC_STRIP_WIDTH,
} from "../src/SolarSystemModelsConstants.js";

/** Every descendant, in drawing order. */
function descendants(node: Node): Node[] {
  return node.children.flatMap((child) => [child, ...descendants(child)]);
}

function eventButtons(timeline: Node): Node[] {
  return descendants(timeline).filter((node) => node.tagName === "button" && node.visible);
}

function buttonTime(button: Node): number {
  return Number(/(-?[\d.]+) years$/.exec(String(button.accessibleName))?.[1]);
}

describe("ConfigurationsTimeline", () => {
  it("draws earlier events above the cursor line, on the Past side, and later ones below it", () => {
    const model = new ConfigurationsModel();
    const timeline = new ConfigurationsTimeline(model);
    model.setTime(0.3);

    const buttons = eventButtons(timeline);
    const times = buttons.map(buttonTime);
    expect(times.some((time) => time < 0.3)).toBe(true);
    expect(times.some((time) => time > 0.3)).toBe(true);
    for (const button of buttons) {
      expect(Math.sign(button.y - CONFIGURATIONS_TIMELINE_HEIGHT / 2)).toBe(Math.sign(buttonTime(button) - 0.3));
    }
  });

  it("draws the year ticks on the same scale as the events", () => {
    const timeline = new ConfigurationsTimeline(new ConfigurationsModel());
    const ticks = descendants(timeline).filter(
      (node): node is Text => node instanceof Text && node.visible && / yr$/.test(node.string),
    );
    const at = (label: string) => ticks.find((tick) => tick.string === label)?.centerY ?? Number.NaN;
    expect(at("0.25 yr")).toBeGreaterThan(at("0.00 yr"));
    expect(at("-0.25 yr")).toBeLessThan(at("0.00 yr"));
  });

  it("gives each event button its own name, in time order", () => {
    const timeline = new ConfigurationsTimeline(new ConfigurationsModel());
    const names = eventButtons(timeline).map((button) => String(button.accessibleName));
    expect(names).toContain("Go to opposition, 0.00 years");
    expect(names).toContain("Go to conjunction, 0.68 years");
    expect(new Set(names).size).toBe(names.length);

    const layer = descendants(timeline).find((node) => node.pdomOrder !== null);
    const orderedTimes = (layer?.pdomOrder ?? [])
      .filter((node): node is Node => node?.visible === true)
      .map(buttonTime);
    expect(orderedTimes).toEqual([...orderedTimes].sort((a, b) => a - b));
  });

  it("keeps a button on the same event while time moves", () => {
    const model = new ConfigurationsModel();
    const timeline = new ConfigurationsTimeline(model);
    const conjunction = eventButtons(timeline).find((button) => /conjunction/.test(String(button.accessibleName)));
    const name = conjunction?.accessibleName;
    for (let time = 0; time < 1.2; time += 0.05) {
      model.setTime(time);
      expect(conjunction?.visible).toBe(true);
      expect(conjunction?.accessibleName).toBe(name);
    }
  });
});

describe("PtolemaicZodiacStrip trail", () => {
  /** Longitude drawn at strip coordinate x. */
  const longitudeAt = (x: number): number => (-x * 2 * Math.PI) / ZODIAC_STRIP_WIDTH;
  const middle = ZODIAC_STRIP_HEIGHT / 2;

  function trailPaths(strip: Node): Path[] {
    return descendants(strip).filter(
      (node): node is Path => node.constructor === Path && (node as Path).shape !== null,
    );
  }

  it("is drawn over the band and under the markers", () => {
    const strip = new PtolemaicZodiacStrip(new PtolemaicModel());
    strip.updateGhosting([longitudeAt(100), longitudeAt(110)], longitudeAt(110));
    const nodes = descendants(strip);
    const band = nodes.findIndex((node) => node instanceof Rectangle && node.rectWidth === ZODIAC_STRIP_WIDTH);
    const trail = trailPaths(strip).map((path) => nodes.indexOf(path));
    expect(trail.length).toBeGreaterThan(0);
    expect(Math.min(...trail)).toBeGreaterThan(band);
    expect(Math.max(...trail)).toBeLessThan(nodes.findIndex((node) => node instanceof Text));
  });

  for (const { name, from, to } of [
    { name: "left", from: 10, to: ZODIAC_STRIP_WIDTH - 20 },
    { name: "right", from: ZODIAC_STRIP_WIDTH - 20, to: 10 },
  ]) {
    it(`fills only the two ends when the planet leaves by the ${name} edge`, () => {
      const strip = new PtolemaicZodiacStrip(new PtolemaicModel());
      strip.updateGhosting([longitudeAt(from), longitudeAt(to)], longitudeAt(to));
      const shape = trailPaths(strip)[0]?.shape;
      const covers = (x: number) => shape?.containsPoint(new Vector2(x, middle)) ?? false;
      expect(covers(5)).toBe(true);
      expect(covers(ZODIAC_STRIP_WIDTH - 10)).toBe(true);
      for (const x of [20, 150, 300, 450, ZODIAC_STRIP_WIDTH - 30]) {
        expect(covers(x)).toBe(false);
      }
    });
  }
});

describe("PtolemaicKeyPanel", () => {
  it("follows the selected tab without changing the shared strings, and resets", () => {
    const strings = StringManager.getInstance().getPtolemaicStrings();
    const earth = strings.keyEarthInfoStringProperty.value;
    const planet = strings.keyPlanetInfoStringProperty.value;
    const panel = new PtolemaicKeyPanel();
    const paragraph = () => descendants(panel).find((node) => node.accessibleParagraph !== null)?.accessibleParagraph;
    const press = (label: string) => {
      const button = descendants(panel).find((node) => node.accessibleName === label) as unknown as {
        pdomClick: () => void;
      };
      button.pdomClick();
    };

    expect(paragraph()).toBe(earth);
    press(strings.keyPlanetStringProperty.value);
    expect(paragraph()).toBe(planet);
    press(strings.keyEarthStringProperty.value);
    expect(paragraph()).toBe(earth);
    expect(strings.keyEarthInfoStringProperty.value).toBe(earth);

    press(strings.keyPlanetStringProperty.value);
    panel.reset();
    expect(paragraph()).toBe(earth);
  });
});
