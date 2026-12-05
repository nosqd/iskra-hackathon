import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { App, ConfigProvider } from "antd";
import ruRU from "antd/locale/ru_RU";
import "dayjs/locale/ru";
import { StrictMode, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { useTelegramColorScheme } from "./features/store/telegram";
import { designTheme } from "./lib/design-theme";
import { ApiError } from "./lib/api";
import { ThemeModeContext, useUiState } from "./lib/ui-state";
import { m } from "./paraglide/messages.js";
import { getLocale, getTextDirection } from "./paraglide/runtime.js";
import { routeTree } from "./routeTree.gen";
import "./index.css";

type DashboardRouter = ReturnType<typeof makeRouter>;

declare module "@tanstack/react-router" {
  interface Register {
    router: DashboardRouter;
  }
}

function makeRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });
}

function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return m.request_authenticate();
    if (error.status === 403) return m.request_forbidden();
    if (error.code === "MODULE_DISABLED") return m.workspace_module_disabled();
    if (error.code === "VERSION_CONFLICT") return m.order_version_conflict();
    if (error.code === "INSUFFICIENT_STOCK") return m.ops_insufficient_stock();
    if (error.code === "LAST_ADMIN") return m.employee_last_admin();
    if (error.code === "EMPLOYEE_EXISTS") return m.employee_exists();
    if (error.code === "DUE_DATE_REQUIRED") return m.ops_due_required();
    if (error.code === "PRODUCTION_RUNNING") return m.ops_production_running();
    if (error.status === 409) return m.request_conflict();
    if (error.status === 422) return m.request_invalid();
    if (error.status === 429) return m.request_rate_limited();
  }
  return navigator.onLine ? m.request_try_again() : m.request_offline();
}

function Dashboard() {
  const { notification } = App.useApp();
  const [{ queryClient, router }] = useState(() => {
    const onError = (error: unknown) => {
      notification.error({ title: m.request_failed(), description: errorMessage(error) });
    };
    const client = new QueryClient({
      queryCache: new QueryCache({
        onError: (error, query) => {
          if (!query.meta?.inlineError) onError(error);
        },
      }),
      mutationCache: new MutationCache({
        onError: (error, _variables, _context, mutation) => {
          if (!mutation.meta?.inlineError) onError(error);
        },
      }),
      defaultOptions: { queries: { retry: false } },
    });
    return { queryClient: client, router: makeRouter(client) };
  });

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

function Providers() {
  const browserTheme = useUiState((state) => state.themeMode);
  const telegramTheme = useTelegramColorScheme();
  const themeMode = browserTheme ?? telegramTheme ?? "light";

  useLayoutEffect(() => {
    document.documentElement.style.colorScheme = themeMode;
  }, [themeMode]);

  return (
    <ConfigProvider
      componentSize="small"
      {...(getLocale() === "ru" && { locale: ruRU })}
      theme={designTheme(themeMode === "dark")}
    >
      <App component={false}>
        <ThemeModeContext.Provider value={themeMode}>
          <Dashboard />
        </ThemeModeContext.Provider>
      </App>
    </ConfigProvider>
  );
}

document.documentElement.lang = getLocale();
document.documentElement.dir = getTextDirection();
document.title = m.app_title();
const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");

createRoot(root).render(
  <StrictMode>
    <Providers />
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker
    .register("/service-worker.js", { updateViaCache: "none" })
    .catch((error: unknown) => console.warn("Service worker registration failed", error));
}
