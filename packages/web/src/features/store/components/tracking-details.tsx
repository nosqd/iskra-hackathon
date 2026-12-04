import type { OrderStatus, TrackingOrder } from "@iskra/shared";
import { Typography } from "antd";
import { m } from "../../../paraglide/messages.js";
import { getLocale } from "../../../paraglide/runtime.js";
import { formatPrice } from "../format";

function statusLabel(status: OrderStatus) {
  const labels = {
    NEW: m.order_status_new(),
    CONFIRMED: m.order_status_confirmed(),
    IN_PRODUCTION: m.order_status_in_production(),
    READY: m.order_status_ready(),
    COMPLETED: m.order_status_completed(),
    CANCELLED: m.order_status_cancelled(),
  };
  return labels[status];
}

export function TrackingDetails({
  order,
  titleLevel = 1,
}: {
  order: TrackingOrder;
  titleLevel?: 1 | 2;
}) {
  return (
    <>
      <Typography.Title className="wrap-anywhere" level={titleLevel} style={{ margin: 0 }}>
        {m.order_number({ number: order.number })}
      </Typography.Title>
      <Typography.Title level={titleLevel === 1 ? 2 : 3} style={{ margin: 0 }}>
        {statusLabel(order.status)}
      </Typography.Title>
      {order.inventoryUnchecked && <Typography.Text>{m.ops_inventory_unchecked()}</Typography.Text>}
      <ul className="m-0 list-none divide-y p-0">
        {order.items.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex justify-between gap-4 py-3">
            <span>{m.tracking_item({ name: item.name, quantity: String(item.quantity) })}</span>
            <span>{formatPrice(item.lineTotalMinor)}</span>
          </li>
        ))}
      </ul>
      <Typography.Text strong>
        {m.order_confirmed_total({ total: formatPrice(order.totalMinor) })}
      </Typography.Text>
      {order.confirmedDueAt && (
        <Typography.Text>
          {m.tracking_confirmed_due({
            date: new Intl.DateTimeFormat(getLocale(), {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(order.confirmedDueAt)),
          })}
        </Typography.Text>
      )}
    </>
  );
}
