import type { TelegramAuthResponse } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Alert, Button, Card, Empty, Spin, Typography } from "antd";
import { TelegramSessionStatus } from "../../features/store/components/telegram-session-status";
import { TrackingDetails } from "../../features/store/components/tracking-details";
import { customerOrdersOptions } from "../../features/store/queries/order";
import { useStoreSession } from "../../features/store/telegram-session";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/_store/my-orders")({
  beforeLoad: ({ context: { modules } }) => {
    if (!modules.includes("telegramMiniApp")) throw notFound();
  },
  head: () => ({ meta: [{ title: m.customer_orders_title() }] }),
  component: MyOrders,
});

function MyOrders() {
  const session = useStoreSession();
  return (
    <section className="flex max-w-2xl flex-col gap-5">
      <Typography.Title style={{ margin: 0 }}>{m.customer_orders_title()}</Typography.Title>
      <TelegramSessionStatus />
      {session.kind === "guest" && <Alert type="info" title={m.customer_orders_telegram_only()} />}
      {session.kind === "telegram" && <CustomerOrders credentials={session.credentials} />}
    </section>
  );
}

function CustomerOrders({ credentials }: { credentials: TelegramAuthResponse }) {
  const orders = useQuery(customerOrdersOptions(credentials));
  if (orders.isPending) return <Spin description={m.tracking_loading()} />;
  if (orders.isError) {
    return (
      <Alert
        type="error"
        title={m.tracking_failed()}
        action={
          <Button loading={orders.isFetching} onClick={() => void orders.refetch()}>
            {m.catalog_retry()}
          </Button>
        }
      />
    );
  }
  if (!orders.data.length) return <Empty description={m.customer_orders_empty()} />;
  return orders.data.map((order) => (
    <Card key={order.number} size="small" styles={{ body: { display: "grid", gap: 12 } }}>
      <TrackingDetails order={order} titleLevel={2} />
    </Card>
  ));
}
