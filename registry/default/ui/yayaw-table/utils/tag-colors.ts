/** Colors "Manage tags" offers; hosts may also store any CSS color. */
export const TAG_COLOR_NAMES = [
  "gray",
  "brown",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "red",
] as const;

export type TagColorName = (typeof TAG_COLOR_NAMES)[number];

/**
 * Each palette color is a theme token (`--yayaw-tag-blue`…), so a theme
 * recolors every tag, option and Kanban lane; the hex is the fallback.
 */
const TAG_COLOR_FALLBACKS: Record<TagColorName, string> = {
  gray: "#71717a",
  brown: "#92400e",
  orange: "#ea580c",
  yellow: "#ca8a04",
  green: "#16a34a",
  blue: "#2563eb",
  purple: "#9333ea",
  pink: "#db2777",
  red: "#dc2626",
};

/** The theme token of a palette color, e.g. `var(--yayaw-tag-blue, #2563eb)`. */
export const tagPaletteColor = (name: TagColorName): string =>
  `var(--yayaw-tag-${name}, ${TAG_COLOR_FALLBACKS[name]})`;

/** Palette colors automatic tags take (gray stays for "no value"). */
const AUTOMATIC_TAG_COLORS = TAG_COLOR_NAMES.filter((name) => name !== "gray");

const valueHash = (value: string): number => {
  let hash = 5381;
  for (const character of value.trim().toLowerCase()) {
    hash = (hash * 33 + character.charCodeAt(0)) % 1_000_000_007;
  }
  return hash;
};

/**
 * The palette color a value takes when it has none of its own: stable across
 * sessions and the same in React and Vue.
 */
export const automaticTagColorName = (value: string): TagColorName =>
  AUTOMATIC_TAG_COLORS[valueHash(value) % AUTOMATIC_TAG_COLORS.length] ??
  "blue";

const AUTOMATIC_HUES = [
  217, 142, 38, 0, 271, 330, 239, 189, 160, 25, 173, 258, 350, 84, 292, 199,
];

/**
 * A hue for drawings that cannot read theme tokens (chart series and map
 * markers need a concrete color).
 */
export const automaticTagHue = (value: string): number =>
  AUTOMATIC_HUES[valueHash(value) % AUTOMATIC_HUES.length] ?? 217;

const CSS_COLOR =
  /^(?:#[\da-f]{3,8}|[a-z]+|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([\d\s.,%/+a-z-]*\)|var\(--[\w-]+\))$/i;

export const isTagColorName = (value: unknown): value is TagColorName =>
  typeof value === "string" &&
  (TAG_COLOR_NAMES as readonly string[]).includes(value);

/**
 * The CSS color of a tag's `color`: a palette name, or a CSS color (hex,
 * functional notation, keyword, `var(--…)`); undefined for anything else.
 */
export function tagColorValue(color: unknown): string | undefined {
  if (typeof color !== "string") {
    return;
  }
  const value = color.trim();
  if (isTagColorName(value)) {
    return tagPaletteColor(value);
  }
  return CSS_COLOR.test(value) ? value : undefined;
}

/**
 * Stored values, never translated labels, determine automatic colors: a
 * palette color of the theme picked from the value. A tag's
 * own `color` (an option's or a catalog tag's) wins over `map` and the
 * automatic hue.
 */
export function tagAppearance(
  value: string,
  coloredTags = true,
  map?: Record<string, string>,
  color?: string
): {
  colored: boolean;
  className?: string;
  style?: Record<string, string>;
} {
  if (!coloredTags) {
    return { colored: false };
  }
  const tinted = tagColorValue(color);
  if (tinted) {
    return {
      colored: true,
      className: "yayaw-tag-tinted",
      style: { "--yayaw-tag-color": tinted },
    };
  }
  const normalized = value.trim().toLowerCase();
  const className = map?.[value] ?? map?.[normalized];
  if (className) {
    return { colored: true, className };
  }
  return {
    colored: true,
    className: "yayaw-tag-tinted",
    style: {
      "--yayaw-tag-color": tagPaletteColor(automaticTagColorName(value)),
    },
  };
}

/**
 * A solid color for a tag's swatch (filter dots, the color picker, Kanban
 * lanes): its own color, else its automatic palette color; undefined when
 * tags are not colored.
 */
export function tagSwatchColor(
  value: string,
  coloredTags = true,
  color?: string
): string | undefined {
  if (!coloredTags) {
    return;
  }
  const tinted = tagColorValue(color);
  if (tinted) {
    return tinted;
  }
  return tagPaletteColor(automaticTagColorName(value));
}
