---
"yayaw-table-workspace": patch
---

Forms, inline editing and bulk editing follow-up after v3.51.0:

- Record form validation messages (`… est obligatoire`) and the switch state (Activé / Désactivé) follow the table's locale; `getFormConfig` receives `locale` and `translations` in its context.
- The form footer and banners read the theme tokens when they sit outside the form (a drawer's footer): the primary button keeps its background.
- The error summary no longer repeats the field's name when the message already names it.
- An inline select opens its list under the whole editor, so the field and its keyboard hint stay visible.
- New default labels: `table.default_title`, `table.default_description` (French in Vue), `calculations.selection`, `calculations.page`, `calculations.all`; the Data menu never shows a raw key.
- Vue: the read-only lock of the first column follows its label instead of being clipped.
