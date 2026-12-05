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
  return (
    <div className="store-layout">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <nav className="mb-5 flex flex-wrap gap-4" aria-label={m.customer_store_navigation()}>
          {session.kind !== "guest" && <Link to="/">{m.back_to_catalog()}</Link>}
          {session.kind === "guest" && (
            <Link to="/account/login" search={{ next: href }}>
              {m.customer_sign_in()}
            </Link>
          )}
          {session.kind === "account" && <Link to="/account">{m.customer_account_title()}</Link>}
          {session.kind !== "guest" && <Link to="/my-orders">{m.customer_orders_title()}</Link>}
        </nav>
        <Outlet />
      </main>
    </div>
  );
}
