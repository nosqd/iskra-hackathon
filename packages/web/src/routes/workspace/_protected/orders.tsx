import { objectIdSchema, orderSourceSchema, orderStatusSchema, type Order } from "@iskra/shared";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Button, Drawer, Input, Select, Table, Tag } from "antd";
import { useState } from "react";
import { z } from "zod";
import { formatPrice } from "../../../features/store/format";
import { formatDate, orderStatusLabels, sourceLabels } from "../../../features/workspace/labels";
import { OrderDetails } from "../../../features/workspace/orders/OrderDetails";
import { OrderForm } from "../../../features/workspace/orders/OrderForm";
import { orderSearchOptions } from "../../../features/workspace/queries";
import { sessionOptions } from "../../../lib/session";
import { m } from "../../../paraglide/messages.js";

const filtersSchema = z.object({
  status: orderStatusSchema.optional().catch(undefined),
  source: orderSourceSchema.optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
  q: z.string().trim().min(1).max(100).optional().catch(undefined),
  page: z.number().int().min(1).max(100000).optional().catch(undefined),
});

export const Route = createFileRoute("/workspace/_protected/orders")({
  validateSearch: filtersSchema.extend({ order: objectIdSchema.optional().catch(undefined) }),
  loaderDeps: ({ search: { order: _order, ...filters } }) => filters,
  loader: ({ context: { queryClient, credentials }, deps }) => {
    void queryClient.prefetchQuery(
      orderSearchOptions(credentials, {
        ...deps,
        page: deps.page ?? 1,
        pageSize: 20,
        ...(deps.from && deps.to && deps.from > deps.to && { from: undefined, to: undefined }),
      }),
    );
  },
  component: OrdersPage,
});

function OrdersPage() {
  const { credentials, modules } = Route.useRouteContext();
  const { data: session } = useSuspenseQuery(sessionOptions(credentials));
  const { order, ...filters } = Route.useSearch();
  const { status, source, from, to, q, page = 1 } = filters;
  const invalidPeriod = Boolean(from && to && from > to);
  const navigate = Route.useNavigate();
  const query = useQuery(
    orderSearchOptions(credentials, {
      ...filters,
      page,
      pageSize: 20,
      ...(invalidPeriod && { from: undefined, to: undefined }),
    }),
  );
  const [creating, setCreating] = useState(false);
  function changeFilters(changes: Partial<z.output<typeof filtersSchema>>) {
    void navigate({ search: (previous) => ({ ...previous, ...changes, page: undefined }) });
  }
  const canCreate = modules.includes("sales") && session.permissions.includes("orders:create");
  const inventory = modules.includes("inventory");
  const canManage = session.permissions.includes("orders:manage");

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0">{m.workspace_orders()}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Input.Search
            key={q ?? ""}
            defaultValue={q}
            maxLength={100}
            allowClear
            aria-label={m.orders_search()}
            placeholder={m.orders_search()}
            className="w-56"
            onSearch={(value) => changeFilters({ q: value.trim() || undefined })}
          />
          <Select
            allowClear
            placeholder={m.orders_all_sources()}
            aria-label={m.ops_source()}
            value={source}
            className="min-w-40"
            options={orderSourceSchema.options.map((value) => ({
              value,
              label: sourceLabels[value](),
            }))}
            onChange={(value) => changeFilters({ source: value })}
          />
          <label>
            {m.orders_from()}
            <Input
              type="date"
              value={from ?? ""}
              onChange={(event) => changeFilters({ from: event.target.value || undefined })}
            />
          </label>
          <label>
            {m.orders_to()}
            <Input
              type="date"
              value={to ?? ""}
              onChange={(event) => changeFilters({ to: event.target.value || undefined })}
            />
          </label>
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
            onChange={(value) => changeFilters({ status: value })}
          />
          {canCreate && (
            <Button type="primary" onClick={() => setCreating(true)}>
              {m.ops_create_order()}
            </Button>
          )}
        </div>
      </div>
      {invalidPeriod && <Alert type="warning" title={m.orders_invalid_period()} />}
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
        dataSource={query.data?.items ?? []}
        pagination={{
          current: page,
          pageSize: 20,
          total: query.data?.total ?? 0,
          showSizeChanger: false,
          onChange: (next) =>
            void navigate({
              search: (previous) => ({ ...previous, page: next === 1 ? undefined : next }),
            }),
        }}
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
