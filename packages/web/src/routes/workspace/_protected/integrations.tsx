import { telegramStatusSchema } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Card, Descriptions, Spin } from "antd";
import { request } from "../../../lib/api";
import { m } from "../../../paraglide/messages.js";

export const Route = createFileRoute("/workspace/_protected/integrations")({
  component: Integrations,
});

function Integrations() {
  const { credentials } = Route.useRouteContext();
  const query = useQuery({
    queryKey: ["workspace", credentials.id, "integrations"],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: "/api/workspace/integrations/telegram",
        schema: telegramStatusSchema,
        auth: credentials.accessToken,
        signal,
      }),
    refetchInterval: 15000,
  });
  return (
    <Card title={<h1 className="m-0">{m.workspace_integrations()}</h1>}>
      {query.isPending && <Spin aria-label={m.workspace_session_loading()} />}
      {query.isError && <Alert type="error" showIcon title={m.request_failed()} />}
      {query.data && (
        <Descriptions
          column={1}
          items={[
            { key: "miniApp", label: m.workspace_mini_app(), children: m.workspace_enabled() },
            {
              key: "notifications",
              label: m.workspace_notifications(),
              children: query.data.notifications ? m.workspace_enabled() : m.workspace_disabled(),
            },
            ...(query.data.notifications
              ? [
                  {
                    key: "retrying",
                    label: m.workspace_notification_retries(),
                    children: query.data.retrying,
                  },
                ]
              : []),
          ]}
        />
      )}
    </Card>
  );
}
