import type { BusinessPermission, EmployeeSession, InstallationModule } from "@iskra/shared";
import { z } from "zod";
import { m } from "../../paraglide/messages.js";

const workspacePaths = [
  "/workspace",
  "/workspace/storefront",
  "/workspace/orders",
  "/workspace/catalog",
  "/workspace/inventory",
  "/workspace/production",
  "/workspace/employees",
  "/workspace/customers",
  "/workspace/integrations",
  "/workspace/status",
] as const;

export const workspacePathSchema = z.enum(workspacePaths);
export type WorkspacePath = z.infer<typeof workspacePathSchema>;

export const workspaceSections = {
  "/workspace": { label: m.workspace_overview, permission: "session:read" },
  "/workspace/catalog": { label: m.workspace_catalog, permission: "catalog:read" },
  "/workspace/storefront": {
    label: m.workspace_storefront,
    permission: "catalog:manage",
    module: "storefront",
  },
  "/workspace/integrations": {
    label: m.workspace_integrations,
    permission: "integrations:read",
    module: "telegramMiniApp",
  },
  "/workspace/orders": { label: m.workspace_orders, permission: "orders:read" },
  "/workspace/inventory": {
    label: m.workspace_inventory,
    permission: "inventory:read",
    module: "inventory",
  },
  "/workspace/production": {
    label: m.workspace_production,
    permission: "production:read",
    module: "production",
  },
  "/workspace/employees": { label: m.employees_title, permission: "employees:manage" },
  "/workspace/customers": {
    label: m.customers_title,
    permission: "customers:read",
    module: "storefront",
  },
  "/workspace/status": { label: m.workspace_status, permission: "session:read" },
} satisfies Record<
  WorkspacePath,
  { label: () => string; permission: BusinessPermission; module?: InstallationModule }
>;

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

export function sectionEnabled(path: WorkspacePath, modules: readonly InstallationModule[]) {
  const section = workspaceSections[path];
  return !("module" in section) || modules.includes(section.module);
}

export function getAllowedSections(
  session: EmployeeSession,
  modules: readonly InstallationModule[],
) {
  return workspacePaths.filter(
    (path) => sectionEnabled(path, modules) && canOpenSection(session, path),
  );
}

interface WorkspaceGroup {
  title: () => string;
  paths: readonly WorkspacePath[];
}

export const workspaceGroups: readonly WorkspaceGroup[] = [
  { title: m.workspace_overview, paths: ["/workspace", "/workspace/status"] },
  { title: m.workspace_sales, paths: ["/workspace/orders", "/workspace/catalog"] },
  { title: m.workspace_inventory, paths: ["/workspace/inventory"] },
  { title: m.workspace_production, paths: ["/workspace/production"] },
  { title: m.workspace_access, paths: ["/workspace/employees", "/workspace/customers"] },
  { title: m.workspace_storefront, paths: ["/workspace/storefront"] },
  { title: m.workspace_integrations, paths: ["/workspace/integrations"] },
];

export function getWorkspaceGroup(path?: WorkspacePath) {
  return workspaceGroups.find((group) => path && group.paths.includes(path));
}
