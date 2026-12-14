import { it } from "vitest";
import { kanbanColorsSuite } from "../../../tests/kanban-colors-suite";
import { kanbanLaneAttributes, kanbanLaneColor } from "./kanban-colors";
import {
  normalizeKanbanLanes,
  setKanbanLaneColor,
  withKanbanLaneSettings,
} from "./kanban-lanes";
import { sanitizeViewConfig } from "./view-config";

kanbanColorsSuite(
  it,
  { kanbanLaneAttributes, kanbanLaneColor },
  { normalizeKanbanLanes, setKanbanLaneColor, withKanbanLaneSettings },
  { sanitizeViewConfig }
);
