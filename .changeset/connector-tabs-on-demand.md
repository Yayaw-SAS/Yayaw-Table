---
"yayaw-table-workspace": minor
---

Connectors can read a target's children apart: with `connector.children(targetId, context)`, `targets` may list spreadsheets without their tabs, and the tabs of the chosen one are read when it is chosen ("Loading…", an error with "Refresh list" to try again). A spreadsheet with several tabs then waits for the person to choose one ("Choose…") instead of opening on the first; with one tab it opens on it. "Refresh list" also reads the chosen spreadsheet's tabs again. Connectors without `children` behave as before.
