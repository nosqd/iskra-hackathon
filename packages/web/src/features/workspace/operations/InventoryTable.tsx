import { useState } from "react";
import { sessionOptions } from "../../../lib/session";
import { InventoryReceiptForm } from "./InventoryReceiptForm";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Alert, Button, Drawer, Table } from "antd";
import { m } from "../../../paraglide/messages.js";
import {
  internalCatalogOptions,
  inventoryOptions,
  ordersOptions,
  useWorkspaceCredentials,
} from "../queries";

export function InventoryTable() {
  const credentials = useWorkspaceCredentials();
  const [receiving, setReceiving] = useState(false);
  const session = useQuery(sessionOptions(credentials));
  const canReceive = session.data?.permissions.includes("inventory:manage");
  const inventory = useQuery(inventoryOptions(credentials));
  const orders = useQuery(ordersOptions(credentials));
  const catalog = useQuery(internalCatalogOptions(credentials));
  const products = new Map(catalog.data?.map((product) => [product.id, product]));
  const physical = (catalog.data ?? []).filter(({ type }) => type === "PRODUCT");
  const stock = new Map(inventory.data?.map((row) => [row.productId, row]));
  const rows = [
    ...(inventory.data ?? []),
    ...(inventory.isSuccess ? physical : [])
      .filter(({ id }) => !stock.has(id))
      .map(({ id }) => ({ productId: id, onHand: 0, reserved: 0, available: 0 })),
  ];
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0">{m.workspace_inventory()}</h1>
        {canReceive && (
          <Button type="primary" disabled={!physical.length} onClick={() => setReceiving(true)}>
            {m.inventory_receive()}
          </Button>
        )}
      </div>
      {canReceive && receiving && (
        <Drawer
          open
          rootClassName="workspace-drawer"
          size={480}
          title={m.inventory_receipt_title()}
          onClose={() => setReceiving(false)}
        >
          <InventoryReceiptForm products={physical} close={() => setReceiving(false)} />
        </Drawer>
      )}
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
        loading={inventory.isPending || catalog.isPending}
        dataSource={rows}
        className="workspace-data-table"
        tableLayout="fixed"
        scroll={{ x: 470 }}
        columns={[
          {
            title: m.ops_product(),
            render: (_, row) => products.get(row.productId)?.name ?? row.productId,
          },
          { title: m.ops_on_hand(), dataIndex: "onHand", width: 90, align: "right" },
          { title: m.ops_reserved(), dataIndex: "reserved", width: 90, align: "right" },
          { title: m.ops_available(), dataIndex: "available", width: 90, align: "right" },
        ]}
      />
      <h2 className="m-0">{m.ops_active_shortages()}</h2>
      <Table
        rowKey={(row) => `${row.orderId}:${row.productId}`}
        loading={orders.isPending}
        dataSource={shortages}
        className="workspace-data-table"
        tableLayout="fixed"
        scroll={{ x: 470 }}
        columns={[
          {
            title: m.ops_number(),
            width: 150,
            render: (_, row) => (
              <Link
                className="order-number-link"
                to="/workspace/orders"
                search={{ order: row.orderId }}
                title={row.number}
              >
                {row.number}
              </Link>
            ),
          },
          { title: m.ops_product(), dataIndex: "name" },
          { title: m.ops_shortage(), dataIndex: "shortageQuantity", width: 90, align: "right" },
        ]}
      />
    </section>
  );
}
