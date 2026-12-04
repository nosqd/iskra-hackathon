import { useQueries } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Button, Dropdown, theme } from "antd";
import { useState } from "react";
import { getCredentials, isExpired, sessionOptions } from "../lib/session";
import { m } from "../paraglide/messages.js";

const sections = {
  "/": m.section_store,
  "/status": m.section_status,
  "/workspace": m.section_workspace,
} as const;

export function AppHeader() {
  const { token } = theme.useToken();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const credentials = getCredentials();
  const queries: ReturnType<typeof sessionOptions>[] =
    credentials && !isExpired(credentials) ? [sessionOptions(credentials)] : [];
  const [session] = useQueries({ queries });
  const hasWorkspace = !session?.isError && session?.data?.permissions.includes("session:read");
  const home = getSectionHome(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const visibleSections: (keyof typeof sections)[] = ["/", "/status"];
  if (hasWorkspace) visibleSections.push("/workspace");

  return (
    <header
      className="app-header"
      style={{
        background: token.colorBgContainer,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <div className="mx-auto flex min-h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-1">
          <Link
            to={home}
            className="inline-flex min-h-11 items-center no-underline"
            style={{
              color: token.colorText,
              fontSize: token.fontSizeLG,
              fontWeight: token.fontWeightStrong,
            }}
          >
            {m.app_title()}
          </Link>
          <Dropdown
            trigger={["click"]}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            menu={{
              selectedKeys: [home],
              items: visibleSections.map((path) => ({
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
          {home !== "/" && (
            <Link
              to={home}
              className="inline-flex min-h-11 items-center no-underline"
              style={{ color: token.colorTextSecondary, fontSize: token.fontSizeLG }}
            >
              {sections[home]()}
            </Link>
          )}
        </div>
        {home === "/" && (
          <Link
            to="/cart"
            className="inline-flex min-h-11 items-center"
            style={{ color: token.colorLink }}
          >
            {m.cart_title()}
          </Link>
        )}
      </div>
    </header>
  );
}

function getSectionHome(pathname: string) {
  if (pathname === "/workspace" || pathname.startsWith("/workspace/")) return "/workspace";
  if (pathname === "/status" || pathname === "/status/") return "/status";
  return "/";
}
