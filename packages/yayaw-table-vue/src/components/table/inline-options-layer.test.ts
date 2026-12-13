import { readFileSync } from "node:fs";
import { URL as NodeURL } from "node:url";
import { expect, it } from "vitest";
import { LAYER_Z } from "../../layers";

const styles = readFileSync(
  new NodeURL("../../styles.css", import.meta.url),
  "utf8"
);
const zIndex = (selector: string) =>
  styles.match(
    new RegExp(
      `\\n${selector.replace(/[.]/g, "\\.")} \\{[^}]*?z-index: ([^;]+);`
    )
  )?.[1];

it("opens searchable select lists above record drawers and dialogs", () => {
  // A form select of more than 200 options (countries) listed under the
  // drawer it was opened from. The layer contract orders them: lists are
  // popovers, dialogs are surfaces, and popovers sit above surfaces (a list
  // opened in a surface is drawn in that surface's own layer host).
  expect(zIndex(".yayaw-inline-options")).toBe("var(--z-popover, 60)");
  expect(zIndex(".yayaw-dialog-backdrop")).toContain("var(--z-surface, 50)");
  expect(LAYER_Z.popover).toBeGreaterThan(LAYER_Z.surface);
});
