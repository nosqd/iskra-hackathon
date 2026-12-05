import { CustomerAccountProvider } from "../features/store/account/session";
import {
  createFileRoute,
  Link,
  notFound,
  Outlet,
  redirect,
  useRouterState,
} from "@tanstack/react-router";
import { StoreSessionProvider } from "../features/store/components/store-session-provider";
import { useStoreSession } from "../features/store/telegram-session";
import { installationOptions } from "../lib/installation";
import { ConfigProvider, theme } from "antd";
import { UserOutlined } from "@ant-design/icons";
import { useContext } from "react";
import { ThemeModeContext } from "../lib/ui-state";
import { primaryActionText } from "../lib/design-theme";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/_store")({
  async beforeLoad({ context: { queryClient }, location }) {
    const { modules, setupRequired } = await queryClient.fetchQuery(installationOptions);
    if (setupRequired) throw redirect({ to: "/setup", replace: true });
    if (!modules.includes("storefront")) {
      if (location.pathname === "/") throw redirect({ to: "/workspace", replace: true });
      throw notFound();
    }
    return { modules };
  },
  component: Store,
});

function Store() {
  const { modules } = Route.useRouteContext();
  return (
    <CustomerAccountProvider>
      {modules.includes("telegramMiniApp") ? (
        <StoreSessionProvider>
          <StoreLayout />
        </StoreSessionProvider>
      ) : (
        <StoreLayout />
      )}
    </CustomerAccountProvider>
  );
}

function StoreLayout() {
  const session = useStoreSession();
  const href = useRouterState({ select: (state) => state.location.href });
  const { token } = theme.useToken();
  const mode = useContext(ThemeModeContext);
  return (
    <ConfigProvider componentSize="middle">
      <div
        className="store-layout"
        style={
          {
            colorScheme: mode,
            "--store-surface": token.colorBgContainer,
            "--store-border": token.colorBorderSecondary,
            "--store-muted": token.colorTextSecondary,
            "--store-text": token.colorText,
            "--store-accent": token.colorPrimary,
            "--store-on-accent": primaryActionText(mode === "dark"),
          } as React.CSSProperties
        }
      >
        <main className="mx-auto box-border w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-6">
          <nav
            className="store-nav mb-6 flex flex-wrap items-center gap-2 sm:gap-4"
            aria-label={m.customer_store_navigation()}
          >
            {session.kind !== "guest" && <Link to="/">{m.back_to_catalog()}</Link>}
            {session.kind === "guest" && (
              <Link className="store-sign-in" to="/account/login" search={{ next: href }}>
                <UserOutlined aria-hidden="true" />
                {m.customer_sign_in()}
              </Link>
            )}
            {session.kind === "account" && <Link to="/account">{m.customer_account_title()}</Link>}
            {session.kind !== "guest" && <Link to="/my-orders">{m.customer_orders_title()}</Link>}
          </nav>
          <Outlet />
        </main>
      </div>
    </ConfigProvider>
  );
}
