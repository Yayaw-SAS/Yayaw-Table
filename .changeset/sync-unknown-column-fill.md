---
"yayaw-table-workspace": patch
---

Connectors: a column mapped after the first sync is now written to the target even when the target does not have it yet (a Google Sheets or Excel header that does not exist), instead of being ignored on every later sync. The header is added on write; Notion reports `property_missing` until "Prepare" creates the property.
