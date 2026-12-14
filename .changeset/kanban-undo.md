---
"yayaw-table-workspace": minor
---

Kanban boards support Ctrl/Cmd+Z: it takes back the newest card move, and
Ctrl/Cmd+Shift+Z (or Ctrl+Y) moves the card again, in React and Vue, on local
and server boards. Each step goes through the same update action as a drag and
shows "Move undone" / "Move redone" (French: "Déplacement annulé" /
"Déplacement rétabli"). Other shortcuts, and the table's own undo when the
board has no move to take back, keep working.
