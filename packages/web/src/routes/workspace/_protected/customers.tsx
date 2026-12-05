import { objectIdSchema } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Button, Drawer, Input, Spin, Table, Typography } from "antd";
import { z } from "zod";
import { formatPrice } from "../../../features/store/format";
import { formatDate, orderStatusLabels } from "../../../features/workspace/labels";
import { customerOptions, customersOptions } from "../../../features/workspace/queries";
import { m } from "../../../paraglide/messages.js";

export const Route = createFileRoute("/workspace/_protected/customers")({
  validateSearch: z.object({
    q: z.string().trim().min(1).max(100).optional().catch(undefined),
    page: z.int().min(1).max(10000).optional().catch(undefined),
    customer: objectIdSchema.optional().catch(undefined),
  }),
  loaderDeps: ({ search: { q, page } }) => ({ q, page: page ?? 1 }),
  loader: ({ context: { queryClient, credentials }, deps }) => {
    void queryClient.prefetchQuery(customersOptions(credentials, deps));
  },
  component: CustomersPage,
});

function CustomersPage() {
  const { credentials } = Route.useRouteContext();
  const { q, page = 1, customer } = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = useQuery(customersOptions(credentials, { q, page }));

  return (
    <section className="flex flex-col gap-4">
      <h1 className="m-0">{m.customers_title()}</h1>
      <Input.Search
        key={q ?? ""}
        defaultValue={q}
        className="max-w-sm"
        maxLength={100}
        allowClear
        aria-label={m.customers_search()}
        placeholder={m.customers_search()}
        onSearch={(value) => void navigate({ search: { q: value.trim() || undefined } })}
      />
      {query.isError && (
        <Alert
          type="error"
          showIcon
          title={m.request_failed()}
          action={<Button onClick={() => void query.refetch()}>{m.workspace_retry()}</Button>}
        />
      )}
      <Table
        rowKey="id"
        loading={query.isPending}
        dataSource={query.data?.items ?? []}
        scroll={{ x: 330 }}
        pagination={{
          current: page,
          pageSize: 20,
          total: query.data?.total ?? 0,
          showSizeChanger: false,
          onChange: (next) =>
            void navigate({ search: (previous) => ({ ...previous, page: next }) }),
        }}
        columns={[
          {
            title: m.customer_name(),
            render: (_, row) => (
              <Link
                to="/workspace/customers"
                search={(previous) => ({ ...previous, customer: row.id })}
                className="wrap-anywhere"
              >
                {row.name}
              </Link>
            ),
          },
          {
            title: m.workspace_subject(),
            width: "40%",
            render: (_, row) => (
              <span className="wrap-anywhere">{row.username ?? m.ops_not_set()}</span>
            ),
          },
        ]}
      />
      {customer && (
        <Drawer
          open
          rootClassName="workspace-drawer"
          title={m.customer_account_title()}
          size={660}
          onClose={() =>
            void navigate({ search: (previous) => ({ ...previous, customer: undefined }) })
          }
        >
          <CustomerDetails id={customer} />
        </Drawer>
      )}
    </section>
  );
}

function CustomerDetails({ id }: { id: string }) {
  const { credentials } = Route.useRouteContext();
  const query = useQuery(customerOptions(credentials, id));
  if (query.isError)
    return (
      <Alert
        showIcon
        type="error"
        title={m.request_failed()}
        action={<Button onClick={() => void query.refetch()}>{m.workspace_retry()}</Button>}
      />
    );
  if (!query.data) return <Spin description={m.workspace_session_loading()} />;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Typography.Title level={3} className="wrap-anywhere">
          {query.data.name}
        </Typography.Title>
        <Typography.Text type="secondary" className="wrap-anywhere">
          {query.data.username}
        </Typography.Text>
      </div>
      <Typography.Title level={4}>{m.customers_recent_orders()}</Typography.Title>
      <Table
        rowKey="id"
        dataSource={query.data.orders}
        scroll={{ x: 540 }}
        tableLayout="fixed"
        pagination={false}
        columns={[
          {
            title: m.ops_number(),
            width: 194,
            render: (_, row) => (
              <Link
                className="order-number-link"
                to="/workspace/orders"
                search={{ order: row.id }}
                title={row.number}
              >
                {row.number}
              </Link>
            ),
          },
          { title: m.ops_status(), render: (_, row) => orderStatusLabels[row.status]() },
          { title: m.ops_date(), render: (_, row) => formatDate(row.createdAt) },
          { title: m.ops_total(), render: (_, row) => formatPrice(row.totalMinor) },
        ]}
      />
    </div>
  );
}
