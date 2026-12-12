"use client";

import type { FieldKitEditorId } from "../../../utils/field-types/registry";
import {
  ChoicesEditor,
  InferUrlEditor,
  type RichChoice,
} from "./choice-editors";
import {
  DateRangeEditor,
  TimeZoneEditor,
  ZonedDateTimeEditor,
} from "./date-editors";
import { FileEditor } from "./file-editors";
import {
  MeasureEditor,
  MoneyEditor,
  PriceOrPercentEditor,
  RangeEditor,
  TimeEditor,
} from "./number-editors";
import {
  ColorEditor,
  KeyValueEditor,
  PastedListEditor,
  RichTextEditor,
  TemplateTextEditor,
} from "./text-editors";
import type { FieldTypeEditorBaseProps } from "./use-field-type";

export interface FieldTypeEditorProps extends FieldTypeEditorBaseProps {
  editor: FieldKitEditorId;
  /** Choices of the `choices` editor. */
  choices?: readonly RichChoice[];
  /** Several choices (`multiSelect`). */
  multiple?: boolean;
}

/**
 * The kit's editor of a field type, the same on every surface: forms,
 * inline cells, bulk editing. Each type's value, checks and texts come from
 * `utils/field-types`.
 */
export function FieldTypeEditor({
  editor,
  choices,
  multiple,
  ...props
}: FieldTypeEditorProps) {
  switch (editor) {
    case "money":
      return <MoneyEditor {...props} />;
    case "range":
      return <RangeEditor {...props} />;
    case "priceOrPercent":
      return <PriceOrPercentEditor {...props} />;
    case "measure":
      return <MeasureEditor {...props} />;
    case "time":
      return <TimeEditor {...props} />;
    case "dateRange":
      return <DateRangeEditor {...props} />;
    case "zonedDateTime":
      return <ZonedDateTimeEditor {...props} />;
    case "timeZone":
      return <TimeZoneEditor {...props} />;
    case "color":
      return <ColorEditor {...props} />;
    case "file":
      return <FileEditor {...props} />;
    case "image":
      return <FileEditor {...props} image />;
    case "richText":
      return <RichTextEditor {...props} />;
    case "templateText":
      return <TemplateTextEditor {...props} />;
    case "pastedList":
      return <PastedListEditor {...props} />;
    case "keyValue":
      return <KeyValueEditor {...props} />;
    case "choices":
      return (
        <ChoicesEditor
          {...props}
          choices={choices ?? []}
          multiple={multiple === true}
        />
      );
    case "inferUrl":
      return <InferUrlEditor {...props} />;
    default:
      return null;
  }
}
