"use client";

import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ColumnDefinition } from "../../config/helpers";
import { useTagCatalog } from "../../providers/tag-catalog-provider";
import type { DateDisplayPreset } from "../../types/date-types";
import { fieldKitEditor } from "../../utils/field-types/registry";
import {
  avatarNameOf,
  avatarStack,
  resolveAvatarConfig,
} from "../../utils/initials-avatar";
import {
  dataTypeOptionLabel,
  resolveDataType,
} from "../../utils/table-contracts";
import { resolveTagActions } from "../../utils/tag-items";
import { rowNumberFormat } from "../../utils/value-format";
import { FieldTypeValue } from "../field-kit/types/field-type-value";
import { TooltipContent } from "../layers/layered-content";
import { BooleanCell } from "./boolean-cell";
import { CodeCell } from "./code-cell";
import { DateCell } from "./date-cell";
import { ImageCell } from "./image-cell";
import { RecordAvatar } from "./initials-avatar";
import { JsonCell } from "./json-cell";
import { LocationCell } from "./location-cell";
import { NumberCell } from "./number-cell";
import { StringCell } from "./string-cell";
import { TagCell } from "./tag-cell";
import { UrlCell } from "./url-cell";

/** Table cells and cards receive the same column declaration, including dynamic row types. */
export function DataTypeCell({
  column,
  row,
  value,
  fallbackDateDisplayPreset,
  coloredTags,
}: {
  column: ColumnDefinition;
  row: Record<string, unknown>;
  value: unknown;
  fallbackDateDisplayPreset?: DateDisplayPreset;
  coloredTags?: boolean;
}) {
  const type = resolveDataType(column.type, row, column.typeKey);
  const renderers = column.customRenderers as
    | Record<
        string,
        (value: unknown, row: Record<string, unknown>) => React.ReactNode
      >
    | undefined;
  const custom =
    column.cellRenderer?.(value, row) ?? renderers?.[type]?.(value, row);
  if (custom !== undefined && custom !== null) {
    return custom;
  }
  const avatar =
    type === "image" ? resolveAvatarConfig(column.avatar) : undefined;
  if (avatar) {
    return (
      <ImageCell
        alt={column.header}
        avatarName={avatarNameOf(row, avatar.nameColumn)}
        avatarShape={avatar.shape}
        value={value}
      />
    );
  }
  // A switch is always on or off: an empty value draws it off.
  if (type === "boolean" && column.displayVariant === "switch") {
    return <BooleanCell value={value === true} variant="switch" />;
  }
  if (value == null) {
    return <span className="text-muted-foreground">—</span>;
  }
  // Field types (money, ranges, files…) and rich choices show as the kit reads them.
  const kitEditor = fieldKitEditor({
    type,
    typeOptions: column.typeOptions,
    options: column.options,
  });
  if (kitEditor && kitEditor !== "image" && kitEditor !== "inferUrl") {
    return (
      <FieldTypeValue
        choices={Array.isArray(column.options) ? column.options : undefined}
        editor={kitEditor}
        options={column.typeOptions}
        row={row}
        value={value}
      />
    );
  }
  switch (type) {
    case "boolean":
      return <BooleanCell value={value === true} />;
    case "code":
      return <CodeCell value={value} />;
    case "date":
      return (
        <DateCell
          dateDisplayPreset={column.dateDisplayPreset}
          dateFormat={column.dateFormat}
          fallbackDateDisplayPreset={fallbackDateDisplayPreset}
          hour12={column.hour12}
          timeZone={column.timeZone}
          value={value as string | number | Date}
        />
      );
    case "image":
      return <ImageCell alt={column.header} value={value} />;
    case "json":
      return (
        <JsonCell
          maxItems={column.maxItems as number | undefined}
          value={value}
        />
      );
    case "location":
      return <LocationCell value={value} />;
    case "number":
      return (
        <NumberCell
          numberFormat={rowNumberFormat(
            column.numberFormat as
              | import("../../utils/number-format").NumberFormatConfig
              | undefined,
            row
          )}
          value={value as string | number}
        />
      );
    case "url":
      return (
        <UrlCell
          displayMode={
            column.urlDisplayMode === "row-link"
              ? "full"
              : column.urlDisplayMode
          }
          value={value}
        />
      );
    case "select":
    case "multiSelect":
    case "tag":
      if (column.displayVariant === "avatars") {
        return <OptionAvatars column={column} value={value} />;
      }
      return (
        <OptionTags
          coloredTags={column.coloredTags ?? coloredTags}
          column={column}
          row={row}
          value={value}
        />
      );
    default:
      return (
        <StringCell showQuotes={column.showQuotes === true} value={value} />
      );
  }
}

