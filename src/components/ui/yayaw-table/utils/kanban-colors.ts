/**
 * Kanban lane colors, as in Notion: each lane takes the color of its value
 * (the option's color, else its automatic palette color) and tints its
 * background, its title and its count. Every color is a theme token
 * (`--yayaw-tag-blue`…), so a theme recolors the board. Pure and shared by the
 * React and Vue editions (synced to Vue); the look lives in
 * `kanban-colors.css`.
 */
import {
  isTagColorName,
  tagColorValue,
  tagPaletteColor,
  tagSwatchColor,
} from "./tag-colors";

export interface KanbanLaneColorInput {
  /** Stored lane value (`groupValueKey`); empty text is the lane without a value. */
  value: string;
  /** The grouping column: its `options` give lanes their colors. */
  column?: object;
  /** `kanban.laneColors`: false draws every lane neutral. Defaults to true. */
  laneColors?: boolean;
  /** A palette color chosen for this lane (`kanban.lanes[column].colors`). */
  chosen?: string;
  /** A color set by the host for this lane (`kanban.groups[].color`). */
  configured?: string;
}

const optionKey = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value);

function optionColor(options: unknown, value: string): string | undefined {
  if (!Array.isArray(options)) {
    return;
  }
  for (const option of options) {
    if (
      option &&
      typeof option === "object" &&
      optionKey((option as { value?: unknown }).value) === value
    ) {
      const color = (option as { color?: unknown }).color;
      return typeof color === "string" ? color : undefined;
    }
  }
}

/**
 * The CSS color of one lane, or undefined for a neutral lane. A chosen color
 * wins, then the host's, then the option's, then an automatic one; the lane
 * without a value is gray. Lane colors do not follow `coloredTags`, which
 * only concerns tags: `laneColors: false` turns them off.
 */
export function kanbanLaneColor(
  input: KanbanLaneColorInput
): string | undefined {
  if (input.laneColors === false) {
    return;
  }
  const chosen = isTagColorName(input.chosen)
    ? tagPaletteColor(input.chosen)
    : undefined;
  const own = chosen ?? tagColorValue(input.configured);
  if (own) {
    return own;
  }
  if (input.value === "") {
    return tagPaletteColor("gray");
  }
  return tagSwatchColor(
    input.value,
    true,
    optionColor(
      (input.column as { options?: unknown } | undefined)?.options,
      input.value
    )
  );
}

/** Attributes of a lane: `data-lane-colored` and the color its tints read. */
export function kanbanLaneAttributes(color: string | undefined): {
  "data-lane-colored"?: "";
  style?: Record<string, string>;
} {
  return color
    ? {
        "data-lane-colored": "",
        style: { "--yayaw-kanban-lane-color": color },
      }
    : {};
}
