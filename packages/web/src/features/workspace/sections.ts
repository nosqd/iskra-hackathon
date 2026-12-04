import type { BusinessPermission, EmployeeSession } from "@iskra/shared";
import { z } from "zod";
import { m } from "../../paraglide/messages.js";

const workspacePaths = [
  "/workspace",
  "/workspace/orders",
  "/workspace/catalog",
  "/workspace/inventory",
  "/workspace/production",
  "/workspace/status",
] as const;

export const workspacePathSchema = z.enum(workspacePaths);
export type WorkspacePath = z.infer<typeof workspacePathSchema>;

export const workspaceSections = {
  "/workspace": { label: m.workspace_overview, permission: "session:read" },
  "/workspace/catalog": { label: m.workspace_catalog, permission: "catalog:manage" },
  "/workspace/orders": { label: m.workspace_orders, permission: "orders:read" },
  "/workspace/inventory": { label: m.workspace_inventory, permission: "inventory:read" },
  "/workspace/production": { label: m.workspace_production, permission: "production:read" },
  "/workspace/status": { label: m.workspace_status, permission: "session:read" },
} satisfies Record<WorkspacePath, { label: () => string; permission: BusinessPermission }>;

export function getWorkspacePath(matches: readonly { fullPath: string }[]) {
  return matches.reduce<WorkspacePath | undefined>(
    (section, { fullPath }) =>
      workspacePathSchema.safeParse(fullPath.replace(/\/$/, "")).data ?? section,
    undefined,
  );
}

export function canOpenSection(session: EmployeeSession, path: WorkspacePath) {
  return session.permissions.includes(workspaceSections[path].permission);
}

export function getAllowedSections(session: EmployeeSession) {
  return workspacePaths.filter((path) => canOpenSection(session, path));
}
