import { it } from "bun:test";
import {
  createKanbanMoveHistory,
  kanbanHistoryLabels,
} from "../src/components/ui/yayaw-table/utils/kanban-move";
import { kanbanHistorySuite } from "./kanban-history-suite";

kanbanHistorySuite(it, createKanbanMoveHistory, kanbanHistoryLabels);
