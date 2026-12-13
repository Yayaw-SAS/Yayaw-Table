---
"yayaw-table-workspace": minor
---

Add field types declared once for forms, cells, bulk editing, filters, exports and imports, in React and Vue: amounts with a fixed, per-row or picked currency (`money`), ranges (`range`), a price or a percentage (`priceOrPercent`), numbers in a per-row unit (`measure`), times (`time`), date ranges in one calendar (`dateRange`), dates and times in a zone with clock changes handled (`zonedDateTime`), searchable time zones (`timeZone`), theme or hex colors (`color`), files and images with checks, previews and the host's upload and library hooks (`file`, `image`), sanitized rich text (`richText`), templates with the host's variables (`templateText`), pasted lists (`pastedList`) and free keys with typed values (`keyValue`). Select fields gain ordered choices with a primary one and rich options (flag, avatar, detail), and URL fields can fill other fields with the host's `infer` hook. Options go in `typeOptions`; labels are in English and French.
