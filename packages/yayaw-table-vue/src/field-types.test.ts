import { it } from "vitest";
import { fieldTypesSuite } from "../../../tests/field-types-suite";
import {
  fileProblem,
  flagEmoji,
  insertAtCursor,
  keyValueEntries,
  keyValueRecord,
  makePrimary,
  moveItem,
  parsePastedList,
  renderTemplate,
  richOptionParts,
} from "./field-types/collections";
import {
  colorCss,
  exportFieldTypeValue,
  FIELD_TYPE_IDS,
  fieldKitEditor,
  fieldTypeFilter,
  fieldTypeFormCheck,
  fieldTypeText,
  filterScalar,
  importFieldTypeValue,
  isFieldType,
  normalizeHexColor,
  validateFieldType,
} from "./field-types/registry";
import {
  markdownToRichText,
  richTextToMarkdown,
  sanitizeRichText,
} from "./field-types/rich-text";
import {
  formatOffset,
  isTimeZone,
  resolveZonedTime,
  searchTimeZones,
} from "./field-types/zoned-time";
import {
  dataTypeValueError,
  fieldText,
  TABLE_DATA_TYPES,
} from "./table-contracts";

fieldTypesSuite(
  it,
  {
    FIELD_TYPE_IDS,
    colorCss,
    exportFieldTypeValue,
    fieldKitEditor,
    fieldTypeFilter,
    fieldTypeFormCheck,
    fieldTypeText,
    filterScalar,
    importFieldTypeValue,
    isFieldType,
    normalizeHexColor,
    validateFieldType,
  },
  {
    fileProblem,
    flagEmoji,
    insertAtCursor,
    keyValueEntries,
    keyValueRecord,
    makePrimary,
    moveItem,
    parsePastedList,
    renderTemplate,
    richOptionParts,
  },
  { markdownToRichText, richTextToMarkdown, sanitizeRichText },
  { formatOffset, isTimeZone, resolveZonedTime, searchTimeZones },
  { dataTypeValueError, fieldText, TABLE_DATA_TYPES }
);
