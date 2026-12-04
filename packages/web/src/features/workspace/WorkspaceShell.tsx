import type { EmployeeSession, InstallationModule } from "@iskra/shared";
import { Link } from "@tanstack/react-router";
import { Button, theme } from "antd";
import type { ReactNode } from "react";
import { m } from "../../paraglide/messages.js";
import {
  getAllowedSections,
  workspaceGroups,
  workspaceSections,
  type WorkspacePath,
} from "./sections";

export function WorkspaceShell({
  session,
  modules,
  currentPath,
  onSignOut,
  children,
}: {
  session: EmployeeSession;
  modules: readonly InstallationModule[];
  currentPath: WorkspacePath | undefined;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const { token } = theme.useToken();

  const allowed = new Set(getAllowedSections(session, modules));

  function link(path: WorkspacePath) {
    const active = path === currentPath;
    return (
      <Link
        key={path}
        to={path}
        preload={false}
        aria-current={active ? "page" : undefined}
        className="block px-3 py-2"
        style={{
          background: active ? token.colorPrimaryBg : undefined,
          color: active ? token.colorPrimaryText : token.colorText,
          borderRadius: token.borderRadius,
          textDecoration: "none",
        }}
      >
        {workspaceSections[path].label()}
      </Link>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 grid-rows-[auto_1fr] md:grid-cols-[15rem_minmax(0,1fr)] md:grid-rows-1">
      <aside
        className="flex flex-col justify-between gap-4 border-0 border-b border-solid p-4 md:border-r md:border-b-0"
        style={{ background: token.colorBgContainer, borderColor: token.colorBorderSecondary }}
      >
        <nav aria-label={m.workspace_navigation()} className="flex flex-wrap gap-1 md:flex-col">
          {workspaceGroups.map(({ title, paths }) => {
            const visible = paths.filter((path) => allowed.has(path));
            if (!visible.length) return null;
            return (
              <div key={paths[0]} className="mb-2">
                {title && (
                  <div className="px-3 py-1 text-sm" style={{ color: token.colorTextSecondary }}>
                    {title()}
                  </div>
                )}
                {visible.map(link)}
              </div>
            );
          })}
        </nav>
        <Button size="middle" className="self-start" onClick={onSignOut}>
          {m.workspace_sign_out()}
        </Button>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
