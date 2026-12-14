import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/components/details/record-details.css",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/record-details.css", import.meta.url)
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/filter-bar.ts",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/filter-bar.ts", import.meta.url)
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/record-details.ts",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/record-details.ts", import.meta.url)
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/table-view-favorite.ts",
    import.meta.url
  ),
  new URL(
    "../packages/yayaw-table-vue/src/table-view-favorite.ts",
    import.meta.url
  )
);

for (const file of [
  "calendar-model.ts",
  "chart-model.ts",
  "metric-format.ts",
  "date-filter-days.ts",
  "filter-menu.ts",
  "option-icon.ts",
  "filetree-model.ts",
  "history-url.ts",
  "filetree-controller.ts",
  "folder-directory.ts",
  "facets-model.ts",
  "filetree-dom.ts",
  "filetree.css",
  "connector-flow.ts",
  "connector-schema.ts",
  "data-destinations.ts",
  "export-model.ts",
  "spreadsheet-format.ts",
  "field-matching.ts",
  "form-builder.ts",
  "form-conditions.ts",
  "feed-view.ts",
  "feed-controller.ts",
  "feed-dom.ts",
  "form-text.ts",
  "form-view.ts",
  "import-flow.ts",
  "import-model.ts",
  "location-model.ts",
  "map-model.ts",
  "schedule-model.ts",
  "view-tabs.ts",
  "view-order.ts",
  "display-modes.ts",
  "scoped-rows.ts",
  "grouping-scope.ts",
  "manual-order.ts",
  "initial-rows.ts",
  "list-view.ts",
  "value-format.ts",
  "server-kanban.ts",
  "kanban-lanes.ts",
  "kanban-colors.ts",
  "kanban-colors.css",
  "kanban-move.ts",
  "initials-avatar.ts",
  "initials-avatar.css",
  "selection-interaction.ts",
  "selection-shortcuts.ts",
  "activity-shortcuts.ts",
  "duplicate-shortcut.ts",
  "media-contract.ts",
  "gallery-view-state.ts",
  "media-viewer.ts",
  "media-viewer.css",
  "tag-colors.ts",
  "tag-colors.css",
  "tag-catalog.ts",
  "cell-actions.ts",
  "tag-items.ts",
  "record-cell.ts",
  "record-cell.css",
  "table-notice.ts",
  "table-notice.css",
  "layers.ts",
  "layers.css",
  "field-kit.ts",
  "form-experience.ts",
  "form-experience.css",
  "inline-edit.ts",
  "inline-grid.ts",
  "bulk-operations.ts",
]) {
  await copyFile(
    new URL(`../src/components/ui/yayaw-table/utils/${file}`, import.meta.url),
    new URL(`../packages/yayaw-table-vue/src/${file}`, import.meta.url)
  );
}

// Field types (money, ranges, files, rich text…): one declaration per type.
await mkdir(
  new URL("../packages/yayaw-table-vue/src/field-types/", import.meta.url),
  {
    recursive: true,
  }
);
for (const file of [
  "collections.ts",
  "labels.ts",
  "registry.ts",
  "rich-text.ts",
  "zoned-time.ts",
]) {
  await copyFile(
    new URL(
      `../src/components/ui/yayaw-table/utils/field-types/${file}`,
      import.meta.url
    ),
    new URL(
      `../packages/yayaw-table-vue/src/field-types/${file}`,
      import.meta.url
    )
  );
}

// Keep each copied registry standalone while maintaining one contract implementation.
await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/table-contracts.ts",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/table-contracts.ts", import.meta.url)
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/auto-page-size.ts",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/auto-page-size.ts", import.meta.url)
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/form-layout.ts",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/form-layout.ts", import.meta.url)
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/row-selection-range.ts",
    import.meta.url
  ),
  new URL(
    "../packages/yayaw-table-vue/src/row-selection-range.ts",
    import.meta.url
  )
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/view-menu.ts",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/view-menu.ts", import.meta.url)
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/bulk-editor.ts",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/bulk-editor.ts", import.meta.url)
);

