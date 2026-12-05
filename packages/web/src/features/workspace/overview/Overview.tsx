import { useQuery } from "@tanstack/react-query";
import { Link, useRouteContext } from "@tanstack/react-router";
import { Alert, Button, Card, Empty, Progress, Skeleton, Table, theme, Tooltip } from "antd";
import { sourceLabels } from "../labels";
import { getLocale } from "../../../paraglide/runtime.js";
import { m } from "../../../paraglide/messages.js";
import { internalCatalogOptions, overviewOptions, useWorkspaceCredentials } from "../queries";

const metrics = [
  ["newOrders", m.overview_new_orders],
  ["inProgressOrders", m.overview_in_progress_orders],
  ["readyOrders", m.overview_ready_orders],
  ["completedOrders", m.overview_completed_orders],
  ["cancelledOrders", m.order_status_cancelled],
] as const;

export function Overview() {
  const { token } = theme.useToken();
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

  const total = data.bySource.reduce((sum, item) => sum + item.count, 0);
  return (
    <div className="flex flex-col gap-6">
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
      <div className="overview-metrics">
        {metrics.map(([key, title]) => (
          <div key={key} className="overview-metric">
            <span>{title()}</span>
            <strong>{data[key].toLocaleString(getLocale())}</strong>
          </div>
        ))}
      </div>
      <div className="overview-charts">
        <Card title={m.orders_by_source()}>
          {total ? (
            <ul className="m-0 grid list-none gap-4 p-0">
              {data.bySource.map(({ source, count }) => (
                <li key={source}>
                  <Link
                    className="mb-2 block font-medium"
                    to="/workspace/orders"
                    search={{ source }}
                  >
                    {m.orders_source_count({
                      source: sourceLabels[source](),
                      count: String(count),
                    })}
                  </Link>
                  <Progress
                    percent={Math.round((100 * count) / total)}
                    strokeColor={token.colorPrimary}
                    showInfo={false}
                    aria-label={sourceLabels[source]()}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Empty description={m.orders_no_data()} />
          )}
        </Card>
        <DailyOrders orders={data.dailyOrders} />
      </div>
      {production && (
        <section>
          <h2 className="mt-0">{m.ops_active_shortages()}</h2>
          <Table
            rowKey={(row) => `${row.orderId}:${row.productId}`}
            dataSource={data.shortages}
            locale={{ emptyText: m.overview_no_shortages() }}
            className="workspace-data-table"
            tableLayout="fixed"
            scroll={{ x: 440 }}
            columns={[
              {
                title: m.ops_number(),
                width: 155,
                render: (_, row) => (
                  <Link
                    className="order-number-link"
                    to="/workspace/orders"
                    search={{ order: row.orderId }}
                    title={row.orderNumber}
                  >
                    {row.orderNumber}
                  </Link>
                ),
              },
              {
                title: m.ops_product(),
                render: (_, row) => products.get(row.productId) ?? row.productId,
              },
              { title: m.ops_shortage(), dataIndex: "quantity", align: "right", width: 90 },
            ]}
          />
        </section>
      )}
    </div>
  );
}

function DailyOrders({ orders }: { orders: { day: string; count: number }[] }) {
  const { token } = theme.useToken();
  const max = Math.max(0, ...orders.map(({ count }) => count));
  const first = orders[0];
  const last = orders.at(-1);
  const date = new Intl.DateTimeFormat(getLocale(), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return (
    <Card title={m.orders_daily()}>
      {!first || !last || max === 0 ? (
        <Empty description={m.orders_no_data()} />
      ) : (
        <>
          <ul
            className="overview-chart-bars m-0 flex h-36 list-none items-end gap-1 p-0"
            aria-label={m.orders_daily()}
          >
            {orders.map(({ day, count }) => {
              const label = m.orders_source_count({
                source: date.format(new Date(day)),
                count: String(count),
              });
              return (
                <Tooltip title={label} key={day}>
                  <li
                    aria-label={label}
                    className="flex-1"
                    style={{
                      background: count > 0 ? token.colorPrimary : "transparent",
                      height: count > 0 ? `max(2px, ${(100 * count) / max}%)` : "2px",
                      borderRadius: "3px 3px 0 0",
                    }}
                  />
                </Tooltip>
              );
            })}
          </ul>
          <div className="mt-2 flex justify-between text-sm">
            <span>{date.format(new Date(first.day))}</span>
            <span>{date.format(new Date(last.day))}</span>
          </div>
        </>
      )}
    </Card>
  );
}
