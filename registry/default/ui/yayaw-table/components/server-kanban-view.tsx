"use client";
import { GripVertical } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useKanbanMoveHistory } from "../hooks/use-kanban-move-history";
import type { TableCatalogueColumnConfig } from "../hooks/use-table-config";
import { useLocale, useTranslations } from "../providers/table-provider";
import { translatedOr } from "../providers/translation-cache";
import { resolveImageSource } from "../utils/image-source";
import {
  type AvatarOption,
  resolveAvatarConfig,
} from "../utils/initials-avatar";
import { kanbanLaneAttributes, kanbanLaneColor } from "../utils/kanban-colors";
import {
  arrangeKanbanLanes,
  type KanbanDisplayLimits,
  type KanbanLaneSettings,
  limitKanbanLanes,
} from "../utils/kanban-lanes";
import {
  isKanbanDragControl,
  kanbanKeyboardDirection,
} from "../utils/kanban-move";
import {
  createServerKanban,
  type ServerKanbanSource,
  type ServerKanbanState,
} from "../utils/server-kanban";
import { fieldText } from "../utils/table-contracts";
import { DataTypeCell } from "./cells/data-type-cell";
import { RecordAvatar } from "./cells/initials-avatar";
import { KanbanLanePicker } from "./kanban-lane-picker";
import { KanbanLaneTitle } from "./kanban-lane-title";