await copyFile(
  new URL(
    "../src/components/ui/yayaw-table/utils/bulk-feedback.ts",
    import.meta.url
  ),
  new URL("../packages/yayaw-table-vue/src/bulk-feedback.ts", import.meta.url)
);

// The optional Excel writer is framework-agnostic: the Vue item ships the same file.
await mkdir(
  new URL("../packages/yayaw-table-vue/src/excel/", import.meta.url),
  { recursive: true }
);
await copyFile(
  new URL(
    "../src/components/ui/yayaw-table-excel/xlsx-writer.ts",
    import.meta.url
  ),
  new URL(
    "../packages/yayaw-table-vue/src/excel/xlsx-writer.ts",
    import.meta.url
  )
);

// Saved-view settings are sanitized alike in both editions; the planning
// engine sits one folder up in React and beside the file in Vue.
{
  const content = await readFile(
    new URL(
      "../src/components/ui/yayaw-table/utils/view-config.ts",
      import.meta.url
    ),
    "utf8"
  );
  await writeFile(
    new URL("../packages/yayaw-table-vue/src/view-config.ts", import.meta.url),
    content.replaceAll("../planning/", "./planning/")
  );
}

// The planning engine, controller and native renderer have identical behavior in both editions.
const planningSource = new URL(
  "../src/components/ui/yayaw-table/planning/",
  import.meta.url
);
const planningTarget = new URL(
  "../packages/yayaw-table-vue/src/planning/",
  import.meta.url
);
await mkdir(planningTarget, { recursive: true });
for (const name of await readdir(planningSource)) {
  if (/\.(ts|css)$/.test(name) && !name.includes(".test.")) {
    const content = await readFile(new URL(name, planningSource), "utf8");
    await writeFile(
      new URL(name, planningTarget),
      content
        .replaceAll("../utils/table-contracts", "../table-contracts")
        .replaceAll("../utils/value-format", "../value-format")
    );
  }
}

// Connector server modules are framework-agnostic: the Vue registry ships the
// same files as its own optional items.
const connectorsSource = new URL(
  "../src/components/ui/yayaw-table/connectors/",
  import.meta.url
);
const connectorsTarget = new URL(
  "../packages/yayaw-table-vue/src/connectors/",
  import.meta.url
);
await mkdir(connectorsTarget, { recursive: true });
for (const name of await readdir(connectorsSource)) {
  if (name.endsWith(".ts") && !name.includes(".test.")) {
    const content = await readFile(new URL(name, connectorsSource), "utf8");
    await writeFile(
      new URL(name, connectorsTarget),
      content.replaceAll("../utils/spreadsheet-format", "../spreadsheet-format")
    );
  }
}

// Record presentation and surface tokens are identical in both registries.
for (const [source, target] of [
  ["utils/record-presentation.ts", "record-presentation.ts"],
  ["components/records/record-surface.css", "record-surface.css"],
]) {
  await copyFile(
    new URL(`../src/components/ui/yayaw-table/${source}`, import.meta.url),
    new URL(`../packages/yayaw-table-vue/src/${target}`, import.meta.url)
  );
}

// The dashboard's grammar (schema, sources, layout), model, editor rules, URL filter state,
// the facet list block, record fitting, gridstack controller and grid styles are shared by both
// optional dashboard items; only the paths of the table's shared helpers
// (table contracts, chart model, view settings) differ.
const dashboardSource = new URL(
  "../src/components/ui/yayaw-table-dashboard/",
  import.meta.url
);
const dashboardTarget = new URL(
  "../packages/yayaw-table-vue/src/dashboard/",
  import.meta.url
);
await mkdir(dashboardTarget, { recursive: true });
for (const name of [
  "dashboard-schema.ts",
  "dashboard-sources.ts",
  "dashboard-editor-model.ts",
  "dashboard-layout.ts",
  "dashboard-model.ts",
  "dashboard-url.ts",
  "dashboard-facets.ts",
  "dashboard-fit.ts",
  "dashboard-grid-engine.ts",
  "dashboard-grid.css",
]) {
  const content = await readFile(new URL(name, dashboardSource), "utf8");
  await writeFile(
    new URL(name, dashboardTarget),
    content.replaceAll("../yayaw-table/utils/", "../")
  );
}
