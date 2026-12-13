"use client";

import { FileIcon } from "lucide-react";
import {
  fileValues,
  isImageFile,
} from "../../../utils/field-types/collections";
import {
  colorCss,
  type FieldKitEditorId,
  type FieldTypeOptions,
  fieldTypeText,
  isFieldType,
  safeFileUrl,
} from "../../../utils/field-types/registry";
import {
  richTextHtml,
  richTextPlain,
} from "../../../utils/field-types/rich-text";
import { useFieldTranslate } from "../use-field-editor";
import { RichOptionLabel } from "./choice-editors";
import { ImagePreview } from "./file-editors";

/**
 * A field type's value in a cell, a card or a detail: color dots, file
 * names and thumbnails, rich options with the primary one marked, and the
 * other types as their text in the reader's language.
 */
export function FieldTypeValue({
  editor,
  value,
  options = {},
  row,
  choices,
}: {
  editor: FieldKitEditorId;
  value: unknown;
  options?: FieldTypeOptions;
  row?: Readonly<Record<string, unknown>>;
  choices?: readonly unknown[];
}) {
  const { locale, translate } = useFieldTranslate();
  if (editor === "choices") {
    const items = (Array.isArray(value) ? value : [value]).filter(
      (item) => item !== null && item !== undefined && item !== ""
    );
    return (
      <span
        className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
        data-field-type-value="choices"
      >
        {items.map((item, index) => (
          <RichOptionLabel
            key={`${typeof item}:${String(item)}`}
            option={choices?.find((choice) =>
              Object.is((choice as { value?: unknown })?.value, item)
            )}
            primary={
              options.primary === true && index === 0 && items.length > 1
            }
            value={item}
          />
        ))}
      </span>
    );
  }
  if (editor === "inferUrl" || !isFieldType(editor)) {
    return (
      <span className="truncate">
        {value === null || value === undefined ? "" : String(value)}
      </span>
    );
  }
  const text = fieldTypeText(editor, value, options, {
    locale,
    translate,
    row,
  });
  if (!text) {
    return <span className="text-muted-foreground">—</span>;
  }
  if (editor === "color") {
    return (
      <span
        className="inline-flex items-center gap-1.5"
        data-field-type-value="color"
      >
        <span
          aria-hidden="true"
          className="size-3 shrink-0 rounded-full border"
          style={{ background: colorCss(value) }}
        />
        <span className="truncate">{text}</span>
      </span>
    );
  }
  if (editor === "file" || editor === "image") {
    const files = fileValues(value);
    return (
      <span
        className="flex min-w-0 items-center gap-1.5"
        data-field-type-value={editor}
      >
        {files.slice(0, 3).map((file) =>
          editor === "image" || isImageFile(file) ? (
            <ImagePreview
              alt={file.name}
              className="size-7 shrink-0"
              key={file.url}
              url={file.url}
            />
          ) : (
            <a
              className="inline-flex min-w-0 items-center gap-1 underline-offset-2 hover:underline"
              href={safeFileUrl(file.url) ? file.url : undefined}
              key={file.url}
              onClick={(event) => event.stopPropagation()}
              rel="noopener noreferrer"
              target="_blank"
            >
              <FileIcon aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{file.name}</span>
            </a>
          )
        )}
        {files.length > 3 ? (
          <span className="text-muted-foreground text-xs">
            +{files.length - 3}
          </span>
        ) : null}
      </span>
    );
  }
  if (editor === "richText") {
    return (
      <span className="line-clamp-2" data-field-type-value="richText">
        {richTextPlain(richTextHtml(value, options.format))}
      </span>
    );
  }
  const numeric = ["money", "range", "priceOrPercent", "measure"].includes(
    editor
  );
  return (
    <span
      className={numeric ? "tabular-nums" : "truncate"}
      data-field-type-value={editor}
    >
      {text}
    </span>
  );
}
