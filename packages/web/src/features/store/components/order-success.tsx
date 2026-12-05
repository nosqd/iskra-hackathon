import type { CreateOrderResponse } from "@iskra/shared";
import { Link } from "@tanstack/react-router";
import { CheckCircleOutlined } from "@ant-design/icons";
import { theme, Typography } from "antd";
import { useStoreSession } from "../telegram-session";
import { formatPrice } from "../format";
import { m } from "../../../paraglide/messages.js";

export function OrderSuccess({ result }: { result: CreateOrderResponse }) {
  const session = useStoreSession();
  const { token } = theme.useToken();
  return (
    <section className="store-panel mx-auto flex max-w-xl flex-col gap-4">
      <div className="flex items-center gap-3">
        <CheckCircleOutlined
          aria-hidden="true"
          style={{ color: token.colorSuccess, fontSize: 24 }}
        />
        <Typography.Title level={2} style={{ margin: 0 }}>
          {m.order_created()}
        </Typography.Title>
      </div>
      <Typography.Title level={4} className="wrap-anywhere" style={{ margin: 0 }}>
        {m.order_number({ number: result.order.number })}
      </Typography.Title>
      <Typography.Paragraph style={{ margin: 0 }}>
        {m.order_confirmed_total({ total: formatPrice(result.order.totalMinor) })}
      </Typography.Paragraph>
      {session.kind === "guest" && (
        <Link
          className="store-primary-action"
          to="/tracking/$token"
          params={{ token: result.trackingToken }}
        >
          {m.order_track()}
        </Link>
      )}
      {(session.kind === "telegram" || session.kind === "account") && (
        <Link className="store-primary-action" to="/my-orders">
          {m.customer_orders_title()}
        </Link>
      )}
      <Link to="/">{m.back_to_catalog()}</Link>
    </section>
  );
}
