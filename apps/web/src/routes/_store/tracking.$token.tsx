import { trackingTokenSchema, type OrderStatus } from "@project/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Button, Spin, Typography } from "antd";
import { formatPrice } from "../../features/store/format";
import { trackingOptions } from "../../features/store/queries/order";
import { ApiError } from "../../lib/api";
import { m } from "../../paraglide/messages.js";
import { getLocale } from "../../paraglide/runtime.js";

export const Route = createFileRoute("/_store/tracking/$token")({
  head: () => ({ meta: [{ title: m.tracking_page_title() }] }),
  component: TrackingPage,
});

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

function TrackingPage() {
  const { token } = Route.useParams();
  const valid = trackingTokenSchema.safeParse(token).success;
  const tracking = useQuery({ ...trackingOptions(token), enabled: valid });

  if (!valid || (tracking.error instanceof ApiError && tracking.error.status === 404)) {
    return (
      <Alert
        type="warning"
        title={m.tracking_unknown()}
        action={<Link to="/">{m.back_to_catalog()}</Link>}
      />
    );
  }
  if (tracking.error instanceof ApiError && tracking.error.status === 410) {
    return <Alert type="warning" title={m.tracking_expired()} />;
  }
  if (tracking.isPending) return <Spin description={m.tracking_loading()} />;
  if (tracking.isError) {
    return (
      <Alert
        type="error"
        title={m.tracking_failed()}
        action={
          <Button loading={tracking.isFetching} onClick={() => void tracking.refetch()}>
            {m.catalog_retry()}
          </Button>
        }
      />
    );
  }

  return (
    <section className="flex max-w-2xl flex-col gap-5">
      <Typography.Title className="wrap-anywhere" style={{ margin: 0 }}>
        {m.order_number({ number: tracking.data.number })}
      </Typography.Title>
      <Typography.Title level={2} style={{ margin: 0 }}>
        {statusLabel(tracking.data.status)}
      </Typography.Title>
      <ul className="m-0 list-none divide-y p-0">
        {tracking.data.items.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex justify-between gap-4 py-3">
            <span>{m.tracking_item({ name: item.name, quantity: String(item.quantity) })}</span>
            <span>{formatPrice(item.lineTotalMinor)}</span>
          </li>
        ))}
      </ul>
      <Typography.Text strong>
        {m.order_confirmed_total({ total: formatPrice(tracking.data.totalMinor) })}
      </Typography.Text>
      {tracking.data.confirmedDueAt && (
        <Typography.Text>
          {m.tracking_confirmed_due({
            date: new Intl.DateTimeFormat(getLocale(), {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(tracking.data.confirmedDueAt)),
          })}
        </Typography.Text>
      )}
      <Link to="/">{m.back_to_catalog()}</Link>
    </section>
  );
}
