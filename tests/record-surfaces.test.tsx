import "./setup-dom";
import { afterEach, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { createStore, Provider } from "jotai";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { act, type ReactNode, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DataTable } from "../src/components/ui/yayaw-table/components/data-table";
import {
  RecordDetails,
  type RecordDetailsProps,
} from "../src/components/ui/yayaw-table/components/details/record-details";
import type { RecordDetailsForm } from "../src/components/ui/yayaw-table/components/details/standalone-record-editing";
import { RecordForm } from "../src/components/ui/yayaw-table/components/forms/record-form";
import { defineTableConfig } from "../src/components/ui/yayaw-table/config/helpers";
import type { RecordDetailsConfig } from "../src/components/ui/yayaw-table/utils/record-details";
import { recordSurfacesSuite } from "./record-surfaces-suite";

const roots: Root[] = [];
const clients: QueryClient[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(() => root.unmount());
  }
  for (const client of clients.splice(0)) {
    client.clear();
  }
  document.body.replaceChildren();
});
const settle = (delay = 60) =>
  new Promise((resolve) => setTimeout(resolve, delay));
const run = async (action: () => unknown) => {
  await act(async () => {
    await action();
    await settle();
  });
};
const render = async (node: ReactNode) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  await run(() => root.render(node));
  return host;
};
const tableConfig = defineTableConfig({
  id: "people",
  presentation: "inline",
  columns: {
    definitions: [{ id: "name", header: "Name", type: "text" }],
    visible: ["name"],
    order: ["name"],
    mandatory: [],
  },
  table: {
    allowEdit: true,
    enableRowClickEdit: true,
    enableRowSelection: false,
    rowClickMode: "edit",
    syncUrl: false,
  },
  translations: { namespace: "people", keys: {} },
});

function EditableDetails({
  record,
  ...props
}: Omit<RecordDetailsProps, "onClose" | "row"> & {
  record: Record<string, unknown>;
}) {
  const [row, setRow] = useState(record);
  return (
    <RecordDetails
      {...props}
      onClose={() => undefined}
      onSaved={(patch) => setRow((current) => ({ ...current, ...patch }))}
      renderField={(field, value) =>
        field.id === "owner" ? <a href="/owner">{String(value)}</a> : undefined
      }
      row={row}
    />
  );
}

recordSurfacesSuite(test, {
  act: run,
  openForm: async (surface, { config, record, save }) => {
    const form = config as unknown as RecordDetailsForm;
    if (surface === "standalone") {
      await render(
        <RecordForm
          config={form}
          initialValues={record}
          locale="en"
          mode="edit"
          onSubmit={save}
        />
      );
      return;
    }
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    clients.push(client);
    const host = await render(
      <Provider store={createStore()}>
        <NuqsTestingAdapter hasMemory>
          <DataTable
            details={{}}
            enableToolbar={false}
            getFormConfig={
              ((_type: string, context: never) =>
                typeof form === "function" ? form(context) : form) as never
            }
            getTableActions={() => ({
              list: async () => ({
                data: [record],
                meta: { pageCount: 1, totalCount: 1 },
              }),
              update: async (_id: string, patch: Record<string, unknown>) =>
                await save(patch),
            })}
            getTableConfig={() => tableConfig}
            initialData={[record]}
            initialPageCount={1}
            initialRowCount={1}
            queryClient={client}
            tableType="people"
          />
        </NuqsTestingAdapter>
      </Provider>
    );
    await run(async () => {
      host.querySelector<HTMLTableCellElement>("tbody td")?.click();
      await settle(120);
    });
  },
  openDetails: async ({ actionsTarget, details, form, record, save }) => {
    await render(
      <EditableDetails
        actionsTarget={actionsTarget}
        config={details as unknown as RecordDetailsConfig}
        form={form as unknown as RecordDetailsForm}
        locale="en"
        onSavePatch={(patch) => save(patch)}
        record={record}
      />
    );
  },
});
