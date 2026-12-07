"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "../providers/table-provider";
import { translatedOr } from "../providers/translation-cache";

export function KanbanLanePicker({
  lanes,
  selected,
  onChange,
}: {
  lanes: readonly { label: string; value: string }[];
  selected?: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslations();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  if (lanes.length === 0) {
    return null;
  }
  const french = locale.startsWith("fr");
  const needle = query.trim().toLocaleLowerCase(locale);
  const choices = lanes.filter(
    (lane) =>
      lane.value === selected ||
      lane.label.toLocaleLowerCase(locale).includes(needle)
  );
  return (
    <div className="flex flex-wrap gap-2 px-3 pt-3 text-sm">
      <input
        aria-label={translatedOr(
          t,
          "views.kanban.searchLanes",
          french ? "Rechercher une colonne" : "Find a lane"
        )}
        className="rounded border bg-background p-1"
        onChange={(event) => setQuery(event.target.value)}
        placeholder={translatedOr(
          t,
          "views.kanban.searchLanes",
          french ? "Rechercher une colonne" : "Find a lane"
        )}
        type="search"
        value={query}
      />
      <label className="flex items-center gap-2">
        {translatedOr(
          t,
          "views.kanban.moreLanes",
          french ? "Colonnes supplémentaires" : "Additional lanes"
        )}{" "}
        ({lanes.length - 1})
        <select
          className="rounded border bg-background p-1"
          onChange={(event) => {
            onChange(event.target.value);
            setQuery("");
          }}
          value={selected}
        >
          {choices.map((lane) => (
            <option key={lane.value} value={lane.value}>
              {lane.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
