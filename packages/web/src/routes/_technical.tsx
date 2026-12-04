import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { theme, Typography } from "antd";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/_technical")({
  component: DashboardShell,
});

function DashboardShell() {
  const { token } = theme.useToken();

  return (
    <div>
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
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-6">
        <Outlet />
      </main>
    </div>
  );
}
