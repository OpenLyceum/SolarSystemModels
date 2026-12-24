import { Multilink } from "scenerystack/axon";
import { roundSymmetric, toFixed } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { StringUtils } from "scenerystack/phetcommon";
import { Node, Path, PressListener, Rectangle, RichDragListener, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { Tandem } from "scenerystack/tandem";
import { StringManager } from "../../i18n/StringManager.js";
import SolarSystemModelsColors from "../../SolarSystemModelsColors.js";
import { CONFIGURATIONS_TIMELINE_HEIGHT, CONFIGURATIONS_TIMELINE_WIDTH } from "../../SolarSystemModelsConstants.js";
import type { ConfigurationsModel } from "../model/ConfigurationsModel.js";
import type { EventNameKey } from "../model/EventNameKey.js";
import { eventNameLabel } from "./eventNameLabel.js";

const W = CONFIGURATIONS_TIMELINE_WIDTH;
const H = CONFIGURATIONS_TIMELINE_HEIGHT;
const CYCLE_HEIGHT_PX = 150;
const MIN_UNIT_PX = 20;
const EVENTS_PER_CYCLE = 4;
/** Cycles drawn on each side of the current one. */
const NEIGHBOR_CYCLES = 3;
const HOTSPOT_COUNT = (2 * NEIGHBOR_CYCLES + 1) * EVENTS_PER_CYCLE;
/** Flash Timeline.as snapDistance (px); timeThreshold = snapDistance / scale. */
const TIMELINE_SNAP_DISTANCE_PX = 1;

/**
 * Compute a "nice" unit time for the year-axis (1, 2, 5, 10, 20, 50, …).
 * Matches the AS algorithm: power of 10, then divide by 4 or 2 if it fits.
 */
function niceUnitTime(unitTimeMin: number): { unitTime: number; decimals: number } {
  const exp = Math.ceil(Math.log(unitTimeMin) / Math.LN10);
  let unitTime = 10 ** exp;
  let decimals = -exp;
  if (unitTime / 4 > unitTimeMin) {
    unitTime /= 4;
    decimals += 2;
  } else if (unitTime / 2 > unitTimeMin) {
    unitTime /= 2;
    decimals += 1;
  }
  return { unitTime, decimals };
}

export class ConfigurationsTimeline extends Node {
  public constructor(model: ConfigurationsModel) {
    super({
      // Tick labels and event names scroll past the edges; keep them inside the box.
      clipArea: Shape.rect(0, 0, W, H),
    });

    const s = StringManager.getInstance().getConfigurationsStrings();
    const a11y = StringManager.getInstance().getConfigurationsA11yStrings();

    const bg = new Rectangle(0, 0, W, H, {
      fill: SolarSystemModelsColors.timelineBackgroundColorProperty,
      stroke: SolarSystemModelsColors.timelineBorderColorProperty,
      lineWidth: 1,
    });
    this.addChild(bg);

    // Year-axis grid lines
    const axisLayer = new Path(null, {
      lineWidth: 1,
      stroke: SolarSystemModelsColors.timelineAxisColorProperty,
    });
    this.addChild(axisLayer);

    // Event marks
    const eventLayer = new Path(null, {
      stroke: SolarSystemModelsColors.timelineEventColorProperty,
      lineWidth: 1,
    });
    this.addChild(eventLayer);

    // Selected-event highlight bar
    const selectedEventBg = new Rectangle(0, 0, W, 14, {
      fill: SolarSystemModelsColors.timelineSelectedHighlightColorProperty,
      visible: false,
      cornerRadius: 2,
    });
    this.addChild(selectedEventBg);

    // Cursor line (center = current time)
    const cursorLine = new Path(new Shape().moveTo(0, H / 2).lineTo(W, H / 2), {
      stroke: SolarSystemModelsColors.timelineCursorColorProperty,
      lineWidth: 1.5,
    });
    this.addChild(cursorLine);

    // Past / Future labels
    const pastLabel = new Text(s.timelinePastStringProperty, {
      font: new PhetFont({ size: 9, weight: "bold" }),
      fill: SolarSystemModelsColors.timelineDirectionLabelColorProperty,
    });
    pastLabel.right = W - 4;
    pastLabel.bottom = H / 2 - 3;
    this.addChild(pastLabel);

    const futureLabel = new Text(s.timelineFutureStringProperty, {
      font: new PhetFont({ size: 9, weight: "bold" }),
      fill: SolarSystemModelsColors.timelineDirectionLabelColorProperty,
    });
    futureLabel.right = W - 4;
    futureLabel.top = H / 2 + 3;
    this.addChild(futureLabel);

    // Event-name label pool
    const labelPool: Text[] = [];
    for (let i = 0; i < 20; i++) {
      const t = new Text("", {
        font: new PhetFont(9),
        fill: SolarSystemModelsColors.timelineEventNameLabelColorProperty,
        maxWidth: W * 0.4 - 4,
      });
      t.visible = false;
      labelPool.push(t);
      this.addChild(t);
    }

    // Year tick-label pool
    const tickPool: Text[] = [];
    for (let i = 0; i < 16; i++) {
      const t = new Text("", {
        font: new PhetFont(8),
        fill: SolarSystemModelsColors.timelineTickLabelColorProperty,
      });
      t.visible = false;
      tickPool.push(t);
      this.addChild(t);
    }

    // Selected event name text
    const selectedEventText = new Text("", {
      font: new PhetFont({ size: 10, weight: "bold" }),
      fill: SolarSystemModelsColors.textColorProperty,
      maxWidth: W * 0.35,
    });
    selectedEventText.visible = false;
    this.addChild(selectedEventText);

    // Hotspot pool for clickable events: one per mark that can be drawn (7 cycles × 4 events).
    // The slot follows from the cycle and event, so a button keeps standing for the same event
    // while it scrolls. It is reused, and renamed, only after its event has left the timeline.
    const hotspotLayer = new Node();
    this.addChild(hotspotLayer);
    const hotspotPool: { node: Rectangle; cycle: number; event: number }[] = [];
    for (let i = 0; i < HOTSPOT_COUNT; i++) {
      const hotspot = {
        node: new Rectangle(0, -6, W * 0.4, 12, {
          fill: "rgba(0,0,0,0)",
          cursor: "pointer",
          tagName: "button",
          visible: false,
        }),
        cycle: 0,
        event: 0,
      };
      hotspot.node.addInputListener(
        new PressListener({
          press: () => model.slewToEvent(hotspot.cycle, hotspot.event),
        }),
      );
      hotspotPool.push(hotspot);
      hotspotLayer.addChild(hotspot.node);
    }

    /** Pool index of the hotspot that stands for an event. */
    const hotspotIndex = (cycle: number, event: number): number =>
      (((cycle * EVENTS_PER_CYCLE + event) % HOTSPOT_COUNT) + HOTSPOT_COUNT) % HOTSPOT_COUNT;

    // Tab order runs from the earliest event to the latest.
    model.currentCycleNumberProperty.link((currentCycle) => {
      const first = hotspotIndex(currentCycle - NEIGHBOR_CYCLES, 0);
      hotspotLayer.pdomOrder = [...hotspotPool.slice(first), ...hotspotPool.slice(0, first)].map(({ node }) => node);
    });

    const drawAxisGrid = (time: number, scale: number): void => {
      const unitTimeMin = MIN_UNIT_PX / scale;
      const { unitTime, decimals } = niceUnitTime(unitTimeMin);
      const tickSpacingPx = unitTime * scale;
      const halfRangeTicks = Math.ceil(H / 2 / tickSpacingPx) + 1;
      const axisShape = new Shape();
      let tickIdx = 0;
      const baseTick = roundSymmetric(time / unitTime) * unitTime;

      for (let tk = -halfRangeTicks; tk <= halfRangeTicks; tk++) {
        const tickTime = baseTick + tk * unitTime;
        // Later times are drawn lower: Past is above the cursor line, Future below it.
        const y = H / 2 + (tickTime - time) * scale;
        if (y < -10 || y > H + 10) {
          continue;
        }
        axisShape.moveTo(0, y).lineTo(W, y);
        const tickLabel = tickPool[tickIdx];
        if (tickLabel !== undefined) {
          const lbl = decimals <= 0 ? String(roundSymmetric(tickTime)) : toFixed(tickTime, decimals);
          tickLabel.string = StringUtils.fillIn(s.yearsValuePatternStringProperty.value, { value: lbl });
          tickLabel.right = W - 2;
          tickLabel.centerY = y;
          tickLabel.visible = true;
          tickIdx++;
        }
      }
      for (let i = tickIdx; i < tickPool.length; i++) {
        const lbl = tickPool[i];
        if (lbl !== undefined) {
          lbl.visible = false;
        }
      }
      axisLayer.shape = axisShape;
    };

    let labelIdx = 0;
    const drawEventMark = (
      shape: Shape,
      y: number,
      cycle: number,
      e: number,
      t: number,
      eventNames: readonly EventNameKey[],
      time: number,
      synodic: number,
    ): void => {
      const key = eventNames[e];
      const name = key !== undefined ? eventNameLabel(key) : "";
      shape.moveTo(0, y).lineTo(W * 0.4, y);
      const lbl = labelPool[labelIdx];
      if (lbl !== undefined) {
        lbl.string = name;
        lbl.left = W * 0.42;
        lbl.centerY = y;
        lbl.visible = true;
        labelIdx++;
      }
      const hotspot = hotspotPool[hotspotIndex(cycle, e)];
      if (hotspot !== undefined) {
        hotspot.node.y = y;
        hotspot.cycle = cycle;
        hotspot.event = e;
        hotspot.node.accessibleName = StringUtils.fillIn(a11y.controls.timelineEventPatternStringProperty.value, {
          event: name,
          time: toFixed(t, 2),
        });
        hotspot.node.visible = true;
      }
      if (
        model.lockedOnEventProperty.value &&
        model.lockedEventIndexProperty.value === e &&
        Math.abs(t - time) < synodic * 0.01
      ) {
        selectedEventBg.centerY = y - 1;
        selectedEventBg.visible = true;
      }
    };
    const drawEventMarks = (
      time_: number,
      scale: number,
      cycleOffset: number,
      currentCycle: number,
      synodic: number,
      eventTimes: readonly number[],
      eventNames: readonly EventNameKey[],
    ): void => {
      const shape = new Shape();
      labelIdx = 0;

      for (let dc = -NEIGHBOR_CYCLES; dc <= NEIGHBOR_CYCLES; dc++) {
        const cycle = currentCycle + dc;
        for (let e = 0; e < EVENTS_PER_CYCLE; e++) {
          const t = cycleOffset + cycle * synodic + (eventTimes[e] ?? 0);
          const y = H / 2 + (t - time_) * scale;
          if (y < -20 || y > H + 20) {
            const hidden = hotspotPool[hotspotIndex(cycle, e)];
            if (hidden !== undefined) {
              hidden.node.visible = false;
            }
            continue;
          }
          drawEventMark(shape, y, cycle, e, t, eventNames, time_, synodic);
        }
      }

      for (let i = labelIdx; i < labelPool.length; i++) {
        const lbl = labelPool[i];
        if (lbl !== undefined) {
          lbl.visible = false;
        }
      }
      eventLayer.shape = shape;
    };

    const updateSelectedEventLabel = (eventNames: readonly EventNameKey[]): void => {
      if (model.lockedOnEventProperty.value && model.lockedEventIndexProperty.value >= 0) {
        const key = eventNames[model.lockedEventIndexProperty.value];
        selectedEventText.string = key !== undefined ? eventNameLabel(key) : "";
        selectedEventText.left = W * 0.42;
        selectedEventText.top = 2;
        selectedEventText.visible = true;
      } else {
        selectedEventBg.visible = false;
        selectedEventText.visible = false;
      }
    };

    const update = () => {
      const synodic = model.synodicPeriodProperty.value;
      if (synodic <= 0) {
        return;
      }
      const scale = CYCLE_HEIGHT_PX / synodic;
      const time = model.timeProperty.value;
      const cycleOffset = model.cycleOffsetProperty.value;
      const eventTimes = model.eventTimesListProperty.value;
      const eventNames = model.eventNamesProperty.value;
      const currentCycle = model.currentCycleNumberProperty.value;

      drawAxisGrid(time, scale);
      drawEventMarks(time, scale, cycleOffset, currentCycle, synodic, eventTimes, eventNames);
      updateSelectedEventLabel(eventNames);
    };

    Multilink.multilink(
      [
        model.synodicPeriodProperty,
        model.eventTimesListProperty,
        model.eventNamesProperty,
        model.timeProperty,
        model.currentCycleNumberProperty,
        model.lockedOnEventProperty,
        model.lockedEventIndexProperty,
        s.yearsValuePatternStringProperty,
        // Also covers the event names: a locale change updates them before this string.
        a11y.controls.timelineEventPatternStringProperty,
      ] as const,
      update,
    );

    // ── Drag-to-scrub with freeze/thaw + optional snap ──────────────────────
    let initY = 0;
    let initTime = 0;
    let wasPlaying = false;

    const beginTimelineDrag = (): void => {
      initTime = model.timeProperty.value;
      wasPlaying = model.timer.isPlayingProperty.value;
      model.freezeAnimation();
      model.timer.isPlayingProperty.value = false;
    };
    const applyTimelineDeltaY = (deltaY: number): void => {
      const synodic = model.synodicPeriodProperty.value;
      const scale = CYCLE_HEIGHT_PX / synodic;
      const newTime = initTime + deltaY / scale;
      model.setTimeFromTimelineDrag(newTime, model.snapToEventsProperty.value, TIMELINE_SNAP_DISTANCE_PX / scale);
    };
    bg.addInputListener(
      new RichDragListener({
        tandem: Tandem.OPT_OUT,
        dragListenerOptions: {
          press: (_event, listener) => {
            initY = listener.parentPoint.y;
            beginTimelineDrag();
          },
          drag: (_event, listener) => {
            applyTimelineDeltaY(initY - listener.parentPoint.y);
          },
          release: () => {
            model.thawAnimation(wasPlaying);
          },
        },
        keyboardDragListenerOptions: {
          keyboardDragDirection: "upDown",
          dragDelta: 12,
          shiftDragDelta: 3,
          start: beginTimelineDrag,
          drag: (_event, listener) => {
            applyTimelineDeltaY(-listener.modelDelta.y);
            initTime = model.timeProperty.value;
          },
          end: () => {
            model.thawAnimation(wasPlaying);
          },
        },
      }),
    );
    // The keyboard half of the drag lives on bg, so bg (not this container) is the
    // named focus stop — a listener on a descendant of the focused node never fires.
    bg.tagName = "div";
    bg.focusable = true;
    bg.accessibleName = a11y.controls.timelineScrollStringProperty;
  }
}
