import { test } from "bun:test";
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
} from "../src/components/ui/yayaw-table/utils/field-types/collections";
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
} from "../src/components/ui/yayaw-table/utils/field-types/registry";
import {
  markdownToRichText,
  richTextToMarkdown,
  sanitizeRichText,
} from "../src/components/ui/yayaw-table/utils/field-types/rich-text";
import {
  formatOffset,
  isTimeZone,
  resolveZonedTime,
  searchTimeZones,
} from "../src/components/ui/yayaw-table/utils/field-types/zoned-time";
import {
  dataTypeValueError,
  fieldText,
  TABLE_DATA_TYPES,
} from "../src/components/ui/yayaw-table/utils/table-contracts";
import { fieldTypesSuite } from "./field-types-suite";

fieldTypesSuite(
  test,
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
