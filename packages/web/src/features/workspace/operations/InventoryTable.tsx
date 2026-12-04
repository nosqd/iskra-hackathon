import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Alert, Button, Table } from "antd";
import { m } from "../../../paraglide/messages.js";
import { catalogOptions } from "../../store/queries/catalog";
import { inventoryOptions, ordersOptions, useWorkspaceCredentials } from "../queries";

export function InventoryTable() {
  const credentials = useWorkspaceCredentials();
  const inventory = useQuery(inventoryOptions(credentials));
  const orders = useQuery(ordersOptions(credentials));
  const catalog = useQuery(catalogOptions);
  const products = new Map(catalog.data?.map((product) => [product.id, product]));
  const shortages = (orders.data ?? [])
    .filter(({ status }) => status === "IN_PRODUCTION")
    .flatMap((order) =>
      order.items
        .filter(({ shortageQuantity }) => shortageQuantity > 0)
        .map((item) => ({
          ...item,
          orderId: order.id,
          number: order.number,
        })),
    );

  return (
    <section className="flex flex-col gap-4">
      <h1 className="m-0">{m.workspace_inventory()}</h1>
      {(inventory.isError || orders.isError || catalog.isError) && (
        <Alert
          type="error"
          title={m.request_failed()}
          action={
            <Button
              onClick={() => {
                void inventory.refetch();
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
        rowKey="productId"
        loading={inventory.isPending}
        dataSource={inventory.data ?? []}
        scroll={{ x: "max-content" }}
        columns={[
          {
            title: m.ops_product(),
            render: (_, row) => products.get(row.productId)?.name ?? row.productId,
          },
          { title: m.ops_on_hand(), dataIndex: "onHand" },
          { title: m.ops_reserved(), dataIndex: "reserved" },
          { title: m.ops_available(), dataIndex: "available" },
        ]}
      />
      <h2 className="m-0">{m.ops_active_shortages()}</h2>
      <Table
        rowKey={(row) => `${row.orderId}:${row.productId}`}
        loading={orders.isPending}
        dataSource={shortages}
        scroll={{ x: "max-content" }}
        columns={[
          {
            title: m.ops_number(),
            render: (_, row) => (
              <Link to="/workspace/orders" search={{ order: row.orderId }}>
                {row.number}
              </Link>
            ),
          },
          { title: m.ops_product(), dataIndex: "name" },
          { title: m.ops_shortage(), dataIndex: "shortageQuantity" },
        ]}
      />
    </section>
  );
}
