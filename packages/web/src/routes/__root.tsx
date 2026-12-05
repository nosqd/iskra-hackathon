import { useQuery, type QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Link, Outlet } from "@tanstack/react-router";
import { Card, theme } from "antd";
import { useContext, type CSSProperties } from "react";
import { primaryActionText } from "../lib/design-theme";
import { ThemeModeContext } from "../lib/ui-state";
import { AppHeader } from "../components/AppHeader";
import { AppFooter } from "../components/AppFooter";
import { installationOptions } from "../lib/installation";
import { m } from "../paraglide/messages.js";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({ meta: [{ title: m.app_title() }] }),
  component: RootLayout,
  notFoundComponent: NotFoundPage,
});

function RootLayout() {
  const { token } = theme.useToken();
  const mode = useContext(ThemeModeContext);

  return (
    <div
      className="app-layout flex flex-col"
      style={
        {
          "--app-link": token.colorLink,
          "--app-accent": token.colorPrimary,
          "--app-on-accent": primaryActionText(mode === "dark"),
          "--app-text": token.colorText,
          "--app-surface": token.colorBgContainer,
          "--app-fill": token.colorFillQuaternary,
          "--app-border": token.colorBorder,
          colorScheme: mode,
          "--app-muted": token.colorTextSecondary,
          "--app-rule": token.colorBorderSecondary,
          background: token.colorBgLayout,
          color: token.colorText,
          fontFamily: token.fontFamily,
        } as CSSProperties
      }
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
  const { data } = useQuery(installationOptions);
  const storefront = data?.modules.includes("storefront");

  return (
    <main className="mx-auto w-full max-w-6xl box-border px-5 py-6">
      <Card title={<h1 className="m-0">{m.page_not_found()}</h1>}>
        <Link to={storefront ? "/" : "/workspace"} style={{ color: token.colorLink }}>
          {storefront ? m.back_to_catalog() : m.section_workspace()}
        </Link>
      </Card>
    </main>
  );
}
