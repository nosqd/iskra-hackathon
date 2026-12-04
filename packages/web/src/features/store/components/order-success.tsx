import type { CreateOrderResponse } from "@iskra/shared";
import { Link } from "@tanstack/react-router";
import { Alert, Typography } from "antd";
import { useStoreSession } from "../telegram-session";
import { formatPrice } from "../format";
import { m } from "../../../paraglide/messages.js";

export function OrderSuccess({ result }: { result: CreateOrderResponse }) {
  const session = useStoreSession();
  return (
    <section className="flex max-w-2xl flex-col gap-5">
      <Alert type="success" showIcon title={m.order_created()} />
      <Typography.Title className="wrap-anywhere" style={{ margin: 0 }}>
        {m.order_number({ number: result.order.number })}
      </Typography.Title>
      <Typography.Paragraph>
        {m.order_confirmed_total({ total: formatPrice(result.order.totalMinor) })}
      </Typography.Paragraph>
      {session.kind === "guest" && (
        <Link to="/tracking/$token" params={{ token: result.trackingToken }}>
          {m.order_track()}
        </Link>
      )}
      {(session.kind === "telegram" || session.kind === "account") && (
        <Link to="/my-orders">{m.customer_orders_title()}</Link>
      )}
      <Link to="/">{m.back_to_catalog()}</Link>
    </section>
  );
}
