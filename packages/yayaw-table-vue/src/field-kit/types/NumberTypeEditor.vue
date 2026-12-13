<script setup lang="ts">
import { computed, ref, useId } from "vue";
import type { FieldKitColumn } from "../../field-kit";
import {
  measureParts,
  measureStoresUnit,
  moneyParts,
  moneyStoresCurrency,
  priceOrPercentParts,
  rangeParts,
  typeChoices,
  unitLabel,
} from "../../field-types/registry";
import { currencyCode } from "../../value-format";
import FormattedInput from "../FormattedInput.vue";
import {
  describedByIds,
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
  usePartSpec,
} from "./use-field-type";

/**
 * The numeric field types: an amount with its currency (`money`), two
 * bounds (`range`), an amount or a percentage (`priceOrPercent`), a number
 * in a unit (`measure`) and a time of day (`time`). The React
 * `MoneyEditor`, `RangeEditor`, `PriceOrPercentEditor`, `MeasureEditor` and
 * `TimeEditor`.
 */
const props = defineProps<
  FieldTypeEditorBaseProps & {
    type: "measure" | "money" | "priceOrPercent" | "range" | "time";
  }
>();
const emit = defineEmits<{ change: [value: unknown] }>();
const t = useFieldTypeLabel();
const options = computed(() => props.options ?? {});
const surface = computed(() => props.surface ?? "form");
const typing = ref<string>();
const errorId = `yayaw-type-${useId()}-typing`;
const describedBy = computed(() =>
  describedByIds(props.describedBy, typing.value && errorId)
);
const onInvalid = (_text: string, message: string): void => {
  typing.value = message;
};
const source = computed(() => props.values ?? props.row);

// money
const money = computed(() => moneyParts(props.value, options.value, source.value));
const currencies = computed(() => typeChoices(options.value.currencies));
const storesCurrency = computed(() => moneyStoresCurrency(options.value));
const currency = computed(
  () => money.value.currency ?? currencies.value[0]?.value
);
const canPickCurrency = computed(
  () =>
    currencies.value.length > 0 &&
    (storesCurrency.value ||
      Boolean(options.value.currencyColumn && props.setFieldValue))
);
const pickCurrency = (code: string): void => {
  if (storesCurrency.value) {
    emit("change", { amount: money.value.amount, currency: code });
  } else if (options.value.currencyColumn) {
    props.setFieldValue?.(options.value.currencyColumn, code);
  }
};

// range
const range = computed(() => rangeParts(props.value));
const setBound = (key: "max" | "min", next: unknown): void => {
  typing.value = undefined;
  const bounds = {
    ...range.value,
    [key]: typeof next === "number" ? next : null,
  };
  emit("change", bounds.min === null && bounds.max === null ? null : bounds);
};

// priceOrPercent
const price = computed(() => priceOrPercentParts(props.value, options.value));
const priceCurrency = computed(
  () => moneyParts(0, options.value, props.row).currency
);
const setPrice = (kind: "amount" | "percent", next: number | null): void =>
  emit("change", { kind, value: next });

// measure
const measure = computed(() =>
  measureParts(props.value, options.value, source.value)
);
const units = computed(() => typeChoices(options.value.units));
const storesUnit = computed(() => measureStoresUnit(options.value));
const unit = computed(() => measure.value.unit ?? units.value[0]?.value);
const setMeasure = (next: number | null, nextUnit = unit.value): void =>
  emit("change", storesUnit.value ? { value: next, unit: nextUnit } : next);

const column = computed<FieldKitColumn>(() => {
  const decimals = options.value.decimals;
  switch (props.type) {
    case "money":
      return {
        type: "number",
        valueFormat: currency.value
          ? { id: "money", options: { currency: currency.value, decimals } }
          : { id: "number", options: { decimals: decimals ?? 2 } },
      };
    case "priceOrPercent": {
      if (price.value.kind === "percent") {
        return {
          type: "number",
          valueFormat: { id: "number", options: { suffix: "%" } },
        };
      }
      return {
        type: "number",
        valueFormat: priceCurrency.value
          ? { id: "money", options: { currency: priceCurrency.value } }
          : "number",
      };
    }
    case "measure":
      return {
        type: "number",
        valueFormat: {
          id: "number",
          options: {
            decimals,
            suffix: storesUnit.value
              ? undefined
              : unitLabel(unit.value, options.value, "en") || undefined,
          },
        },
      };
    case "time":
      return { type: "time", valueFormat: "time" };
    default:
      return {
        type: "number",
        valueFormat: options.value.valueFormat ?? "number",
      };
  }
});
const spec = usePartSpec(column, () => ({
  surface: surface.value,
  row: props.row,
  bounds:
    props.type === "priceOrPercent" && price.value.kind === "percent"
      ? { min: 0, max: 100 }
      : options.value,
}));
const numberOf = (next: unknown): number | null =>
  typeof next === "number" ? next : null;
