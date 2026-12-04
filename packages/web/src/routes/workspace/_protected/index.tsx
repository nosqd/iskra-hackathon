import type { EmployeeRole } from "@iskra/shared";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Card, Descriptions } from "antd";
import { Overview } from "../../../features/workspace/overview/Overview";
import { overviewOptions } from "../../../features/workspace/queries";
import { sessionOptions } from "../../../lib/session";
import { m } from "../../../paraglide/messages.js";

export const Route = createFileRoute("/workspace/_protected/")({
  loader: ({ context: { queryClient, credentials, modules } }) => {
    const session = queryClient.getQueryData(sessionOptions(credentials).queryKey);
    if (modules.includes("control") && session?.permissions.includes("analytics:read")) {
      void queryClient.prefetchQuery(overviewOptions(credentials));
    }
  },
  component: OverviewPage,
});

const roleLabels = {
  viewer: m.workspace_role_viewer,
  manager: m.workspace_role_manager,
  operations: m.workspace_role_operations,
  leader: m.workspace_role_leader,
  admin: m.workspace_role_admin,
} satisfies Record<EmployeeRole, () => string>;

function OverviewPage() {
  const { credentials, modules } = Route.useRouteContext();
  const { data: session } = useSuspenseQuery(sessionOptions(credentials));

  if (modules.includes("control") && session.permissions.includes("analytics:read")) {
    return (
      <section>
        <h1 className="mt-0">{m.workspace_overview()}</h1>
        <Overview />
      </section>
    );
  }

  return (
    <Card title={<h1 className="m-0">{m.workspace_overview()}</h1>}>
      <Descriptions
        column={1}
        size="small"
        items={[
          { key: "subject", label: m.workspace_subject(), children: session.subject },
          { key: "role", label: m.workspace_role(), children: roleLabels[session.role]() },
        ]}
      />
    </Card>
  );
}
