import { MoonOutlined, ShoppingCartOutlined, SunOutlined, UserOutlined } from "@ant-design/icons";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState, type HistoryState } from "@tanstack/react-router";
import { Button, Dropdown, theme } from "antd";
import { useContext, useState } from "react";
import { clearCustomerAccount } from "../features/store/account/requests";
import { useAccountSession } from "../features/store/account/session";
import { useCart } from "../features/store/cart";
import { isTelegramLaunch } from "../features/store/telegram";
import {
  getAllowedSections,
  getWorkspaceGroup,
  getWorkspacePath,
  workspaceGroups,
} from "../features/workspace/sections";
import { installationOptions } from "../lib/installation";
import { isExpired, sessionOptions, useEmployeeCredentials } from "../lib/session";
import { ThemeModeContext, useUiState } from "../lib/ui-state";
import { m } from "../paraglide/messages.js";
import { HealthStatusLink } from "./HealthStatusLink";

export function AppHeader() {
  const { token } = theme.useToken();
  const cartCount = useCart((state) =>
    Object.values(state.items).reduce((sum, quantity) => sum + quantity, 0),
  );
  const { href, pathname } = useRouterState({ select: (state) => state.location });
  const workspacePath = useRouterState({ select: ({ matches }) => getWorkspacePath(matches) });
  const credentials = useEmployeeCredentials();
  const queries = credentials && !isExpired(credentials) ? [sessionOptions(credentials)] : [];
  const [session] = useQueries({ queries });
  const { data: installation } = useQuery(installationOptions);
  const storefront = installation?.modules.includes("storefront") === true;
  const active = getWorkspaceGroup(workspacePath);
  const allowed =
    session?.data && !session.isError && installation
      ? getAllowedSections(session.data, installation.modules)
      : [];
  const workspace = pathname.startsWith("/workspace");
  const home = storefront && !workspace ? "/" : "/workspace";
  const cartVisible = storefront && !workspace && !installation?.setupRequired;

  return (
    <header
      className="app-header"
      style={{
        background: token.colorBgContainer,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <div className="mx-auto box-border max-w-7xl px-4 sm:px-6">
        <div className="flex min-h-16 items-center justify-between gap-3">
          <Link
            to={home}
            preload={false}
            className="app-wordmark"
            title={installation?.name ?? m.app_title()}
          >
            {installation?.name ?? m.app_title()}
          </Link>
          <div className="flex shrink-0 items-center gap-1">
            <HealthStatusLink />
            <ThemeToggle />
            {cartVisible && (
              <Link
                to="/cart"
                title={m.cart_title()}
                aria-label={m.cart_title()}
                className="app-header-action"
              >
                <ShoppingCartOutlined aria-hidden="true" />
                <span className="hidden sm:inline">{m.cart_title()}</span>
                {cartCount > 0 && <span className="app-cart-count">{cartCount}</span>}
              </Link>
            )}
            {!installation?.setupRequired && (
              <AccountMenu
                href={href}
                pathname={pathname}
                storefront={storefront}
                workspaceAccess={allowed.length > 0}
                telegram={
                  installation?.modules.includes("telegramMiniApp") === true && isTelegramLaunch()
                }
              />
            )}
          </div>
        </div>
        {allowed.length > 0 && (
          <nav aria-label={m.workspace_navigation()} className="app-module-nav">
            {workspaceGroups.map((group) => {
              const first = group.paths.find((path) => allowed.includes(path));
              return (
                first && (
                  <Link
                    key={first}
                    to={first}
                    preload={false}
                    activeOptions={{ exact: true }}
                    aria-current={active === group ? "location" : undefined}
                  >
                    {group.title()}
                  </Link>
                )
              );
            })}
            {storefront && (
              <Link
                to="/"
                preload={false}
                activeOptions={{ exact: true }}
                aria-current={workspace ? undefined : "location"}
              >
                {m.section_store()}
              </Link>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}

function ThemeToggle() {
  const mode = useContext(ThemeModeContext);
  const setThemeMode = useUiState((state) => state.setThemeMode);
  const dark = mode === "dark";
  const label = dark ? m.theme_switch_to_light() : m.theme_switch_to_dark();
  return (
    <Button
      className="app-theme-action"
      type="default"
      size="large"
      icon={dark ? <SunOutlined /> : <MoonOutlined />}
      aria-label={label}
      title={label}
      onClick={() => setThemeMode(dark ? "light" : "dark")}
    />
  );
}

function AccountMenu({
  href,
  pathname,
  storefront,
  workspaceAccess,
  telegram,
}: {
  href: string;
  pathname: string;
  storefront: boolean;
  workspaceAccess: boolean;
  telegram: boolean;
}) {
  const account = useAccountSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const employeeLink = workspaceAccess ? (
    <Link to="/workspace" preload={false}>
      {m.workspace_overview()}
    </Link>
  ) : (
    <Link
      to="/workspace/login"
      preload={false}
      state={(previous) => ({ ...previous, loginReturnTo: href })}
    >
      {m.employee_sign_in_link()}
    </Link>
  );

  const icon = <UserOutlined />;
  const customerLogin = {
    to: "/account/login",
    search: { next: pathname.startsWith("/tracking/") ? undefined : href },
    state: (previous: HistoryState) => ({ ...previous, loginReturnTo: href }),
  } as const;
  if (!account && !workspaceAccess && !telegram) {
    if (pathname === "/account/login" || pathname === "/workspace/login") return null;
    return (
      <Button
        className="app-account-action app-sign-in-action"
        type="default"
        size="large"
        aria-label={m.account_sign_in()}
        icon={icon}
        onClick={() => {
          if (storefront && !pathname.startsWith("/workspace")) {
            if (pathname !== "/account/login") void navigate(customerLogin);
            return;
          }
          if (pathname !== "/workspace/login") {
            void navigate({
              to: "/workspace/login",
              state: (previous) => ({ ...previous, loginReturnTo: href }),
            });
          }
        }}
      >
        <span className="hidden sm:inline">{m.account_sign_in()}</span>
      </Button>
    );
  }

  return (
    <Dropdown
      trigger={["click"]}
      open={open}
      onOpenChange={setOpen}
      menu={{
        onClick: () => setOpen(false),
        items: [
          ...(storefront && account && !telegram
            ? [{ key: "profile", label: <Link to="/account">{m.customer_account_title()}</Link> }]
            : []),
          ...(storefront && (account || telegram)
            ? [{ key: "orders", label: <Link to="/my-orders">{m.customer_orders_title()}</Link> }]
            : []),
          ...(storefront && account && !telegram
            ? [
                {
                  key: "sign-out",
                  label: m.workspace_sign_out(),
                  onClick: () => {
                    clearCustomerAccount(queryClient);
                    if (pathname === "/account" || pathname === "/my-orders")
                      void navigate({ to: "/" });
                  },
                },
              ]
            : []),
          ...(!account && storefront && !telegram
            ? [
                {
                  key: "customer",
                  label: <Link {...customerLogin}>{m.account_sign_in()}</Link>,
                },
              ]
            : []),
          { key: "employee", label: employeeLink },
        ],
      }}
    >
      <Button
        className="app-account-action"
        type="default"
        size="large"
        aria-label={m.account_menu()}
        aria-haspopup="menu"
        aria-expanded={open}
        icon={icon}
      />
    </Dropdown>
  );
}
