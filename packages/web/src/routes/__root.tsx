import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Link, Outlet } from "@tanstack/react-router";
import { Card } from "antd";
import { m } from "../paraglide/messages.js";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({ meta: [{ title: m.app_title() }] }),
  component: () => (
    <>
      <HeadContent />
      <Outlet />
    </>
  ),
  notFoundComponent: () => (
    <main className="mx-auto max-w-6xl px-5 py-6">
      <Card title={<h1 className="m-0">{m.page_not_found()}</h1>}>
        <Link to="/">{m.back_to_catalog()}</Link>
      </Card>
    </main>
  ),
});
