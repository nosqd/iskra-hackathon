import type { PublicProduct } from "@iskra/shared";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Button, Table } from "antd";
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
    <section className="flex flex-col gap-4">
      <h1 className="m-0">{m.workspace_catalog()}</h1>
      {query.isError && (
        <Alert
          showIcon
          type="error"
          title={m.request_failed()}
          action={<Button onClick={() => void query.refetch()}>{m.workspace_retry()}</Button>}
        />
      )}
      <Table<PublicProduct>
        rowKey="id"
        dataSource={query.data ?? []}
        loading={query.isPending}
        columns={[
          { title: m.ops_product(), dataIndex: "name" },
          { title: m.orders_sku(), dataIndex: "sku", width: 120 },
          {
            title: m.ops_unit_price(),
            width: 120,
            render: (_, product) => formatPrice(product.priceMinor),
          },
        ]}
        className="workspace-data-table"
        scroll={{ x: 465 }}
        tableLayout="fixed"
      />
    </section>
  );
}
