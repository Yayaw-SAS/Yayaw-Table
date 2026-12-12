import { createRecordActivity } from "./record-activity";

("use client");

import { Archive, Send } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { DataTable } from "../src/components/ui/yayaw-table/components/data-table";
import { defineTableConfig } from "../src/components/ui/yayaw-table/config/helpers";
import type { TableActions } from "../src/components/ui/yayaw-table/providers/table-provider";
import type { RecordPresentation } from "../src/components/ui/yayaw-table/utils/record-presentation";
import {
  presentationActionAppearance,
  presentationBulkEdit,
  presentationColumns,
  presentationDetails,
  presentationForm,
  presentationGallery,
  presentationReminder,
  presentationRowActions,
  presentationRows,
  recordOptionColumns,
  recordOptionViews,
} from "./record-presentation";

/** Open a record, edit it in place, or select several rows for the shared bulk surface. */
export function RecordPresentationExample() {
  const params = new URLSearchParams(window.location.search);
  const customActions = params.get("actions") === "custom";
  const recordOptions = params.has("recordOptions");
  const [lastAction, setLastAction] = useState("");
  const [desktop, setDesktop] = useState<RecordPresentation>(
    (params.get("desktop") as RecordPresentation) || "drawer"
  );
  const [mobile, setMobile] = useState<RecordPresentation>(
    (params.get("mobile") as RecordPresentation) || "drawer"
  );
  const [rows, setRows] = useState<Record<string, unknown>[]>(
    structuredClone(presentationRows)
  );
  const current = useRef(rows);
  const config = useMemo(
    () =>
      defineTableConfig({
        id: "record-presentation",
        presentation: { desktop, mobile },
        columns: {
          definitions: recordOptions
            ? recordOptionColumns
            : presentationColumns,
          order: presentationColumns.map((column) => column.id),
          visible: ["name", "category", "status", "price", "active"],
          mandatory: [],
        },
        table: {
          syncUrl: false,
          gallery: presentationGallery,
          coloredTags: false,
          filterBarColumns: ["category"],
          showFilterBar: true,
          defaultDisplayMode: "gallery",
          rowClickMode: "activate",
          bulkEdit: presentationBulkEdit,
          displayModes: ["table", "gallery", "kanban", "list"],
          ...(recordOptions ? { viewTabs: true } : {}),
          // Cards move between lanes when pressed anywhere, not only by the grip.
          kanban: {
            groupBy: "status",
            allowDragUpdate: true,
            dragFromCard: true,
          },
          ...(customActions
            ? {
                ...presentationActionAppearance,
                rowActionAppearance: {
                  ...presentationActionAppearance.rowActionAppearance,
                  delete: {
                    ...presentationActionAppearance.rowActionAppearance.delete,
                    icon: Archive,
                  },
                },
                bulkActionAppearance: {
                  delete: {
                    ...presentationActionAppearance.bulkActionAppearance.delete,
                    icon: Archive,
                  },
                },
              }
            : {}),
        },
        translations: { namespace: "records", keys: { title: "Products" } },
      }),
    [customActions, desktop, mobile, recordOptions]
  );
  const [activity] = useState(() =>
    createRecordActivity(presentationRows, (next) => {
      current.current = next;
      setRows(next);
    })
  );
  const actions = useMemo<TableActions>(
    () => ({
      ...activity,
      list: () =>
        Promise.resolve({
          data: current.current,
          meta: { pageCount: 1, totalCount: current.current.length },
        }),
    }),
    [activity]
  );
  const rowActions = useMemo(
    () => [
      {
        ...presentationRowActions.draft,
        onClick: async (row: Record<string, unknown>) =>
          (await activity.update(String(row.id), { status: "Draft" })).success,
      },
      {
        ...presentationRowActions.price,
        onClick: async (
          row: Record<string, unknown>,
          values?: Record<string, unknown>
        ) =>
          (
            await activity.update(String(row.id), {
              price: Number(values?.price),
            })
          ).success,
      },
    ],
    [activity]
  );
  const bulkActions = useMemo(
    () => [
      {
        ...presentationReminder,
        icon: Send,
        onClick: ({
          readyRows = [],
          params: values,
        }: {
          readyRows?: Record<string, unknown>[];
          params?: Record<string, unknown>;
        }) => {
          setLastAction(
            `Reminder "${String(values?.message)}" sent to ${readyRows.length} products`
          );
          return { success: true, message: "Reminder sent" };
        },
      },
    ],
    [setLastAction]
  );
  const details = useMemo(
    () => ({
      ...presentationDetails,
      history: activity.history,
      headerActions: recordOptions
        ? [
            {
              id: "archive-preview",
              label: "Preview archive",
              variant: "destructive" as const,
              icon: <Archive aria-hidden="true" size={16} />,
              handler: (row: Record<string, unknown>) => {
                setLastAction(`Archive preview for ${String(row.name)}`);
              },
            },
          ]
        : undefined,
      labels: {
        deleteDescription:
          "Move this demo record to the trash. Ctrl/Cmd+Z restores it.",
      },
    }),
    [activity, recordOptions]
  );
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="space-y-2">
        <p className="text-muted-foreground text-sm">YaYaw Table · React</p>
        <h1 className="font-semibold text-2xl">Record presentation</h1>
        <p className="text-muted-foreground text-sm">
          Open a product to view and edit it. Select multiple products to edit
          shared properties. Ctrl/Cmd+D duplicates the selection. Ctrl/Cmd+A
          selects records; Ctrl/Cmd+Z undoes your latest change, including
          deletion.
        </p>
      </header>
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm">
          Desktop{" "}
          <select
            aria-label="Desktop presentation"
            className="rounded-md border bg-background px-3 py-2"
            onChange={(event) =>
              setDesktop(event.target.value as RecordPresentation)
            }
            value={desktop}
          >
            <option value="drawer">Drawer</option>
            <option value="modal">Modal</option>
            <option value="inline">Inline</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          Mobile{" "}
          <select
            aria-label="Mobile presentation"
            className="rounded-md border bg-background px-3 py-2"
            onChange={(event) =>
              setMobile(event.target.value as RecordPresentation)
            }
            value={mobile}
          >
            <option value="drawer">Drawer</option>
            <option value="modal">Modal</option>
            <option value="inline">Inline</option>
          </select>
        </label>
      </div>
      {recordOptions || lastAction ? (
        <output data-example-action="">{lastAction}</output>
      ) : null}
      <DataTable
        customBulkActions={bulkActions}
        details={details}
        getFormConfig={() => presentationForm}
        getRowId={(row) => String(row.id)}
        getTableActions={() => actions}
        getTableConfig={() => config}
        initialData={rows}
        initialPageCount={1}
        initialRowCount={rows.length}
        initialViews={recordOptions ? recordOptionViews : undefined}
        initialViewsLoaded={recordOptions}
        onRedoActivity={activity.redo}
        onRevertActivity={activity.revert}
        rowActions={rowActions}
        tableType={config.id}
      />
    </main>
  );
}
