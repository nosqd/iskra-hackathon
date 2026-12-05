import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Card, Descriptions, Spin } from "antd";
import { authOptions } from "../../../features/store/account/requests";
import { m } from "../../../paraglide/messages.js";

export const Route = createFileRoute("/workspace/_protected/storefront")({
  component: Storefront,
});

function Storefront() {
  const { modules } = Route.useRouteContext();
  const options = useQuery(authOptions);
  return (
    <Card
      title={<h1 className="m-0">{m.workspace_storefront()}</h1>}
      extra={<Link to="/">{m.workspace_open_store()}</Link>}
    >
      {options.isPending && <Spin aria-label={m.workspace_session_loading()} />}
      {options.isError && <Alert type="error" showIcon title={m.request_failed()} />}
      {options.data && (
        <Descriptions
          column={1}
          items={[
            { key: "guest", label: m.workspace_guest_checkout(), children: m.workspace_enabled() },
            {
              key: "telegram",
              label: m.workspace_mini_app(),
              children: modules.includes("telegramMiniApp")
                ? m.workspace_enabled()
                : m.workspace_disabled(),
            },
            {
              key: "google",
              label: m.customer_google_login(),
              children: options.data.google ? m.workspace_enabled() : m.workspace_disabled(),
            },
          ]}
        />
      )}
    </Card>
  );
}
