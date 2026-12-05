import { trackingTokenSchema } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Button, Card, Spin } from "antd";
import { TrackingDetails } from "../features/store/components/tracking-details";
import { trackingOptions } from "../features/store/queries/order";
import { installationOptions } from "../lib/installation";
import { ApiError } from "../lib/api";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/tracking/$token")({
  head: () => ({ meta: [{ title: m.tracking_page_title() }] }),
  component: () => (
    <main className="store-tracking mx-auto box-border w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <TrackingPage />
    </main>
  ),
});

function TrackingPage() {
  const { token } = Route.useParams();
  const { data: installation } = useQuery(installationOptions);
  const back = installation?.modules.includes("storefront") && (
    <Link to="/">{m.back_to_catalog()}</Link>
  );
  const valid = trackingTokenSchema.safeParse(token).success;
  const tracking = useQuery({ ...trackingOptions(token), enabled: valid });

  if (!valid || (tracking.error instanceof ApiError && tracking.error.status === 404)) {
    return <Alert type="warning" title={m.tracking_unknown()} action={back} />;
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
    <Card className="mx-auto max-w-2xl" styles={{ body: { display: "grid", gap: 20 } }}>
      <TrackingDetails order={tracking.data} />
      {back}
    </Card>
  );
}
