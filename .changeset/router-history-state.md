---
"yayaw-table-workspace": patch
---

Keep a host router's location in step with the table's URL writes. Vue Router rewrites the current history entry from `history.state.current` before pushing a new page, so a table URL written with the History API was lost: Back from a record opened from a filtered list returned to the list without its search, filters or page. The table, file tree and dashboard filters now write through a shared `history-url.ts` helper that mirrors the new query into that key when the state holds one for the page. Other routers' states are left unchanged.