export function ServerKanbanView({
  avatar,
  canMoveRow,
  groupColumn,
  laneColors = true,
  onMoveRow,
  dragFromCard,
  lanes,
  source,
  columns,
  titleColumn,
  propertyIds,
  maxVisibleLanes,
  maxProperties,
  cardsPerLane,
}: KanbanDisplayLimits & {
  /** Avatar before each card title (`kanban.avatar`). */
  avatar?: AvatarOption;
  canMoveRow?: (row: Record<string, unknown>) => boolean;
  /** The grouping column: its options give the lanes their colors. */
  groupColumn?: TableCatalogueColumnConfig;
  /** Color each lane by its value (`kanban.laneColors`). Defaults to true. */
  laneColors?: boolean;
  onMoveRow?: (row: Record<string, unknown>, target: string) => Promise<void>;
  dragFromCard?: boolean;
  /** Lane order and hidden lanes of the grouping column (`kanban.lanes`). */
  lanes?: KanbanLaneSettings;
  source: ServerKanbanSource;
  columns: TableCatalogueColumnConfig[];
  titleColumn?: string;
  propertyIds: string[];
}) {
  const locale = useLocale();
  const { t } = useTranslations();
  const [state, setState] = useState<ServerKanbanState>({
    lanes: [],
    loading: true,
  });
  const [pressedHandle, setPressedHandle] = useState<string>();
  const [pressedControl, setPressedControl] = useState(false);
  const dragged = useRef<string | undefined>(undefined);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const session = useRef<ReturnType<typeof createServerKanban> | null>(null);
  const queryKey = source.queryKey;
  const [selectedLane, setSelectedLane] = useState<string>();
  const [laneCardLimits, setLaneCardLimits] = useState(
    new Map<string, number>()
  );
  useEffect(() => {
    const next = createServerKanban(
      { ...sourceRef.current, queryKey },
      setState,
      { deferInitial: Boolean(maxVisibleLanes), pageSize: cardsPerLane }
    );
    session.current = next;
    next.load();
    return () => next.dispose();
  }, [cardsPerLane, maxVisibleLanes, queryKey]);
  const labels = {
    loading: "Loading…",
    retry: "Retry",
    loadMore: "Load more",
    empty: "No results",
    ...source.labels,
  };
  const columnOf = (id: string) => columns.find((item) => item.id === id);
  // Values as the table reads them: the accessor first, then the id.
  const value = (row: Record<string, unknown>, id: string) => {
    const column = columnOf(id);
    if (typeof column?.accessorFn === "function") {
      return (column.accessorFn as (record: typeof row) => unknown)(row);
    }
    return row[(column?.accessorKey as string | undefined) ?? id];
  };
  const titleId = titleColumn ?? "name";
  const arranged = useMemo(
    () => arrangeKanbanLanes(state.lanes, lanes),
    [lanes, state.lanes]
  );
  const laneWindow = useMemo(
    () => limitKanbanLanes(arranged.visible, maxVisibleLanes, selectedLane),
    [arranged.visible, maxVisibleLanes, selectedLane]
  );
  useEffect(() => {
    if (maxVisibleLanes && !state.moving) {
      for (const lane of laneWindow.visible) {
        session.current?.ensureLane(lane.value);
      }
    }
  }, [laneWindow.visible, maxVisibleLanes, state.moving]);
  const avatarConfig = resolveAvatarConfig(avatar);
  const rowId = (row: Record<string, unknown>) =>
    source.getRowId?.(row) ?? String(row.id);
  const busy = Boolean(
    state.loading || state.moving || state.lanes.some((lane) => lane.loading)
  );
  const canMove = (row: Record<string, unknown>) =>
    Boolean(onMoveRow && canMoveRow?.(row));
  const isDraggable = (row: Record<string, unknown>) =>
    !(busy || pressedControl) &&
    canMove(row) &&
    (dragFromCard === true || pressedHandle === rowId(row));
  const boardRef = useRef<HTMLDivElement>(null);
  const laneOf = (id: string) =>
    state.lanes.find((lane) => lane.rows.some((item) => rowId(item) === id))
      ?.value;
  const findRow = (id: string) =>
    state.lanes.flatMap((lane) => lane.rows).find((item) => rowId(item) === id);
  const recordMove = useKanbanMoveHistory({
    root: boardRef,
    enabled: Boolean(onMoveRow),
    resetKey: queryKey,
    apply: async (id, target) => {
      const row = findRow(id);
      if (!(row && onMoveRow && canMove(row) && session.current)) {
        return false;
      }
      return await session.current.move(id, target, onMoveRow);
    },
  });
  const move = async (row: Record<string, unknown>, target: string) => {
    if (!(canMove(row) && onMoveRow && session.current)) {
      return;
    }
    const id = rowId(row);
    const from = laneOf(id);
    if (
      (await session.current.move(id, target, onMoveRow)) &&
      from !== undefined
    ) {
      recordMove({ rowId: id, from, to: target });
    }
  };
  const keyboardMove = (
    row: Record<string, unknown>,
    laneIndex: number,
    event: KeyboardEvent<HTMLElement>
  ) => {
    const direction = kanbanKeyboardDirection(event);
    const target = laneWindow.visible[laneIndex + direction];
    if (!(direction && target && canMove(row)) || busy) {
      return;
    }
    event.preventDefault();
    move(row, target.value).catch(() => undefined);
  };
  const cardKeyboardProps = (
    row: Record<string, unknown>,
    laneIndex: number
  ) => {
    if (!canMove(row)) {
      return {};
    }
    return {
      tabIndex: 0,
      "aria-keyshortcuts": "Alt+Shift+ArrowLeft Alt+Shift+ArrowRight",
      onKeyDown: (event: KeyboardEvent<HTMLElement>) =>
        keyboardMove(row, laneIndex, event),
    };
  };
  const drop = (target: string) => {
    const row = state.lanes
      .flatMap((lane) => lane.rows)
      .find((item) => rowId(item) === dragged.current);
    dragged.current = undefined;
    if (row) {
      move(row, target).catch(() => undefined);
    }
  };

  const nameOf = (row: Record<string, unknown>, id: string) =>
    fieldText(value(row, id), columnOf(id), locale, row);
  return (
    <div>
      {state.loading && <output>{labels.loading}</output>}
      {state.error && (
        <div role="alert">
          {state.error}
          <button
            onClick={() => {
              session.current?.load();
            }}
            type="button"
          >
            {labels.retry}
          </button>
        </div>
      )}
      {!(state.loading || state.error || state.lanes.length) && (
        <p>{labels.empty}</p>
      )}
      {state.moveError ? <p role="alert">{state.moveError}</p> : null}
      <KanbanLanePicker
        lanes={laneWindow.choices}
        onChange={setSelectedLane}
        selected={laneWindow.selected}
      />
      <div
        className="flex gap-3 overflow-x-auto p-3"
        data-kanban-board=""
        ref={boardRef}
      >
        {laneWindow.visible.map((lane, laneIndex) => {
          const limit = cardsPerLane
            ? (laneCardLimits.get(lane.value) ?? cardsPerLane)
            : undefined;
          const buffered = limit !== undefined && lane.rows.length > limit;
          const color = kanbanLaneColor({
            chosen: lanes?.colors?.[lane.value],
            column: groupColumn,
            laneColors,
            value: lane.value,
          });
          return (
            // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Native drop target; focused cards provide keyboard movement.
            <section
              aria-label={lane.label}
              className="yayaw-kanban-lane w-72 shrink-0 rounded-md border bg-muted/20 p-3"
              data-kanban-lane={lane.value}
              key={lane.value}
              {...(kanbanLaneAttributes(color) as { style?: CSSProperties })}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                drop(lane.value);
              }}
            >
              <header className="mb-3 flex items-center justify-between gap-2">
                <KanbanLaneTitle color={color} label={lane.label} />
                <span className="yayaw-kanban-lane-count shrink-0 rounded-full bg-background px-2 py-0.5 text-muted-foreground text-xs tabular-nums">
                  {lane.totalCount}
                </span>
              </header>
              {lane.rows.slice(0, limit).map((row) => (
                // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Native draggable card; focused cards provide keyboard movement.
                <article
                  className="yayaw-kanban-card-surface mb-3 rounded-md border bg-background p-3"
                  {...cardKeyboardProps(row, laneIndex)}
                  aria-busy={state.moving === rowId(row) || undefined}
                  aria-label={nameOf(row, titleId)}
                  data-row-id={rowId(row)}
                  draggable={isDraggable(row)}
                  key={rowId(row)}
                  onDragEnd={() => {
                    dragged.current = undefined;
                    setPressedHandle(undefined);
                  }}
                  onDragStart={(event) => {
                    if (
                      !isDraggable(row) ||
                      isKanbanDragControl(event.target)
                    ) {
                      event.preventDefault();
                      return;
                    }
                    dragged.current = rowId(row);
                  }}
                  onPointerDown={(event) => {
                    setPressedControl(isKanbanDragControl(event.target));
                    setPressedHandle(
                      event.target instanceof Element &&
                        event.target.closest("[data-kanban-drag-handle]")
                        ? rowId(row)
                        : undefined
                    );
                  }}
                >
                  {avatarConfig ? (
                    <RecordAvatar
                      className="float-left mr-2 [--yayaw-avatar-size:1.5rem]"
                      name={nameOf(row, avatarConfig.nameColumn ?? titleId)}
                      shape={avatarConfig.shape}
                      source={
                        avatarConfig.imageColumn
                          ? resolveImageSource(
                              value(row, avatarConfig.imageColumn)
                            )
                          : undefined
                      }
                    />
                  ) : null}
                  <button
                    className="w-full text-left font-medium"
                    disabled={!source.onActivate}
                    onClick={() => source.onActivate?.(row)}
                    type="button"
                  >
                    {fieldText(
                      value(row, titleId),
                      columnOf(titleId),
                      locale,
                      row
                    ) || String(row.id ?? "")}
                  </button>
                  {canMove(row) && !dragFromCard ? (
                    <span
                      aria-hidden="true"
                      className="cursor-grab"
                      data-kanban-drag-handle=""
                    >
                      <GripVertical size={16} />
                    </span>
                  ) : null}
                  <dl>
                    {propertyIds
                      .filter((id) => id !== titleId)
                      .slice(0, maxProperties || undefined)
                      .map((id) => {
                        const column = columnOf(id);
                        const cell = value(row, id);
                        return (
                          <div key={id}>
                            <dt className="text-muted-foreground text-xs">
                              {column?.header ?? id}
                            </dt>
                            <dd className="text-sm">
                              {column ? (
                                <DataTypeCell
                                  column={column}
                                  row={row}
                                  value={cell}
                                />
                              ) : (
                                String(cell ?? "")
                              )}
                            </dd>
                          </div>
                        );
                      })}
                  </dl>
                </article>
              ))}
              {lane.loading && <output>{labels.loading}</output>}
              {lane.error && <p role="alert">{lane.error}</p>}
              {!lane.loading &&
                (lane.error || buffered || lane.nextCursor !== null) && (
                  <button
                    onClick={() => {
                      if (!buffered || lane.error) {
                        session.current?.loadLane(lane.value);
                      }
                      if (limit !== undefined && cardsPerLane && !lane.error) {
                        setLaneCardLimits((previous) =>
                          new Map(previous).set(
                            lane.value,
                            limit + cardsPerLane
                          )
                        );
                      }
                    }}
                    type="button"
                  >
                    {lane.error ? labels.retry : labels.loadMore}
                  </button>
                )}
              {!(lane.loading || lane.error) && lane.totalCount === 0 && (
                <p>{labels.empty}</p>
              )}
            </section>
          );
        })}
      </div>
      {arranged.hidden.length > 0 ? (
        <p
          className="px-3 pb-3 text-muted-foreground text-xs"
          data-kanban-hidden-lanes=""
        >
          {translatedOr(t, "views.kanban.hiddenLanes", "Hidden lanes")}:{" "}
          {arranged.hidden.map((lane) => lane.label).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
