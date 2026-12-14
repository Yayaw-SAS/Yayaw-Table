import { it } from "vitest";
import { kanbanHistorySuite } from "../../../tests/kanban-history-suite";
import { createKanbanMoveHistory, kanbanHistoryLabels } from "./kanban-move";

kanbanHistorySuite(it, createKanbanMoveHistory, kanbanHistoryLabels);
