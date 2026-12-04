import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Link, Outlet } from "@tanstack/react-router";
import { Card, theme } from "antd";
import { AppHeader } from "../components/AppHeader";
import { AppFooter } from "../components/AppFooter";
import { m } from "../paraglide/messages.js";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({ meta: [{ title: m.app_title() }] }),
  component: RootLayout,
  notFoundComponent: NotFoundPage,
});

function RootLayout() {
  const { token } = theme.useToken();

  return (
    <div
      className="app-layout flex flex-col"
      style={{
        background: token.colorBgLayout,
        color: token.colorText,
        fontFamily: token.fontFamily,
      }}
    >
      <HeadContent />
      <AppHeader />
      <div className="flex flex-1 flex-col">
        <Outlet />
      </div>
      <AppFooter />
    </div>
  );
}

function NotFoundPage() {
  const { token } = theme.useToken();

  return (
    <main className="mx-auto w-full max-w-6xl box-border px-5 py-6">
      <Card title={<h1 className="m-0">{m.page_not_found()}</h1>}>
        <Link to="/" style={{ color: token.colorLink }}>
          {m.back_to_catalog()}
        </Link>
      </Card>
    </main>
  );
}
