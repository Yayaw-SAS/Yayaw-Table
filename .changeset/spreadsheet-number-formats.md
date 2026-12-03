---
"yayaw-table-workspace": minor
---

Set `spreadsheetNumberFormat` on a column to write native custom cell number formats without changing numeric values. A string applies to Excel and Google Sheets, or use `{ excel, sheets }` for provider-specific codes. The built-in formatted .xlsx export and the one-way Sheets and Excel connectors apply the format to numeric cells. Excel server export requests and connector push contexts carry the column metadata.
