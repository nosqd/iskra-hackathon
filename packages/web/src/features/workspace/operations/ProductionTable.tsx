import { productionStatusSchema, type ProductionStatus } from "@iskra/shared";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Alert, Button, Popconfirm, Select, Table, Tag } from "antd";
import { sessionOptions } from "../../../lib/session";
import { m } from "../../../paraglide/messages.js";
import { catalogOptions } from "../../store/queries/catalog";
import { formatDate, productionStatusLabels } from "../labels";
import {
  ordersOptions,
  productionOptions,
  useWorkspaceCredentials,
  useWorkspaceWrite,
} from "../queries";

export function ProductionTable({
  status,
  changeStatus,
}: {
  status?: ProductionStatus | undefined;
  changeStatus: (status?: ProductionStatus) => void;
}) {
  const credentials = useWorkspaceCredentials();
  const { data: session } = useSuspenseQuery(sessionOptions(credentials));
  const production = useQuery(productionOptions(credentials));
  const orders = useQuery(ordersOptions(credentials));
  const catalog = useQuery(catalogOptions);
  const write = useWorkspaceWrite();
  const orderById = new Map(orders.data?.map((order) => [order.id, order]));
  const products = new Map(catalog.data?.map((product) => [product.id, product.name]));
  const visible = (production.data ?? []).filter((task) => !status || task.status === status);
  const canComplete = session.permissions.includes("production:manage");

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0">{m.workspace_production()}</h1>
        <Select
          allowClear
          placeholder={m.ops_all_statuses()}
          aria-label={m.ops_status()}
          value={status}
          className="min-w-40"
          onChange={changeStatus}
          options={productionStatusSchema.options.map((value) => ({
            value,
            label: productionStatusLabels[value](),
          }))}
        />
      </div>
      {(production.isError || orders.isError || catalog.isError) && (
        <Alert
          type="error"
          title={m.request_failed()}
          action={
            <Button
              onClick={() => {
                void production.refetch();
                void orders.refetch();
                void catalog.refetch();
              }}
            >
              {m.workspace_retry()}
            </Button>
          }
        />
      )}
      <Table
        rowKey="id"
        loading={production.isPending}
        dataSource={visible}
        scroll={{ x: "max-content" }}
        columns={[
          {
            title: m.ops_number(),
            render: (_, task) => (
              <Link to="/workspace/orders" search={{ order: task.orderId }}>
                {orderById.get(task.orderId)?.number ?? task.orderId}
              </Link>
            ),
          },
          {
            title: m.ops_product(),
            render: (_, task) =>
              orderById
                .get(task.orderId)
                ?.items.find(({ productId }) => productId === task.productId)?.name ??
              products.get(task.productId) ??
              task.productId,
          },
          { title: m.ops_quantity(), dataIndex: "quantity" },
          { title: m.ops_agreed_due(), render: (_, task) => formatDate(task.dueAt) },
          {
            title: m.ops_status(),
            render: (_, task) => <Tag>{productionStatusLabels[task.status]()}</Tag>,
          },
          ...(canComplete
            ? [
                {
                  title: m.ops_action(),
                  render: (_: unknown, task: (typeof visible)[number]) =>
                    (task.status === "PENDING" || task.status === "IN_PROGRESS") && (
                      <Popconfirm
                        title={m.ops_production_question()}
                        disabled={write.isPending}
                        onConfirm={() =>
                          write.submit({ kind: "production", id: task.id, version: task.version })
                        }
                      >
                        <Button type="primary" disabled={write.isPending}>
                          {m.ops_finish_production()}
                        </Button>
                      </Popconfirm>
                    ),
                },
              ]
            : []),
        ]}
      />
    </section>
  );
}
