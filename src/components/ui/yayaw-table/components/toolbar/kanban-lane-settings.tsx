"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { type CSSProperties, useId } from "react";
import { Button } from "@/src/components/ui/button";
import { Checkbox } from "@/src/components/ui/checkbox";
import "../../utils/kanban-colors.css";
import "../../utils/tag-colors.css";
import {
  type KanbanLaneSettings,
  moveKanbanLane,
  setKanbanLaneColor,
  setKanbanLaneHidden,
} from "../../utils/kanban-lanes";
import {
  isTagColorName,
  TAG_COLOR_NAMES,
  type TagColorName,
} from "../../utils/tag-colors";

export interface KanbanLaneSettingsLabels {
  lanes: string;
  showLane: (lane: string) => string;
  moveLaneUp: (lane: string) => string;
  moveLaneDown: (lane: string) => string;
  resetLanes: string;
}

/** Lane colors in the settings: the switch and a palette color per lane. */
export interface KanbanLaneColorSettings {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  /** The lane's color as the board draws it, for its swatch. */
  colorOf: (lane: string) => string | undefined;
  labels: {
    laneColors: string;
    colorOf: (lane: string) => string;
    automatic: string;
    names: Record<TagColorName, string>;
  };
}

/**
 * Lane order and visibility of the grouping column: a checkbox shows or
 * hides each lane, and move buttons reorder them. At an end, a move stays
 * focusable but inactive, as the view order's moves do.
 */
export function KanbanLaneSettingsEditor({
  colors,
  labels,
  lanes,
  onChange,
  onReset,
  resettable,
  settings,
}: {
  /** Lane colors (`kanban.laneColors`, `lanes[column].colors`). */
  colors?: KanbanLaneColorSettings;
  labels: KanbanLaneSettingsLabels;
  /** Every lane, in the current order, hidden ones included. */
  lanes: { value: string; label: string }[];
  onChange: (settings: KanbanLaneSettings) => void;
  onReset: () => void;
  /** The view changes the lanes: Reset lanes restores the default ones. */
  resettable: boolean;
  settings: KanbanLaneSettings;
}) {
  const id = useId();
  if (lanes.length === 0) {
    return null;
  }
  const values = lanes.map((lane) => lane.value);
  const hidden = new Set(settings.hidden ?? []);
  const move = (value: string, offset: number) =>
    onChange(moveKanbanLane(settings, values, value, offset));
  return (
    <fieldset
      className="grid min-w-0 gap-1 border-t pt-3"
      data-kanban-lane-settings=""
    >
      <legend className="mb-1 font-medium text-sm">{labels.lanes}</legend>
      {colors ? (
        <label
          className="flex min-h-9 cursor-pointer items-center gap-2 px-1 text-sm max-md:min-h-11"
          htmlFor={`${id}-lane-colors`}
        >
          <Checkbox
            checked={colors.enabled}
            className="min-h-0! min-w-0!"
            id={`${id}-lane-colors`}
            onCheckedChange={(checked) =>
              colors.onEnabledChange(checked === true)
            }
          />
          {colors.labels.laneColors}
        </label>
      ) : null}
      <ul className="grid max-h-64 min-w-0 gap-0.5 overflow-y-auto">
        {lanes.map((lane, index) => {
          const controlId = `${id}-lane-${index}`;
          const first = index === 0;
          const last = index === lanes.length - 1;
          return (
            <li
              className="flex min-h-9 min-w-0 items-center gap-2 rounded-md px-1 text-sm hover:bg-accent max-md:min-h-11"
              data-kanban-lane-setting={lane.value}
              key={lane.value}
            >
              <Checkbox
                aria-label={labels.showLane(lane.label)}
                checked={!hidden.has(lane.value)}
                className="min-h-0! min-w-0!"
                id={controlId}
                onCheckedChange={(checked) =>
                  onChange(
                    setKanbanLaneHidden(settings, lane.value, !checked)
                  )
                }
              />
              {colors?.enabled ? (
                <span
                  aria-hidden="true"
                  className="yayaw-tag-swatch"
                  style={
                    {
                      "--yayaw-tag-color":
                        colors.colorOf(lane.value) ??
                        "var(--yayaw-muted-foreground, var(--muted-foreground))",
                    } as CSSProperties
                  }
                />
              ) : null}
              <label
                className="min-w-0 flex-1 cursor-pointer truncate py-1"
                htmlFor={controlId}
              >
                {lane.label}
              </label>
              {colors?.enabled ? (
                <span className="yayaw-kanban-lane-color">
                  <select
                    aria-label={colors.labels.colorOf(lane.label)}
                    onChange={(event) => {
                      const next = event.currentTarget.value;
                      onChange(
                        setKanbanLaneColor(
                          settings,
                          lane.value,
                          isTagColorName(next) ? next : undefined
                        )
                      );
                    }}
                    value={settings.colors?.[lane.value] ?? ""}
                  >
                    <option value="">{colors.labels.automatic}</option>
                    {TAG_COLOR_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {colors.labels.names[name]}
                      </option>
                    ))}
                  </select>
                </span>
              ) : null}
              <Button
                aria-disabled={first || undefined}
                aria-label={labels.moveLaneUp(lane.label)}
                className="size-7 text-muted-foreground aria-disabled:opacity-40"
                onClick={() => {
                  if (!first) {
                    move(lane.value, -1);
                  }
                }}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <ArrowUp aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                aria-disabled={last || undefined}
                aria-label={labels.moveLaneDown(lane.label)}
                className="size-7 text-muted-foreground aria-disabled:opacity-40"
                onClick={() => {
                  if (!last) {
                    move(lane.value, 1);
                  }
                }}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <ArrowDown aria-hidden="true" className="size-3.5" />
              </Button>
            </li>
          );
        })}
      </ul>
      <Button
        className="justify-start font-normal"
        disabled={!resettable}
        onClick={onReset}
        size="sm"
        type="button"
        variant="ghost"
      >
        {labels.resetLanes}
      </Button>
    </fieldset>
  );
}
