---
"yayaw-table-workspace": patch
---

Changing the connector's spreadsheet starts on that spreadsheet's own first tab: the tab chosen in the previous one is never carried over, even when a tab of the new one has the same id (every Google spreadsheet has a sheet 0). The Vue select also shows the label of its current options when the value stays the same, so the screen no longer names a tab that is not the one sent to.
