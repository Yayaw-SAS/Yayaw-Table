import { it } from "bun:test";
import {
  kanbanLaneAttributes,
  kanbanLaneColor,
} from "../src/components/ui/yayaw-table/utils/kanban-colors";
import {
  normalizeKanbanLanes,
  setKanbanLaneColor,
  withKanbanLaneSettings,
} from "../src/components/ui/yayaw-table/utils/kanban-lanes";
import { sanitizeViewConfig } from "../src/components/ui/yayaw-table/utils/view-config";
import { kanbanColorsSuite } from "./kanban-colors-suite";

kanbanColorsSuite(
  it,
  { kanbanLaneAttributes, kanbanLaneColor },
  { normalizeKanbanLanes, setKanbanLaneColor, withKanbanLaneSettings },
  { sanitizeViewConfig }
);
