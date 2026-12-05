import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { installationOptions } from "../lib/installation";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/workspace")({
  async beforeLoad({ context: { queryClient } }) {
    const { setupRequired } = await queryClient.fetchQuery(installationOptions);
    if (setupRequired) throw redirect({ to: "/setup", replace: true });
  },
  head: () => ({
    meta: [{ title: m.section_title({ brand: m.app_title(), section: m.section_workspace() }) }],
  }),
  component: () => (
    <div className="flex flex-1 flex-col">
      <Outlet />
    </div>
  ),
});
