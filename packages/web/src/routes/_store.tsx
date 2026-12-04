import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { StoreSessionProvider } from "../features/store/components/store-session-provider";
import { useStoreSession } from "../features/store/telegram-session";
import { m } from "../paraglide/messages.js";

export const Route = createFileRoute("/_store")({
  component: () => (
    <StoreSessionProvider>
      <StoreLayout />
    </StoreSessionProvider>
  ),
});

function StoreLayout() {
  const session = useStoreSession();
  return (
    <div className="store-layout">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {session.kind !== "guest" && (
          <nav className="mb-5 flex gap-4">
            <Link to="/">{m.back_to_catalog()}</Link>
            <Link to="/my-orders">{m.customer_orders_title()}</Link>
          </nav>
        )}
        <Outlet />
      </main>
    </div>
  );
}
