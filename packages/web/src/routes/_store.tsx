import { CustomerAccountProvider } from "../features/store/account/session";
import { createFileRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { StoreSessionProvider } from "../features/store/components/store-session-provider";
import { ConfigProvider } from "antd";
import { installationOptions } from "../lib/installation";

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
  return (
    <ConfigProvider componentSize="middle">
      <div className="store-layout">
        <main className="mx-auto box-border w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
          <Outlet />
        </main>
      </div>
    </ConfigProvider>
  );
}
