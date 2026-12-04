import type { EmployeeSession, InstallationModule } from "@iskra/shared";
import { Link } from "@tanstack/react-router";
import { Button, theme } from "antd";
import type { ReactNode } from "react";
import { m } from "../../paraglide/messages.js";
import { getAllowedSections, workspaceSections, type WorkspacePath } from "./sections";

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

  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 grid-rows-[auto_1fr] md:grid-cols-[15rem_minmax(0,1fr)] md:grid-rows-1">
      <aside
        className="flex flex-col justify-between gap-4 border-0 border-b border-solid p-4 md:border-r md:border-b-0"
        style={{ background: token.colorBgContainer, borderColor: token.colorBorderSecondary }}
      >
        <nav aria-label={m.workspace_navigation()} className="flex flex-wrap gap-1 md:flex-col">
          {getAllowedSections(session, modules).map((path) => {
            const active = path === currentPath;
            return (
              <Link
                key={path}
                to={path}
                preload={false}
                activeOptions={{ exact: true, includeSearch: false }}
                className="px-3 py-2"
                style={{
                  background: active ? token.colorPrimaryBg : undefined,
                  color: active ? token.colorPrimaryText : token.colorText,
                  borderRadius: token.borderRadius,
                  fontWeight: active ? token.fontWeightStrong : undefined,
                  textDecoration: "none",
                }}
              >
                {workspaceSections[path].label()}
              </Link>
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
