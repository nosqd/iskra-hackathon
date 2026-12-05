import { z } from "zod";
import { businessPermissionSchema, employeeRoleSchema, employeeSessionSchema } from "./access.js";

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export const emptyParamsSchema = z.strictObject({});

export const componentSchema = z.enum(["api", "database"]);

const healthInstanceSchema = z.object({
  nodeId: z.string().min(1),
  status: z.enum(["available", "unavailable"]),
});

const serviceHealthSchema = z.object({
  name: z.string().min(1),
  fullName: z.string().min(1),
  version: z.union([z.number(), z.string()]).nullable(),
  status: z.enum(["available", "degraded", "unavailable"]),
  instances: z.array(healthInstanceSchema).min(1),
});

export const healthSchema = z.object({
  services: z.array(serviceHealthSchema),
  components: z.array(
    z.object({
      name: componentSchema,
      status: z.enum(["healthy", "unavailable"]),
    }),
  ),
});

export const roleSchema = employeeRoleSchema;
export const permissionSchema = businessPermissionSchema;
export const sessionSchema = employeeSessionSchema;

export type ComponentName = z.infer<typeof componentSchema>;
export type HealthInstance = z.infer<typeof healthInstanceSchema>;
export type ServiceHealth = z.infer<typeof serviceHealthSchema>;
export type Health = z.infer<typeof healthSchema>;
export type Role = z.infer<typeof roleSchema>;
export type Permission = z.infer<typeof permissionSchema>;
export type Session = z.infer<typeof sessionSchema>;

export * from "./access.js";
export * from "./analytics.js";
export * from "./catalog.js";
export * from "./domain.js";
export * from "./events.js";
export * from "./operations.js";
export * from "./orders.js";
export * from "./modules.js";
export * from "./employees.js";
export * from "./customer-accounts.js";
export * from "./order-validation.js";
