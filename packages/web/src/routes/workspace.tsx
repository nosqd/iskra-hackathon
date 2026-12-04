import { createFileRoute, Outlet } from "@tanstack/react-router";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/workspace")({
  head: () => ({
    meta: [{ title: m.section_title({ brand: m.app_title(), section: m.section_workspace() }) }],
  }),
  component: () => (
    <div className="flex flex-1 flex-col">
      <Outlet />
    </div>
  ),
});
