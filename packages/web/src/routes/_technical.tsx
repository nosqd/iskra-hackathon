import { createFileRoute, Outlet } from "@tanstack/react-router";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/_technical")({
  head: () => ({
    meta: [{ title: m.section_title({ brand: m.app_title(), section: m.section_status() }) }],
  }),
  component: () => (
    <main className="mx-auto w-full max-w-6xl box-border px-5 py-6">
      <Outlet />
    </main>
  ),
});
