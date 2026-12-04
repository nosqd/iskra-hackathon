import { objectIdSchema, orderStatusSchema, type Order } from "@iskra/shared";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Button, Drawer, Select, Table, Tag } from "antd";
import { useState } from "react";
import { z } from "zod";
import { formatPrice } from "../../../features/store/format";
import { formatDate, orderStatusLabels, sourceLabels } from "../../../features/workspace/labels";
import { OrderDetails } from "../../../features/workspace/orders/OrderDetails";
import { OrderForm } from "../../../features/workspace/orders/OrderForm";
import { ordersOptions } from "../../../features/workspace/queries";
import { sessionOptions } from "../../../lib/session";
import { m } from "../../../paraglide/messages.js";

export const Route = createFileRoute("/workspace/_protected/orders")({
  validateSearch: z.object({
    order: objectIdSchema.optional().catch(undefined),
    status: orderStatusSchema.optional().catch(undefined),
  }),
  loader: ({ context: { queryClient, credentials } }) => {
    void queryClient.prefetchQuery(ordersOptions(credentials));
  },
  component: OrdersPage,
});

function OrdersPage() {
  const { credentials, modules } = Route.useRouteContext();
  const { data: session } = useSuspenseQuery(sessionOptions(credentials));
  const { order, status } = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = useQuery(ordersOptions(credentials));
  const [creating, setCreating] = useState(false);
  const rows = (query.data ?? []).filter((row) => !status || row.status === status);
  const canCreate = modules.includes("sales") && session.permissions.includes("orders:create");
  const inventory = modules.includes("inventory");
  const canManage = session.permissions.includes("orders:manage");

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0">{m.workspace_orders()}</h1>
        <div className="flex items-center gap-2">
          <Select
            allowClear
            placeholder={m.ops_all_statuses()}
            aria-label={m.ops_status()}
            value={status}
            className="min-w-40"
            options={orderStatusSchema.options.map((value) => ({
              value,
              label: orderStatusLabels[value](),
            }))}
            onChange={(value) =>
              void navigate({ search: (previous) => ({ ...previous, status: value }) })
            }
          />
          {canCreate && (
            <Button type="primary" onClick={() => setCreating(true)}>
              {m.ops_create_order()}
            </Button>
          )}
        </div>
      </div>
      {query.isError && (
        <Alert
          type="error"
          title={m.request_failed()}
          action={<Button onClick={() => void query.refetch()}>{m.workspace_retry()}</Button>}
        />
      )}
      <Table<Order>
        rowKey="id"
        loading={query.isPending}
        dataSource={rows}
        scroll={{ x: "max-content" }}
        columns={[
          {
            title: m.ops_number(),
            render: (_, row) => (
              <Button
                type="link"
                onClick={() =>
                  void navigate({ search: (previous) => ({ ...previous, order: row.id }) })
                }
              >
                {row.number}
              </Button>
            ),
          },
          { title: m.ops_source(), render: (_, row) => sourceLabels[row.source]() },
          { title: m.ops_customer(), render: (_, row) => row.contact.name },
          {
            title: m.ops_status(),
            render: (_, row) => (
              <>
                <Tag>{orderStatusLabels[row.status]()}</Tag>
                {(row.inventoryUnchecked || (!inventory && row.status === "NEW")) && (
                  <Tag>{m.ops_inventory_unchecked()}</Tag>
                )}
              </>
            ),
          },
          { title: m.ops_total(), render: (_, row) => formatPrice(row.totalMinor) },
          { title: m.ops_desired_due(), render: (_, row) => formatDate(row.desiredDueAt) },
          { title: m.ops_agreed_due(), render: (_, row) => formatDate(row.confirmedDueAt) },
        ]}
      />
      {order && (
        <Drawer
          open
          title={m.ops_order_details()}
          size={720}
          onClose={() =>
            void navigate({ search: (previous) => ({ ...previous, order: undefined }) })
          }
        >
          <OrderDetails key={order} id={order} canManage={canManage} />
        </Drawer>
      )}
      {creating && canCreate && (
        <Drawer open title={m.ops_create_order()} size={640} onClose={() => setCreating(false)}>
          <OrderForm close={() => setCreating(false)} />
        </Drawer>
      )}
    </section>
  );
}
