import { ShoppingCartOutlined, UserOutlined } from "@ant-design/icons";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Button, Dropdown, theme } from "antd";
import { useCart } from "../features/store/cart";
import { useState } from "react";
import { installationOptions } from "../lib/installation";
import { getCredentials, isExpired, sessionOptions } from "../lib/session";
import { m } from "../paraglide/messages.js";

const sectionPaths = ["/", "/status", "/workspace"] as const;

const sections = {
  "/": m.section_store,
  "/status": m.section_status,
  "/workspace": m.section_workspace,
} as const;

export function AppHeader() {
  const { token } = theme.useToken();
  const cartCount = useCart((state) =>
    Object.values(state.items).reduce((sum, quantity) => sum + quantity, 0),
  );
  const location = useRouterState({ select: (state) => state.location });
  const { pathname, href } = location;
  const navigate = useNavigate();
  const credentials = getCredentials();
  const queries: ReturnType<typeof sessionOptions>[] =
    credentials && !isExpired(credentials) ? [sessionOptions(credentials)] : [];
  const [session] = useQueries({ queries });
  const hasWorkspace = !session?.isError && session?.data?.permissions.includes("session:read");
  const { data: installation } = useQuery(installationOptions);
  const storefront = installation?.modules.includes("storefront");
  const section = getSectionHome(pathname);
  const home = section === "/" && !storefront ? "/workspace" : section;
  const paths = storefront ? sectionPaths : sectionPaths.filter((path) => path !== "/");
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const onLoginPage = pathname.replace(/\/+$/, "") === "/workspace/login";

  return (
    <header
      className="app-header"
      style={{
        background: token.colorBgContainer,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <div className="mx-auto box-border flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-1">
          <Link
            to={home}
            preload={home === "/workspace" ? false : "intent"}
            className="inline-flex min-h-11 min-w-0 items-center no-underline"
            style={{
              color: token.colorPrimary,
              fontSize: 24,
              fontWeight: 900,
              letterSpacing: "-0.055em",
              textTransform: "uppercase",
              lineHeight: 1,
            }}
          >
            <span className="truncate" title={installation?.name ?? m.app_title()}>
              {installation?.name ?? m.app_title()}
            </span>
          </Link>
          {hasWorkspace && (
            <Dropdown
              trigger={["click"]}
              open={menuOpen}
              onOpenChange={setMenuOpen}
              menu={{
                selectedKeys: [home],
                items: paths.map((path) => ({
                  key: path,
                  label: sections[path](),
                  onClick: () => {
                    setMenuOpen(false);
                    void navigate({ to: path });
                  },
                })),
              }}
            >
              <Button
                type="text"
                size="middle"
                aria-label={m.section_menu()}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                icon={
                  <span
                    aria-hidden="true"
                    className="mb-1 inline-block size-1.5 rotate-45 border-0 border-r border-b border-solid"
                  />
                }
              />
            </Dropdown>
          )}
          {home !== "/" && (
            <Link
              to={home}
              preload={home === "/workspace" ? false : "intent"}
              className="inline-flex min-h-11 items-center gap-2 no-underline"
              style={{ color: token.colorTextSecondary, fontSize: token.fontSizeLG }}
            >
              {sections[home]()}
            </Link>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {home === "/" && (
            <Link
              to="/cart"
              className="inline-flex min-h-9 items-center gap-2 rounded-md px-3 no-underline"
              style={{ color: token.colorText, border: `1px solid ${token.colorBorder}` }}
            >
              <ShoppingCartOutlined />
              <span>{m.cart_title()}</span>
              {cartCount > 0 && <strong style={{ color: token.colorPrimary }}>{cartCount}</strong>}
            </Link>
          )}
          <Dropdown
            trigger={["click"]}
            open={accountOpen}
            onOpenChange={setAccountOpen}
            menu={{
              onClick: () => setAccountOpen(false),
              items: [
                hasWorkspace
                  ? {
                      key: "account",
                      label: (
                        <Link to="/workspace" preload={false}>
                          {m.section_workspace()}
                        </Link>
                      ),
                    }
                  : {
                      key: "sign-in",
                      label: onLoginPage ? (
                        m.workspace_sign_in()
                      ) : (
                        <Link
                          to="/workspace/login"
                          preload={false}
                          state={(previous) => ({ ...previous, loginReturnTo: href })}
                        >
                          {m.workspace_sign_in()}
                        </Link>
                      ),
                      disabled: onLoginPage,
                    },
              ],
            }}
          >
            <Button
              type="default"
              size="middle"
              aria-label={m.account_menu()}
              aria-haspopup="menu"
              aria-expanded={accountOpen}
              icon={<UserOutlined />}
              disabled={session?.isPending ?? false}
            />
          </Dropdown>
        </div>
      </div>
    </header>
  );
}

function getSectionHome(pathname: string) {
  if (pathname === "/workspace" || pathname.startsWith("/workspace/")) return "/workspace";
  if (pathname === "/status" || pathname === "/status/") return "/status";
  return "/";
}
