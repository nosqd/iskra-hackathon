import {
  employeeRolePermissions,
  employeeSessionSchema,
  type BusinessPermission,
} from "@project/shared";
import { Errors } from "moleculer";

export function requireInventoryRead(user: unknown): void {
  if (!user) {
    throw new Errors.MoleculerClientError("Authentication required", 401, "UNAUTHORIZED");
  }
  const session = employeeSessionSchema.safeParse(user);
  if (!session.success) {
    throw new Errors.MoleculerClientError("Permission denied", 403, "FORBIDDEN");
  }
  const rolePermissions: readonly BusinessPermission[] = employeeRolePermissions[session.data.role];
  if (
    !rolePermissions.includes("inventory:read") ||
    !session.data.permissions.includes("inventory:read")
  ) {
    throw new Errors.MoleculerClientError("Permission denied", 403, "FORBIDDEN");
  }
}
