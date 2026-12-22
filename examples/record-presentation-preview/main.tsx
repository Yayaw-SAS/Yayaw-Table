import "./style.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/react";
import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import { AssetsExample } from "../assets-react";
import { DashboardExample } from "../dashboard-react";
import { DataTypesExample } from "../data-types-react";
import { DefaultSortExample } from "../default-sort-react";
import { FeedExample } from "../feed-react";
import { FieldTypesExample } from "../field-types-react";
import { FormExample } from "../form-react";
import { LayersExample } from "../layers-react";
import { ProductsExample } from "../products-react";
import { RecordFormExample } from "../record-form-react";
import { RecordInPageExample, RecordPageExample } from "../record-page-react";
import { RecordPresentationExample } from "../record-presentation-react";
import { ScreenExample } from "../screen-react";
import { ServerKanbanExample } from "../server-kanban-react";
import {
  ValueFormatsDashboardExample,
  ValueFormatsExample,
} from "../value-formats-react";
import { ViewsExample } from "../views-react";

const client = new QueryClient();
const example = new URLSearchParams(window.location.search).get("example");
const renderExample = () => {
  if (example === "server-kanban") {
    return <ServerKanbanExample />;
  }
  if (example === "views") {
    return <ViewsExample />;
  }
  if (example === "assets") {
    return <AssetsExample />;
  }
  if (example === "products") {
    return <ProductsExample />;
  }
  if (example === "assets-fallback") {
    return <AssetsExample scopes={false} />;
  }
  if (example === "views-fallback") {
    return <ViewsExample aggregate={false} />;
  }
  if (example === "dashboard") {
    return <DashboardExample />;
  }
  if (example === "screen") {
    return <ScreenExample />;
  }
  if (example === "default-sort") {
    return <DefaultSortExample />;
  }
  if (example === "feed") {
    return <FeedExample />;
  }
  if (example === "formats") {
    return <ValueFormatsExample />;
  }
  if (example === "layers") {
    return <LayersExample />;
  }
  if (example === "record-form") {
    return <RecordFormExample />;
  }
  if (example === "record-page") {
    return <RecordPageExample />;
  }
  if (example === "record-page-header") {
    return <RecordInPageExample />;
  }
  if (example === "data-types") {
    return <DataTypesExample />;
  }
  if (example === "field-types") {
    return <FieldTypesExample />;
  }
  if (example === "formats-dashboard") {
    return <ValueFormatsDashboardExample />;
  }
  return <RecordPresentationExample />;
};
// `?theme=dark` previews the dark tokens.
if (new URLSearchParams(window.location.search).get("theme") === "dark") {
  document.documentElement.classList.add("dark");
}
const root = document.getElementById("root");
if (root && example === "form") {
  // The standalone form needs none of the table's providers.
  createRoot(root).render(<FormExample />);
} else if (root) {
  createRoot(root).render(
    <QueryClientProvider client={client}>
      <NuqsAdapter>
        <div>{renderExample()}</div>
        <Toaster />
      </NuqsAdapter>
    </QueryClientProvider>
  );
}
