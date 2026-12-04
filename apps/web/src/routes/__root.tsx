import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";
import { Card, Segmented, theme, Typography } from "antd";
import { useUiState } from "../lib/ui-state";
import { m } from "../paraglide/messages.js";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: DashboardShell,
  notFoundComponent: () => (
    <Card title={<h1 className="m-0">{m.page_not_found()}</h1>}>
      <Link to="/status">{m.back_to_status()}</Link>
    </Card>
  ),
});

function DashboardShell() {
  const { token } = theme.useToken();
  const themeMode = useUiState((state) => state.themeMode);
  const setThemeMode = useUiState((state) => state.setThemeMode);

  return (
    <div className="min-h-dvh" style={{ background: token.colorBgLayout, color: token.colorText }}>
      <header
        style={{
          background: token.colorBgContainer,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Link to="/status">
            <Typography.Text strong>{m.app_title()}</Typography.Text>
          </Link>
          <Segmented
            aria-label={m.theme_label()}
            value={themeMode}
            onChange={setThemeMode}
            options={[
              { value: "light", label: m.theme_light() },
              { value: "dark", label: m.theme_dark() },
            ]}
          />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-6">
        <Outlet />
      </main>
    </div>
  );
}
