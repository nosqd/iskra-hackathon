import type { EmployeeSession, InstallationModule } from "@iskra/shared";
import { Link } from "@tanstack/react-router";
import { Button } from "antd";
import type { ReactNode } from "react";
import { m } from "../../paraglide/messages.js";
import {
  getAllowedSections,
  getWorkspaceGroup,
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
  const allowed = new Set(getAllowedSections(session, modules));
  const group = getWorkspaceGroup(currentPath);
  const pages = group?.paths.filter((path) => allowed.has(path)) ?? [];

  return (
    <div className="workspace-frame mx-auto box-border flex w-full max-w-7xl flex-1 flex-col px-4 sm:px-6">
      <div className="workspace-context">
        <nav
          className="flex min-w-0 flex-wrap gap-x-5 gap-y-2"
          aria-label={group?.title() ?? m.workspace_navigation()}
        >
          {pages.length > 1 &&
            pages.map((path) => (
              <Link
                key={path}
                to={path}
                preload={false}
                activeOptions={{ exact: true }}
                aria-current={path === currentPath ? "page" : undefined}
              >
                {workspaceSections[path].label()}
              </Link>
            ))}
        </nav>
        <Button type="text" size="middle" onClick={onSignOut}>
          {m.workspace_sign_out()}
        </Button>
      </div>
      <main className="workspace-content min-w-0 flex-1 py-7">{children}</main>
    </div>
  );
}