const onAmount = (next: unknown): void => {
  typing.value = undefined;
  const amount = numberOf(next);
  emit(
    "change",
    storesCurrency.value ? { amount, currency: currency.value } : amount
  );
};
const onTime = (next: unknown): void => {
  typing.value = undefined;
  emit("change", next === "" ? null : next);
};
</script>

<template>
  <div class="yayaw-field-type" :data-field-type="type" data-slot="field-type-editor">
    <div v-if="type === 'money'" class="yayaw-field-type-row">
      <FormattedInput
        :id="id"
        :spec="spec"
        :value="money.amount"
        :label="`${label} – ${t('types.amount')}`"
        :disabled="disabled"
        :required="required"
        :invalid="invalid || Boolean(typing)"
        :described-by="describedBy"
        @change="onAmount"
        @invalid-text="onInvalid"
      />
      <select
        v-if="currencies.length"
        class="yayaw-select yayaw-field-type-side"
        data-field-type-currency=""
        :aria-label="`${label} – ${t('types.currency')}`"
        :disabled="disabled || !canPickCurrency"
        :value="currencyCode(currency) ?? ''"
        @change="pickCurrency(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="choice in currencies" :key="choice.value" :value="choice.value">
          {{ choice.label ?? choice.value }}
        </option>
      </select>
    </div>
    <fieldset v-else-if="type === 'range'" class="yayaw-field-type-row yayaw-field-type-fieldset">
      <legend class="yayaw-sr-only">{{ label }}</legend>
      <FormattedInput
        :id="id"
        data-range-bound="min"
        :spec="spec"
        :value="range.min"
        :label="`${label} – ${t('types.min')}`"
        :placeholder="t('types.min')"
        :disabled="disabled"
        :invalid="invalid"
        :described-by="describedBy"
        @change="setBound('min', $event)"
        @invalid-text="onInvalid"
      />
      <span aria-hidden="true" class="yayaw-field-type-separator">–</span>
      <FormattedInput
        data-range-bound="max"
        :spec="spec"
        :value="range.max"
        :label="`${label} – ${t('types.max')}`"
        :placeholder="t('types.max')"
        :disabled="disabled"
        :invalid="invalid"
        :described-by="describedBy"
        @change="setBound('max', $event)"
        @invalid-text="onInvalid"
      />
    </fieldset>
    <div v-else-if="type === 'priceOrPercent'" class="yayaw-field-type-row">
      <fieldset class="yayaw-field-type-toggle" :aria-label="`${label} – ${t('types.kindToggle')}`">
        <button
          v-for="kind in (['amount', 'percent'] as const)"
          :key="kind"
          type="button"
          class="yayaw-button yayaw-button-ghost"
          :data-kind="kind"
          :aria-pressed="price.kind === kind"
          :disabled="disabled"
          @click="setPrice(kind, price.value)"
        >
          {{ kind === "percent" ? "%" : (priceCurrency ?? t("types.kindAmount")) }}
          <span class="yayaw-sr-only">{{ t(kind === "percent" ? "types.kindPercent" : "types.kindAmount") }}</span>
        </button>
      </fieldset>
      <FormattedInput
        :id="id"
        :spec="spec"
        :value="price.value"
        :label="`${label} – ${t(price.kind === 'percent' ? 'types.kindPercent' : 'types.kindAmount')}`"
        :disabled="disabled"
        :invalid="invalid"
        :described-by="describedBy"
        @change="typing = undefined; setPrice(price.kind, numberOf($event))"
        @invalid-text="onInvalid"
      />
    </div>
    <div v-else-if="type === 'measure'" class="yayaw-field-type-row">
      <FormattedInput
        :id="id"
        :spec="spec"
        :value="measure.value"
        :label="label"
        :disabled="disabled"
        :invalid="invalid"
        :described-by="describedBy"
        @change="typing = undefined; setMeasure(numberOf($event))"
        @invalid-text="onInvalid"
      />
      <select
        v-if="storesUnit"
        class="yayaw-select yayaw-field-type-side"
        :aria-label="`${label} – ${t('types.unit')}`"
        :disabled="disabled"
        :value="unit ?? ''"
        @change="setMeasure(measure.value, ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="choice in units" :key="choice.value" :value="choice.value">
          {{ choice.label ?? choice.value }}
        </option>
      </select>
    </div>
    <FormattedInput
      v-else
      :id="id"
      class="yayaw-field-type-time"
      :spec="spec"
      :value="value"
      :label="label"
      :disabled="disabled"
      :required="required"
      :invalid="invalid || Boolean(typing)"
      :described-by="describedBy"
      @change="onTime"
      @invalid-text="onInvalid"
    />
    <p v-if="typing" :id="errorId" class="yayaw-field-error" data-slot="field-type-part-error">{{ typing }}</p>
  </div>
</template>
