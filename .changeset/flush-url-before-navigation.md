---
"yayaw-table-workspace": patch
---

Vue: write the table URL still waiting in its 40 ms pause before a pointer press or Enter/Space. A record opened right after typing a search no longer leaves the last keystrokes out of the list's history entry, so Back returns to the full search. Typing keeps its pause, and a pending write is dropped, not written, when the table unmounts.
