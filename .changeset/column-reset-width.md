---
"yayaw-table-workspace": minor
---

Resizable columns (`table.enableColumnResizing`): the column menu offers "Reset width" once a column was resized, as the discoverable twin of double-clicking the handle; the width is removed from the current view like any other view change. Vue: pulling a resize handle no longer starts a column drag of its (draggable) header, which stopped the resize after a few pixels in real browsers; a widened column keeps its label at the start instead of centring it.
