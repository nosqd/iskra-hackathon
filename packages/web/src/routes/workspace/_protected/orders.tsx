import dayjs from "dayjs";
import { objectIdSchema, orderSourceSchema, orderStatusSchema, type Order } from "@iskra/shared";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Button, DatePicker, Drawer, Input, Select, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { z } from "zod";
import { formatPrice } from "../../../features/store/format";
import {
  formatDate,
  orderStatusColors,
  orderStatusLabels,
  sourceLabels,
} from "../../../features/workspace/labels";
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
        {canCreate && (
          <Button type="primary" onClick={() => setCreating(true)}>
            {m.ops_create_order()}
          </Button>
        )}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-[minmax(12rem,1fr)_minmax(8rem,auto)_minmax(8rem,auto)_minmax(14rem,auto)]">
        <Input.Search
          key={q ?? ""}
          defaultValue={q}
          maxLength={100}
          allowClear
          aria-label={m.orders_search()}
          placeholder={m.orders_search()}
          className="col-span-2 min-w-0 lg:col-span-1"
          onSearch={(value) => changeFilters({ q: value.trim() || undefined })}
        />
        <Select
          allowClear
          placeholder={m.orders_all_sources()}
          aria-label={m.ops_source()}
          value={source}
          className="min-w-0"
          options={orderSourceSchema.options.map((value) => ({
            value,
            label: sourceLabels[value](),
          }))}
          onChange={(value) => changeFilters({ source: value })}
        />
        <Select
          allowClear
          placeholder={m.ops_all_statuses()}
          aria-label={m.ops_status()}
          value={status}
          className="min-w-0"
          options={orderStatusSchema.options.map((value) => ({
            value,
            label: orderStatusLabels[value](),
          }))}
          onChange={(value) => changeFilters({ status: value })}
        />
        <div className="col-span-2 grid min-w-0 grid-cols-2 gap-2 lg:col-span-1">
          <DatePicker
            aria-label={m.orders_from()}
            placeholder={m.orders_from()}
            format="DD.MM.YYYY"
            value={from ? dayjs(from) : null}
            onChange={(value) => changeFilters({ from: value?.format("YYYY-MM-DD") })}
          />
          <DatePicker
            aria-label={m.orders_to()}
            placeholder={m.orders_to()}
            format="DD.MM.YYYY"
            value={to ? dayjs(to) : null}
            onChange={(value) => changeFilters({ to: value?.format("YYYY-MM-DD") })}
          />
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
        className="order-table"
        tableLayout="fixed"
        scroll={{ x: 970 }}
        columns={[
          {
            title: m.ops_number(),
            width: 184,
            render: (_, row) => (
              <div className="flex items-center gap-1">
                <Button
                  type="link"
                  title={row.number}
                  className="order-number-link min-w-0 p-0"
                  onClick={() =>
                    void navigate({ search: (previous) => ({ ...previous, order: row.id }) })
                  }
                >
                  {row.number}
                </Button>
                <Typography.Text
                  className="shrink-0"
                  copyable={{ text: row.number, tooltips: [m.order_copy_number(), undefined] }}
                />
              </div>
            ),
          },
          { title: m.ops_source(), width: 100, render: (_, row) => sourceLabels[row.source]() },
          {
            title: m.ops_customer(),
            width: 144,
            render: (_, row) => (
              <span className="line-clamp-2" title={row.contact.name}>
                {row.contact.name}
              </span>
            ),
          },
          {
            title: m.ops_status(),
            width: 150,
            render: (_, row) => (
              <>
                <Tag color={orderStatusColors[row.status]}>{orderStatusLabels[row.status]()}</Tag>
                {(row.inventoryUnchecked || (!inventory && row.status === "NEW")) && (
                  <Tag>{m.ops_inventory_unchecked()}</Tag>
                )}
              </>
            ),
          },
          {
            title: m.ops_total(),
            width: 118,
            align: "right",
            render: (_, row) => formatPrice(row.totalMinor),
          },
          {
            title: m.ops_desired_due(),
            width: 134,
            render: (_, row) => formatDate(row.desiredDueAt),
          },
          {
            title: m.ops_agreed_due(),
            width: 140,
            render: (_, row) => formatDate(row.confirmedDueAt),
          },
        ]}
      />
      {order && (
        <Drawer
          open
          rootClassName="workspace-drawer"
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
        <Drawer
          open
          rootClassName="workspace-drawer"
          title={m.ops_create_order()}
          size={640}
          onClose={() => setCreating(false)}
        >
          <OrderForm close={() => setCreating(false)} />
        </Drawer>
      )}
    </section>
  );
}
