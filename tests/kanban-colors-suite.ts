import assert from "node:assert/strict";
import type * as KanbanColors from "../src/components/ui/yayaw-table/utils/kanban-colors";
import type * as KanbanLanes from "../src/components/ui/yayaw-table/utils/kanban-lanes";
import type * as ViewConfig from "../src/components/ui/yayaw-table/utils/view-config";

const AUTOMATIC_COLOR =
  /^var\(--yayaw-tag-(?:brown|orange|yellow|green|blue|purple|pink|red), #[\da-f]{6}\)$/;

/** Notion-like lane colors, shared by the React and Vue editions. */
export function kanbanColorsSuite(
  test: (name: string, run: () => void) => void,
  colors: Pick<typeof KanbanColors, "kanbanLaneAttributes" | "kanbanLaneColor">,
  lanes: Pick<
    typeof KanbanLanes,
    "normalizeKanbanLanes" | "setKanbanLaneColor" | "withKanbanLaneSettings"
  >,
  views: Pick<typeof ViewConfig, "sanitizeViewConfig">
) {
  const options = [
    { value: "won", label: "Won", color: "green" },
    { value: "lost", label: "Lost", color: "#123456" },
    { value: "lead", label: "Lead" },
  ];

  test("lanes take their option's color, from the theme palette", () => {
    assert.equal(
      colors.kanbanLaneColor({ value: "won", column: { options } }),
      "var(--yayaw-tag-green, #16a34a)"
    );
    assert.equal(
      colors.kanbanLaneColor({ value: "lost", column: { options } }),
      "#123456"
    );
    // Without a color of its own, a lane takes an automatic palette token.
    assert.match(
      colors.kanbanLaneColor({ value: "lead", column: { options } }) ?? "",
      AUTOMATIC_COLOR
    );
    assert.equal(
      colors.kanbanLaneColor({ value: "lead" }),
      colors.kanbanLaneColor({ value: "lead", column: { options } })
    );
    // The lane without a value is gray.
    assert.equal(
      colors.kanbanLaneColor({ value: "" }),
      "var(--yayaw-tag-gray, #71717a)"
    );
  });

  test("a chosen color wins, then the host's; laneColors off keeps lanes neutral", () => {
    const column = { options };
    assert.equal(
      colors.kanbanLaneColor({ value: "won", column, chosen: "red" }),
      "var(--yayaw-tag-red, #dc2626)"
    );
    assert.equal(
      colors.kanbanLaneColor({ value: "won", column, configured: "blue" }),
      "var(--yayaw-tag-blue, #2563eb)"
    );
    assert.equal(
      colors.kanbanLaneColor({
        value: "won",
        column,
        chosen: "not a color",
        configured: "url(x)",
      }),
      "var(--yayaw-tag-green, #16a34a)"
    );
    assert.equal(
      colors.kanbanLaneColor({ value: "won", column, laneColors: false }),
      undefined
    );
    // Lanes do not follow `coloredTags`: only `laneColors` turns them off.
    assert.equal(
      colors.kanbanLaneColor({ value: "won", column: { ...column } }),
      "var(--yayaw-tag-green, #16a34a)"
    );
  });

  test("lane attributes name the color its tints read", () => {
    assert.deepEqual(colors.kanbanLaneAttributes(undefined), {});
    assert.deepEqual(colors.kanbanLaneAttributes("red"), {
      "data-lane-colored": "",
      style: { "--yayaw-kanban-lane-color": "red" },
    });
  });

  test("lane settings keep palette colors per lane", () => {
    assert.deepEqual(
      lanes.normalizeKanbanLanes({
        stage: {
          colors: { won: "green", lost: "#123456", lead: "teal", x: 3 },
        },
        other: { colors: { __proto__: "red" } },
      }),
      { stage: { colors: { won: "green" } } }
    );
    const colored = lanes.setKanbanLaneColor(
      { hidden: ["lost"] },
      "won",
      "green"
    );
    assert.deepEqual(colored, { hidden: ["lost"], colors: { won: "green" } });
    assert.deepEqual(lanes.setKanbanLaneColor(colored, "won", undefined), {
      hidden: ["lost"],
    });
    assert.deepEqual(
      lanes.withKanbanLaneSettings(
        undefined,
        "stage",
        lanes.setKanbanLaneColor(undefined, "", "gray")
      ),
      { stage: { colors: { "": "gray" } } }
    );
  });

  test("saved views keep the lane colors switch and the lanes' colors", () => {
    const { config, issues } = views.sanitizeViewConfig({
      displayMode: "kanban",
      kanban: {
        laneColors: false,
        lanes: { stage: { colors: { won: "green" } } },
      },
    });
    assert.deepEqual(config.kanban, {
      laneColors: false,
      lanes: { stage: { colors: { won: "green" } } },
    });
    assert.deepEqual(issues, []);
    assert.equal(
      views.sanitizeViewConfig({ kanban: { laneColors: "yes" } }).issues.at(0)
        ?.code,
      "invalidValue"
    );
  });
}
