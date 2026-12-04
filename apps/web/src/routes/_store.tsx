import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { theme, Typography } from "antd";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/_store")({
  component: StoreLayout,
});

function StoreLayout() {
  const { token } = theme.useToken();

  return (
    <div
      className="store-layout"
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
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6">
          <Typography.Text strong style={{ fontSize: token.fontSizeLG }}>
            {m.store_name()}
          </Typography.Text>
          <nav aria-label={m.store_navigation()}>
            <div className="flex items-center gap-5">
              <Link
                to="/"
                activeOptions={{ exact: true }}
                className="inline-flex min-h-11 items-center"
                style={{ color: token.colorLink }}
              >
                {m.catalog_title()}
              </Link>
              <Link
                to="/cart"
                className="inline-flex min-h-11 items-center"
                style={{ color: token.colorLink }}
              >
                {m.cart_title()}
              </Link>
            </div>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
    </div>
  );
}
