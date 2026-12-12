"use client";

// The record form outside a table: sections, choices, follow-ups, computed
// values, an inline collection and creation from a field's search.
import { useEffect, useState } from "react";
import { RecordForm } from "../src/components/ui/yayaw-table/components/forms/record-form";
import type { FormConfig } from "../src/components/ui/yayaw-table/components/forms/types";
import {
  companyOptions,
  createCompany,
  recordFormDemoFields,
  recordFormDemoParams,
  recordFormDemoRecord,
  recordFormDemoSteps,
  similarCompanies,
} from "./record-form-demo";

const SAVE_DELAY_MS = 300;
const wait = () => new Promise((resolve) => setTimeout(resolve, SAVE_DELAY_MS));

function demoConfig(
  params: ReturnType<typeof recordFormDemoParams>
): FormConfig {
  return {
    id: "projects",
    createAnother: !params.edit,
    saveMode: params.edit ? "auto" : "explicit",
    steps: params.steps ? recordFormDemoSteps : undefined,
    fields: [
      ...recordFormDemoFields.slice(0, 5),
      {
        name: "company",
        label: "Company",
        type: "select",
        section: "Client",
        options: companyOptions(),
        create: {
          canCreate: !params.denied,
          itemLabel: "company",
          findSimilar: (label) => similarCompanies(label),
          onCreate: async ({ label }) => {
            await wait();
            return createCompany(label);
          },
        },
      },
      ...recordFormDemoFields.slice(5),
    ],
  };
}

/** `?example=record-form` (`&steps=1` a wizard, `&mode=edit` auto-save, `&create=denied`, `&lang=fr`). */
export function RecordFormExample() {
  const [params] = useState(() => recordFormDemoParams(window.location.search));
  const [config] = useState(() => demoConfig(params));
  const [saved, setSaved] = useState<Record<string, unknown>>();
  useEffect(() => {
    document.documentElement.lang = params.locale;
  }, [params.locale]);
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-8 sm:px-6">
      <header className="grid gap-1">
        <h1 className="font-semibold text-2xl">Record form</h1>
        <p className="text-muted-foreground text-sm">
          <code>RecordForm</code> outside a table, with the form experience.
        </p>
      </header>
      <RecordForm
        config={config}
        initialValues={params.edit ? recordFormDemoRecord : undefined}
        locale={params.locale}
        mode={params.edit ? "edit" : "create"}
        onSavePatch={async (patch) => {
          await wait();
          setSaved((current) => ({ ...current, ...patch }));
          return { success: true };
        }}
        onSubmit={async (values) => {
          await wait();
          setSaved(values);
          return { success: true };
        }}
        title={params.edit ? "Edit project" : "New project"}
      />
      {saved ? (
        <section
          aria-labelledby="record-demo-result"
          className="grid gap-2 rounded-lg border bg-muted/40 p-4"
          data-demo-result
        >
          <h2 className="font-medium text-sm" id="record-demo-result">
            Saved values
          </h2>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-md bg-background p-3 text-xs">
            {JSON.stringify(saved, null, 2)}
          </pre>
        </section>
      ) : null}
    </main>
  );
}