const optionOf = (value: unknown, options: unknown) =>
  Array.isArray(options)
    ? (options as { value?: unknown; color?: unknown }[]).find((option) =>
        Object.is(option?.value, value)
      )
    : undefined;

/**
 * Option values as overlapping avatars (`displayVariant: "avatars"`): each
 * option's `image`, or its initials, named by a tooltip and for screen readers.
 */
function OptionAvatars({
  column,
  value,
}: {
  column: ColumnDefinition;
  value: unknown;
}) {
  const people = (Array.isArray(value) ? value : [value])
    .filter((item) => item !== null && item !== undefined && item !== "")
    .map((item) => {
      const image = (optionOf(item, column.options) as { image?: unknown })
        ?.image;
      return {
        key: `${typeof item}:${String(item)}`,
        label: dataTypeOptionLabel(item, column.options),
        image: typeof image === "string" ? image : undefined,
      };
    });
  const { shown, hidden } = avatarStack(people);
  const others = hidden.map((person) => person.label).join(", ");
  return (
    <TooltipProvider>
      <span className="yayaw-avatar-stack" data-avatar-stack="">
        {shown.map((person) => (
          <Tooltip key={person.key}>
            <TooltipTrigger
              render={
                <span
                  aria-label={person.label}
                  className="yayaw-avatar-stack-item"
                  role="img"
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users reach each name through its tooltip.
                  tabIndex={0}
                />
              }
            >
              <RecordAvatar name={person.label} source={person.image} />
            </TooltipTrigger>
            <TooltipContent>{person.label}</TooltipContent>
          </Tooltip>
        ))}
        {hidden.length > 0 ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  aria-label={others}
                  className="yayaw-avatar-stack-item"
                  role="img"
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users reach the other names through its tooltip.
                  tabIndex={0}
                />
              }
            >
              <span
                aria-hidden="true"
                className="yayaw-avatar yayaw-avatar-stack-more"
                data-avatar=""
              >
                +{hidden.length}
              </span>
            </TooltipTrigger>
            <TooltipContent>{others}</TooltipContent>
          </Tooltip>
        ) : null}
      </span>
    </TooltipProvider>
  );
}

/** Option values as tags: their labels and their own colors, or the row's `tagItem`. */
function OptionTags({
  column,
  coloredTags,
  row,
  value,
}: {
  column: ColumnDefinition;
  coloredTags?: boolean;
  row: Record<string, unknown>;
  value: unknown;
}) {
  const catalog = useTagCatalog();
  // A tags column shows placeholders until its catalog names its ids.
  const loading =
    Boolean(column.tags) && catalog?.status(column.id) === "loading";
  const values = Array.isArray(value) ? value : [value];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {values.map((item, index) => {
        const key = `${index}:${typeof item}:${String(item)}`;
        const option = optionOf(item, column.options);
        const tagItem = column.tagItem?.(item, row) ?? undefined;
        const { onTagClick } = column;
        if (
          loading &&
          !option &&
          !tagItem?.label &&
          item !== null &&
          item !== ""
        ) {
          return (
            <span className="yayaw-tag-pending" key={key}>
              <span className="sr-only">{catalog?.labels.loading}</span>
            </span>
          );
        }
        return (
          <TagCell
            actions={resolveTagActions(column.tagActions, item, row)}
            color={typeof option?.color === "string" ? option.color : undefined}
            coloredTags={coloredTags}
            colorValue={String(item)}
            icon={tagItem?.icon}
            key={key}
            onClick={onTagClick ? () => onTagClick(item, row) : undefined}
            tagColorMap={column.tagColorMap}
            title={tagItem?.title}
            tone={tagItem?.tone}
            value={tagItem?.label ?? dataTypeOptionLabel(item, column.options)}
          />
        );
      })}
    </span>
  );
}
