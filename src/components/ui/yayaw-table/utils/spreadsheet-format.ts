/** A native number format shared by both spreadsheet engines, or one per engine. */
export type SpreadsheetNumberFormat =
  | string
  | { excel?: string; sheets?: string };

export function spreadsheetNumberPattern(
  format: SpreadsheetNumberFormat | undefined,
  target: "excel" | "sheets"
): string | undefined {
  const pattern = typeof format === "string" ? format : format?.[target];
  return typeof pattern === "string" && pattern.trim() ? pattern : undefined;
}

/** Decimal text from a numeric column is common with SQL decimal values. */
const DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export function spreadsheetNumber(
  value: unknown,
  type?: string
): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (
    type === "number" &&
    typeof value === "string" &&
    DECIMAL.test(value.trim())
  ) {
    const number = Number(value);
    // Keep integer text outside the safe range intact.
    if (
      !Number.isFinite(number) ||
      (Number.isInteger(number) && !Number.isSafeInteger(number))
    ) {
      return undefined;
    }
    return number;
  }
  return undefined;
}
