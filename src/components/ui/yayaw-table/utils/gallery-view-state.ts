/** Serializable gallery preferences shared by both framework registries. */
import { type AvatarOption, normalizeAvatarOption } from "./initials-avatar";

import { viewDisplayLimit, viewLimitOptions } from "./table-contracts";

export interface GalleryDisplayLimits {
  maxProperties?: number;
  mobileMaxProperties?: number;
  maxVisibleGroups?: number;
}

export function galleryPropertyLimit(
  limits: GalleryDisplayLimits,
  mobile: boolean
): number | undefined {
  const desktop = limits.maxProperties || Number.POSITIVE_INFINITY;
  const narrow = mobile
    ? limits.mobileMaxProperties || Number.POSITIVE_INFINITY
    : Number.POSITIVE_INFINITY;
  const limit = Math.min(desktop, narrow);
  return Number.isFinite(limit) ? limit : undefined;
}

export function galleryLimitFields(
  limits: GalleryDisplayLimits,
  locale: string,
  update: (limits: GalleryDisplayLimits) => void
) {
  const french = locale.startsWith("fr");
  return (
    [
      [
        "maxProperties",
        "Fields per card",
        "Champs par carte",
        [0, 3, 5, 8, 12],
      ],
      [
        "mobileMaxProperties",
        "Fields per card on mobile",
        "Champs par carte sur mobile",
        [0, 2, 3, 5],
      ],
      [
        "maxVisibleGroups",
        "Groups shown initially",
        "Groupes affichés au départ",
        [0, 4, 8, 12, 16],
      ],
    ] as const
  ).map(([id, en, fr, choices]) => ({
    id,
    label: french ? fr : en,
    value: String(limits[id] ?? 0),
    options: viewLimitOptions(
      choices,
      limits[id] ?? 0,
      french ? "Tout" : "All"
    ),
    onChange: (value: string) => update({ [id]: Number(value) }),
  }));
}

type TableGalleryAspectRatio = "portrait" | "square" | "video" | "wide";
type TableGalleryCardSize = "large" | "medium" | "small";
type TableGalleryImageFit = "contain" | "cover";

export interface GalleryViewState extends GalleryDisplayLimits {
  imageColumn?: string;
  titleColumn?: string;
  cardColumnIds?: string[];
  aspectRatio?: TableGalleryAspectRatio;
  imageFit?: TableGalleryImageFit;
  cardSize?: TableGalleryCardSize;
  previewSize?: TableGalleryCardSize;
  showCardLabels?: boolean;
  /** Initials with a stable color on cards without an image. */
  avatar?: AvatarOption;
}

function normalizeColumnIds(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return;
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeGalleryAspectRatio(
  value: unknown
): TableGalleryAspectRatio | undefined {
  if (
    value === "portrait" ||
    value === "square" ||
    value === "video" ||
    value === "wide"
  ) {
    return value;
  }

  return;
}

function normalizeGalleryImageFit(
  value: unknown
): TableGalleryImageFit | undefined {
  if (value === "contain" || value === "cover") {
    return value;
  }

  return;
}

function normalizeGalleryCardSize(
  value: unknown
): TableGalleryCardSize | undefined {
  if (value === "large" || value === "medium" || value === "small") {
    return value;
  }

  return;
}

export function normalizeGalleryViewConfig(
  config: GalleryViewState | undefined
): GalleryViewState | undefined {
  if (!config) {
    return;
  }

  const normalized: GalleryViewState = {};
  for (const key of [
    "maxProperties",
    "mobileMaxProperties",
    "maxVisibleGroups",
  ] as const) {
    const limit = viewDisplayLimit(config[key]);
    if (limit !== undefined) {
      normalized[key] = limit;
    }
  }
  const imageColumn = config.imageColumn?.trim();
  const titleColumn = config.titleColumn?.trim();
  const cardColumnIds = normalizeColumnIds(config.cardColumnIds);
  const aspectRatio = normalizeGalleryAspectRatio(config.aspectRatio);
  const imageFit = normalizeGalleryImageFit(config.imageFit);
  const cardSize = normalizeGalleryCardSize(config.cardSize);
  const previewSize = normalizeGalleryCardSize(config.previewSize);

  if (typeof config.imageColumn === "string") {
    normalized.imageColumn = imageColumn ?? "";
  }
  if (titleColumn) {
    normalized.titleColumn = titleColumn;
  }
  if (cardColumnIds !== undefined) {
    normalized.cardColumnIds = cardColumnIds;
  }
  if (aspectRatio) {
    normalized.aspectRatio = aspectRatio;
  }
  if (imageFit) {
    normalized.imageFit = imageFit;
  }
  if (previewSize) {
    normalized.previewSize = previewSize;
  }
  if (cardSize) {
    normalized.cardSize = cardSize;
  }
  if (typeof config.showCardLabels === "boolean") {
    normalized.showCardLabels = config.showCardLabels;
  }
  const avatar = normalizeAvatarOption(config.avatar);
  if (avatar !== undefined) {
    normalized.avatar = avatar;
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}
