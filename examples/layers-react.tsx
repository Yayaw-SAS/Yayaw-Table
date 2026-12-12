"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "../src/components/ui/button";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../src/components/ui/select";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
} from "../src/components/ui/tooltip";
import { DateInput } from "../src/components/ui/yayaw-table/components/field-kit/date-input";
import { useFieldEditor } from "../src/components/ui/yayaw-table/components/field-kit/use-field-editor";
import {
  SelectContent,
  TooltipContent,
} from "../src/components/ui/yayaw-table/components/layers/layered-content";
import { RecordSurface } from "../src/components/ui/yayaw-table/components/records/record-surface";
import {
  defaultTranslations,
  TableProvider,
} from "../src/components/ui/yayaw-table/providers/table-provider";
import { LAYER_CHOICES, layerLabels, layersLocale } from "./layers";

function DrawerFields({ locale }: { locale: string }) {
  const labels = layerLabels(locale);
  const [choice, setChoice] = useState<string | null>(null);
  const [due, setDue] = useState<unknown>("2027-03-15");
  const column = useMemo(() => ({ type: "date" }), []);
  const spec = useFieldEditor(column, { surface: "form" });
  return (
    <div className="grid gap-3 p-4" data-layers-drawer="">
      <label className="grid gap-1 text-sm" htmlFor="layers-choice">
        {labels.choice}
        <Select
          onValueChange={(value) => setChoice(value as string)}
          value={choice}
        >
          <SelectTrigger data-layers-select="" id="layers-choice">
            <SelectValue placeholder={labels.choose} />
          </SelectTrigger>
          <SelectContent>
            {LAYER_CHOICES.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      <label className="grid gap-1 text-sm" htmlFor="layers-due">
        {labels.due}
        <DateInput
          id="layers-due"
          onValueChange={setDue}
          spec={spec}
          value={due}
        />
      </label>
      <output data-layers-value="">{`${choice ?? ""} ${String(due ?? "")}`}</output>
    </div>
  );
}

/**
 * Layers: a list in a drawer in a modal, a date picker in that drawer, a
 * tooltip on a sticky footer and a toast above them (`?example=layers`,
 * `&locale=fr`). `e2e/layers.spec.ts` checks each one is on top and that
 * Escape closes one layer at a time.
 */
export function LayersExample() {
  const locale = layersLocale(window.location.search);
  const labels = layerLabels(locale);
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  return (
    <TableProvider
      locale={locale}
      tableId="layers"
      translations={defaultTranslations}
    >
      <TooltipProvider>
        <main className="min-h-[150vh] p-6">
          <h1 className="font-semibold text-xl">{labels.title}</h1>
          <Button
            data-layers-open-modal=""
            onClick={() => setModal(true)}
            type="button"
          >
            {labels.openModal}
          </Button>
          {modal ? (
            <RecordSurface
              onClose={() => setModal(false)}
              presentation="modal"
              title={labels.modal}
            >
              <div className="grid gap-3 p-4" data-layers-modal="">
                <h2>{labels.modal}</h2>
                <Button
                  data-layers-open-drawer=""
                  onClick={() => setDrawer(true)}
                  type="button"
                >
                  {labels.openDrawer}
                </Button>
                <Button
                  data-layers-toast=""
                  onClick={() => toast(labels.toast)}
                  type="button"
                  variant="outline"
                >
                  {labels.showToast}
                </Button>
                {drawer ? (
                  <RecordSurface
                    onClose={() => setDrawer(false)}
                    presentation="drawer"
                    title={labels.drawer}
                  >
                    <DrawerFields locale={locale} />
                  </RecordSurface>
                ) : null}
              </div>
            </RecordSurface>
          ) : null}
          <footer
            className="sticky bottom-0 flex justify-end border-t bg-background p-3"
            data-layers-footer=""
            style={{ zIndex: "var(--z-sticky, 10)" }}
          >
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button data-layers-tooltip="" type="button" variant="ghost">
                    {labels.help}
                  </Button>
                }
              />
              <TooltipContent>{labels.tooltip}</TooltipContent>
            </Tooltip>
          </footer>
        </main>
      </TooltipProvider>
    </TableProvider>
  );
}
