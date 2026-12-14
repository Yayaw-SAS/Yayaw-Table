---
"yayaw-table-workspace": patch
---

Write a search or filter still waiting in its URL pause (React 150 ms, Vue 40 ms) before a pointer press or Enter/Space. A record opened right after typing no longer leaves the last keystrokes out of the list's history entry, so Back returns to the full search. Other keys keep the pause, and a pending write is still dropped when the table unmounts.
