import { it } from "vitest";
import { valueFormatContractSuite } from "../../../tests/value-format-contract-suite";
import { fieldLabel, resolveFieldEditor, translationLookup } from "./field-kit";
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
} from "./value-format";

valueFormatContractSuite(it, {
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
