import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Segmented, theme, Typography } from "antd";
import { useUiState } from "../lib/ui-state";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/workspace")({
  head: () => ({ meta: [{ title: m.workspace_title() }] }),
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const { token } = theme.useToken();
  const themeMode = useUiState((state) => state.themeMode);
  const setThemeMode = useUiState((state) => state.setThemeMode);

  return (
    <div
      className="flex min-h-dvh flex-col"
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
        </div>
      </header>
      <Outlet />
    </div>
  );
}
