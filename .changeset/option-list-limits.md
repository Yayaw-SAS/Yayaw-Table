---
"yayaw-table-workspace": patch
---

Long option lists are searchable sooner and show more options, in both editions. A `select` or `multiSelect` with more than 100 options (`LONG_OPTION_LIST`, was 200) opens the searchable list without `searchable: true`, and every searchable list and quick-filter picker draws its first 300 matches (`OPTION_RENDER_LIMIT`, was 100) before asking to type.
