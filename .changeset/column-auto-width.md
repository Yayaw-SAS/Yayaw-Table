---
"yayaw-table-workspace": patch
---

Resizable columns keep their automatic width until the user pulls one: only resized columns are fixed (width, min and max, content clipped), so turning `table.enableColumnResizing` on no longer forces every column to its configured size, widens the table or makes it scroll. A first pull, or arrow key on the handle, starts from the width the column shows. "Reset width" and double-click return the column to automatic. Vue: releasing a pull inside the header no longer sorts the column; the read-only lock no longer covers the previous column's resize edge in tight densities.
