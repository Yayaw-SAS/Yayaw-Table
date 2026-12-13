import { test } from "bun:test";
import {
  fieldLabel,
  resolveFieldEditor,
  translationLookup,
} from "../src/components/ui/yayaw-table/utils/field-kit";
import {
  applyTableFormats,
  assertValueFormatRoundTrip,
  checkValueFormatRoundTrip,
  defineValueFormat,
  exportColumnValue,
  formatColumnValue,
  importColumnValue,
  localeWeekStart,
  parseLocaleDay,
  parseLocaleNumber,
  resolveValueFormat,
  valueFormatIds,
} from "../src/components/ui/yayaw-table/utils/value-format";
import { valueFormatContractSuite } from "./value-format-contract-suite";

valueFormatContractSuite(test, {
  applyTableFormats,
  assertValueFormatRoundTrip,
  checkValueFormatRoundTrip,
  defineValueFormat,
  exportColumnValue,
  formatColumnValue,
  importColumnValue,
  localeWeekStart,
  parseLocaleDay,
  parseLocaleNumber,
  resolveValueFormat,
  valueFormatIds,
  fieldLabel,
  resolveFieldEditor,
  translationLookup,
});
