import { useQuery } from "@tanstack/react-query";
import { Link, useRouteContext } from "@tanstack/react-router";
import { Alert, Button, Card, Skeleton, Statistic, Table } from "antd";
import { m } from "../../../paraglide/messages.js";
import { internalCatalogOptions, overviewOptions, useWorkspaceCredentials } from "../queries";

const metrics = [
  ["newOrders", m.overview_new_orders],
  ["inProgressOrders", m.overview_in_progress_orders],
  ["readyOrders", m.overview_ready_orders],
  ["completedOrders", m.overview_completed_orders],
] as const;

export function Overview() {
  const credentials = useWorkspaceCredentials();
  const { modules } = useRouteContext({ from: "/workspace/_protected" });
  const production = modules.includes("production");
  const overview = useQuery(overviewOptions(credentials));
  const catalog = useQuery({
    ...internalCatalogOptions(credentials),
    enabled: production && Boolean(overview.data?.shortages.length),
  });
  const products = new Map(catalog.data?.map(({ id, name }) => [id, name]));
  const data = overview.data;

  if (overview.isPending) return <Skeleton active aria-label={m.overview_loading()} />;
  if (!data) {
    return (
      <Alert
        type="error"
        title={m.overview_failed()}
        action={
          <Button loading={overview.isFetching} onClick={() => void overview.refetch()}>
            {m.workspace_retry()}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {overview.isRefetchError && (
        <Alert
          type="warning"
          title={m.overview_stale()}
          action={
            <Button loading={overview.isFetching} onClick={() => void overview.refetch()}>
              {m.workspace_retry()}
            </Button>
          }
        />
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(([key, title]) => (
          <Card key={key} size="small">
            <Statistic title={title()} value={data[key]} />
          </Card>
        ))}
      </div>
      {production && (
        <section>
          <h2 className="mt-0">{m.ops_active_shortages()}</h2>
          <Table
            rowKey={(row) => `${row.orderId}:${row.productId}`}
            dataSource={data.shortages}
            locale={{ emptyText: m.overview_no_shortages() }}
            scroll={{ x: "max-content" }}
            columns={[
              {
                title: m.ops_number(),
                render: (_, row) => (
                  <Link to="/workspace/orders" search={{ order: row.orderId }}>
                    {row.orderNumber}
                  </Link>
                ),
              },
              {
                title: m.ops_product(),
                render: (_, row) => products.get(row.productId) ?? row.productId,
              },
              { title: m.ops_shortage(), dataIndex: "quantity", align: "right" },
            ]}
          />
        </section>
      )}
    </div>
  );
}
