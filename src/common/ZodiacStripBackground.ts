import type { TReadOnlyProperty } from "scenerystack/axon";
import { Node, Rectangle, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import SolarSystemModelsColors from "../SolarSystemModelsColors.js";

/**
 * Shared "view from Earth" zodiac strip chrome: background band, 12 evenly
 * spaced sign labels, and dividers between them. Screen-specific overlays
 * (constellation art, sun/planet markers, elongation labels, ...) are added
 * by the caller on top of this Node.
 */
export class ZodiacStripBackground extends Node {
  /** Layer above the opaque band and below the labels and dividers, for a caller's trail. */
  public readonly trailLayer = new Node();

  public constructor(width: number, height: number, signStringProperties: readonly TReadOnlyProperty<string>[]) {
    super();

    const band = new Rectangle(0, 0, width, height, {
      fill: SolarSystemModelsColors.zodiacBandColorProperty,
      stroke: SolarSystemModelsColors.zodiacBorderColorProperty,
      lineWidth: 1,
    });
    this.addChild(band);
    this.addChild(this.trailLayer);

    const segW = width / 12;
    signStringProperties.forEach((signStringProperty, i) => {
      const label = new Text(signStringProperty, {
        font: new PhetFont(9),
        fill: SolarSystemModelsColors.zodiacLabelColorProperty,
        maxWidth: segW - 4,
      });
      label.centerX = (i + 0.5) * segW;
      label.centerY = height * 0.25;
      this.addChild(label);

      if (i > 0) {
        const divider = new Rectangle(i * segW, 0, 1, height, {
          fill: SolarSystemModelsColors.zodiacDividerColorProperty,
        });
        this.addChild(divider);
      }
    });
  }
}
