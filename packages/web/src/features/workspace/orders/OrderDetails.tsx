import { ApiError } from "../../../lib/api";
import { orderFailure } from "../../orders/validation";
import { canEditOrder, canTransitionOrderStatus, type Order, type OrderItem } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { Alert, Button, Descriptions, Popconfirm, Space, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { m } from "../../../paraglide/messages.js";
import { formatPrice } from "../../store/format";
import {
  auditLabels,
  formatDate,
  orderStatusLabels,
  orderStatusColors,
  productionStatusLabels,
  sourceLabels,
} from "../labels";
import {
  historyOptions,
  orderOptions,
  orderTasksOptions,
  useWorkspaceCredentials,
  useWorkspaceWrite,
} from "../queries";
import { OrderForm } from "./OrderForm";

const orderActions = [
  {
    action: "confirm",
    status: "CONFIRMED",
    label: m.ops_confirm_order,
    question: m.ops_confirm_question,
  },
  {
    action: "complete",
    status: "COMPLETED",
    label: m.ops_handover,
    question: m.ops_handover_question,
  },
  {
    action: "cancel",
    status: "CANCELLED",
    label: m.ops_cancel_order,
    question: m.ops_cancel_question,
  },
] as const;

function OrderActions({ order, edit }: { order: Order; edit: () => void }) {
  const write = useWorkspaceWrite(true);
  const [failure, setFailure] = useState<unknown>();
  const { modules } = useRouteContext({ from: "/workspace/_protected" });
  const recheck =
    order.status === "CONFIRMED" && order.inventoryUnchecked && modules.includes("inventory");
  return (
    <div className="flex flex-col gap-3">
      {failure !== undefined && (
        <Alert
          type="warning"
          showIcon
          title={orderFailure(failure)}
          action={
            failure instanceof ApiError &&
            failure.code === "DUE_DATE_REQUIRED" &&
            canEditOrder(order) ? (
              <Button onClick={edit}>{m.ops_edit()}</Button>
            ) : undefined
          }
        />
      )}
      <Space wrap>
        {canEditOrder(order) && (
          <Button disabled={write.isPending} onClick={edit}>
            {m.ops_edit()}
          </Button>
        )}
        {orderActions
          .filter(
            ({ action, status }) =>
              (action === "confirm" && recheck) || canTransitionOrderStatus(order.status, status),
          )
          .map(({ action, label, question }) => (
            <Popconfirm
              key={action}
              title={action === "confirm" && recheck ? m.ops_recheck_stock_question() : question()}
              disabled={write.isPending}
              onConfirm={() => {
                setFailure(undefined);
                return write.submit(
                  {
                    kind: "order",
                    id: order.id,
                    action,
                    version: order.version,
                  },
                  undefined,
                  setFailure,
                );
              }}
            >
              <Button
                disabled={write.isPending}
                danger={action === "cancel"}
                type={action === "cancel" ? "default" : "primary"}
              >
                {action === "confirm" && recheck ? m.ops_recheck_stock() : label()}
              </Button>
            </Popconfirm>
          ))}
      </Space>
    </div>
  );
}

function OrderHistory({ id }: { id: string }) {
  const credentials = useWorkspaceCredentials();
  const history = useQuery(historyOptions(credentials, id));
  return (
    <section>
      <h3>{m.ops_history()}</h3>
      {history.isError && (
        <Alert
          type="error"
          title={m.request_failed()}
          action={<Button onClick={() => void history.refetch()}>{m.workspace_retry()}</Button>}
        />
      )}
      <Table
        rowKey="id"
        loading={history.isPending}
        dataSource={history.data ?? []}
        pagination={false}
        scroll={{ x: 440 }}
        columns={[
          { title: m.ops_date(), render: (_, event) => formatDate(event.occurredAt) },
          { title: m.ops_action(), render: (_, event) => auditLabels[event.action]() },
          { title: m.ops_status(), render: (_, event) => orderStatusLabels[event.status]() },
          {
            title: m.ops_actor(),
            render: (_, event) => (event.actor.type === "SYSTEM" ? m.ops_system() : event.actor.id),
          },
        ]}
      />
    </section>
  );
}

function OrderTasks({ order }: { order: Order }) {
  const credentials = useWorkspaceCredentials();
  const tasks = useQuery(orderTasksOptions(credentials, order.id));
  const names = new Map(order.items.map(({ productId, name }) => [productId, name]));
  return (
    <section>
      <h3>{m.workspace_production()}</h3>
      {tasks.isError && (
        <Alert
          type="error"
          title={m.request_failed()}
          action={<Button onClick={() => void tasks.refetch()}>{m.workspace_retry()}</Button>}
        />
      )}
      <Table
        rowKey="id"
        loading={tasks.isPending}
        dataSource={tasks.data ?? []}
        pagination={false}
        scroll={{ x: 440 }}
        columns={[
          {
            title: m.ops_product(),
            render: (_, task) => names.get(task.productId) ?? task.productId,
          },
          { title: m.ops_quantity(), dataIndex: "quantity" },
          { title: m.ops_agreed_due(), render: (_, task) => formatDate(task.dueAt) },
          { title: m.ops_status(), render: (_, task) => productionStatusLabels[task.status]() },
        ]}
      />
    </section>
  );
}

export function OrderDetails({ id, canManage }: { id: string; canManage: boolean }) {
  const credentials = useWorkspaceCredentials();
  const query = useQuery(orderOptions(credentials, id));
  const { modules } = useRouteContext({ from: "/workspace/_protected" });
  const inventory = modules.includes("inventory");
  const [editing, setEditing] = useState<Order>();
  const order = query.data;
  if (query.isError)
    return (
      <Alert
        type="error"
        title={m.request_failed()}
        action={<Button onClick={() => void query.refetch()}>{m.workspace_retry()}</Button>}
      />
    );
  if (!order) return <p>{m.workspace_session_loading()}</p>;
  if (editing && canManage) {
    return (
      <OrderForm
        order={editing}
        close={() => {
          setEditing(undefined);
          void query.refetch();
        }}
      />
    );
  }
  const unchecked = order.inventoryUnchecked || (!inventory && order.status === "NEW");
  return (
    <div className="flex flex-col gap-4">
      {unchecked && <Alert type="info" title={m.ops_inventory_unchecked()} />}
      <Descriptions
        title={
          <Typography.Text
            className="wrap-anywhere"
            copyable={{ text: order.number, tooltips: [m.order_copy_number(), undefined] }}
          >
            {order.number}
          </Typography.Text>
        }
        column={{ xs: 1, sm: 2 }}
        items={[
          {
            key: "status",
            label: m.ops_status(),
            children: (
              <Tag color={orderStatusColors[order.status]}>{orderStatusLabels[order.status]()}</Tag>
            ),
          },
          { key: "source", label: m.ops_source(), children: sourceLabels[order.source]() },
          { key: "name", label: m.ops_customer(), children: order.contact.name },
          {
            key: "contact",
            label: m.ops_contact(),
            children: [order.contact.phone, order.contact.email].filter(Boolean).join(" · "),
          },
          { key: "desired", label: m.ops_desired_due(), children: formatDate(order.desiredDueAt) },
          {
            key: "confirmed",
            label: m.ops_agreed_due(),
            children: formatDate(order.confirmedDueAt),
          },
          { key: "total", label: m.ops_total(), children: formatPrice(order.totalMinor) },
        ]}
      />
      {canManage && <OrderActions order={order} edit={() => setEditing(order)} />}
      <Table<OrderItem>
        aria-label={m.ops_items()}
        rowKey="productId"
        dataSource={order.items}
        scroll={{ x: "max-content" }}
        pagination={false}
        columns={[
          { title: m.ops_product(), dataIndex: "name" },
          { title: m.ops_quantity(), dataIndex: "quantity" },
          { title: m.ops_unit_price(), render: (_, line) => formatPrice(line.unitPriceMinor) },
          { title: m.ops_total(), render: (_, line) => formatPrice(line.lineTotalMinor) },
          ...(inventory && !unchecked
            ? [{ title: m.ops_shortage(), dataIndex: "shortageQuantity" }]
            : []),
        ]}
      />
      {modules.includes("production") && <OrderTasks order={order} />}
      <OrderHistory id={id} />
    </div>
  );
}
