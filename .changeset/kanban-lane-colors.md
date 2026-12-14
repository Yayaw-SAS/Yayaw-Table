---
"yayaw-table-workspace": minor
---

Color Kanban lanes like Notion's boards: each lane is tinted with its value's
color, its title is a colored pill with a dot, its count is tinted and cards
keep the card surface with an edge of the lane's color. Colors come from a
per-lane choice (`kanban.lanes[column].colors`), `kanban.groups[].color`, the
option's `color`, else an automatic palette color; the lane without a value is
gray. `kanban.laneColors: false` turns it off; the Kanban settings add a
"Color lanes" checkbox and a color picker per lane, saved with the view, in
React and Vue, local and server boards. Tag colors are now theme tokens: the
palette reads `--yayaw-tag-<name>` (hex fallbacks), and values without a color
take one of those tokens instead of a hue, so a theme recolors tags, options
and lanes. Lane tints read `--yayaw-kanban-lane-tint`,
`--yayaw-kanban-lane-tint-dark`, `--yayaw-kanban-lane-border-tint` and
`--yayaw-kanban-card-surface`.
