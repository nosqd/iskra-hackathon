import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { theme, Typography } from "antd";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/workspace")({
  head: () => ({ meta: [{ title: m.workspace_title() }] }),
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const { token } = theme.useToken();

  return (
    <div
      className="flex flex-1 flex-col"
      style={{
        background: token.colorBgLayout,
        color: token.colorText,
        fontFamily: token.fontFamily,
      }}
    >
      <header
        style={{
          background: token.colorBgContainer,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Typography.Text strong style={{ fontSize: token.fontSizeLG }}>
            {m.workspace_title()}
          </Typography.Text>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/" style={{ color: token.colorLink }}>
              {m.back_to_catalog()}
            </Link>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
