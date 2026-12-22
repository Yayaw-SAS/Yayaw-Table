import { createApp } from "vue";
import App from "./App.vue";
import AssetsExample from "./AssetsExample.vue";
import DashboardExample from "./DashboardExample.vue";
import DefaultSortExample from "./DefaultSortExample.vue";
import FeedExample from "./FeedExample.vue";
import FieldTypesExample from "./FieldTypesExample.vue";
import FormExample from "./FormExample.vue";
import LayersExample from "./LayersExample.vue";
import ProductsExample from "./ProductsExample.vue";
import RecordDetailsExample from "./RecordDetailsExample.vue";
import RecordFormExample from "./RecordFormExample.vue";
import RecordInPageExample from "./RecordInPageExample.vue";
import RecordPageExample from "./RecordPageExample.vue";
import ScreenExample from "./ScreenExample.vue";
import ValueFormatsDashboardExample from "./ValueFormatsDashboardExample.vue";
import ValueFormatsExample from "./ValueFormatsExample.vue";
import ViewsExample from "./ViewsExample.vue";
import "../src/styles.css";

const example = new URLSearchParams(window.location.search).get("example");
// `?theme=dark` previews the dark tokens.
if (new URLSearchParams(window.location.search).get("theme") === "dark") {
  document.documentElement.classList.add("dark");
}
const examples = {
  dashboard: DashboardExample,
  "default-sort": DefaultSortExample,
  assets: AssetsExample,
  feed: FeedExample,
  "field-types": FieldTypesExample,
  form: FormExample,
  formats: ValueFormatsExample,
  layers: LayersExample,
  products: ProductsExample,
  "formats-dashboard": ValueFormatsDashboardExample,
  "record-details": RecordDetailsExample,
  "record-form": RecordFormExample,
  "record-page": RecordPageExample,
  "record-page-header": RecordInPageExample,
  screen: ScreenExample,
  views: ViewsExample,
};
// The views example without `aggregate`: charts fall back to the rows the list returns.
if (example === "assets-fallback") {
  createApp(AssetsExample, { scopes: false }).mount("#app");
} else if (example === "views-fallback") {
  createApp(ViewsExample, { aggregate: false }).mount("#app");
} else {
  createApp(examples[example as keyof typeof examples] ?? App).mount("#app");
}
