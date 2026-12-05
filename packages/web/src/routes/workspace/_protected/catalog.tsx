import type { PublicProduct } from "@iskra/shared";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Table } from "antd";
import { formatPrice } from "../../../features/store/format";
import { CatalogTable } from "../../../features/workspace/catalog/CatalogTable";
import { internalCatalogOptions } from "../../../features/workspace/queries";
import { sessionOptions } from "../../../lib/session";
import { m } from "../../../paraglide/messages.js";

export const Route = createFileRoute("/workspace/_protected/catalog")({
  component: WorkspaceCatalog,
});

function WorkspaceCatalog() {
  const { credentials } = Route.useRouteContext();
  const { data: session } = useSuspenseQuery(sessionOptions(credentials));
  return session.permissions.includes("catalog:manage") ? <CatalogTable /> : <ReadOnlyCatalog />;
}

function ReadOnlyCatalog() {
  const { credentials } = Route.useRouteContext();
  const query = useQuery(internalCatalogOptions(credentials));
  return (
    <section>
      <h1 className="mt-0">{m.workspace_catalog()}</h1>
      {query.isError && <Alert type="error" title={m.request_failed()} />}
      <Table<PublicProduct>
        rowKey="id"
        dataSource={query.data ?? []}
        loading={query.isPending}
        columns={[
          { title: m.ops_product(), dataIndex: "name" },
          { title: m.orders_sku(), dataIndex: "sku" },
          { title: m.ops_unit_price(), render: (_, product) => formatPrice(product.priceMinor) },
        ]}
        scroll={{ x: "max-content" }}
      />
    </section>
  );
}
