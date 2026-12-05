import { z } from "zod";
import { objectIdSchema, timestampSchema } from "./domain.js";

export const employeeRoleSchema = z.enum(["viewer", "admin", "manager", "operations", "leader"]);

export const businessPermissionSchema = z.enum([
  "session:read",
  "employees:manage",
  "customers:read",
  "integrations:read",
  "dashboard:manage",
  "catalog:manage",
  "catalog:read",
  "orders:read",
  "orders:create",
  "orders:manage",
  "inventory:read",
  "inventory:manage",
  "production:read",
  "production:manage",
  "analytics:read",
]);

export type EmployeeRole = z.infer<typeof employeeRoleSchema>;
export type BusinessPermission = z.infer<typeof businessPermissionSchema>;

export const employeeRolePermissions = {
  viewer: ["session:read"],
  admin: businessPermissionSchema.options,
  manager: [
    "session:read",
    "catalog:read",
    "orders:read",
    "orders:create",
    "orders:manage",
    "customers:read",
    "inventory:read",
  ],
  operations: [
    "session:read",
    "catalog:read",
    "orders:read",
    "inventory:read",
    "production:read",
    "production:manage",
    "inventory:manage",
  ],
  leader: [
    "session:read",
    "catalog:read",
    "orders:read",
    "inventory:read",
    "production:read",
    "analytics:read",
  ],
} as const satisfies Record<EmployeeRole, readonly BusinessPermission[]>;

export const employeeSessionSchema = z.strictObject({
  id: objectIdSchema,
  subject: z.string().min(1),
  role: employeeRoleSchema,
  permissions: z.array(businessPermissionSchema),
});

export const employeeLoginRequestSchema = z.strictObject({
  subject: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(256),
});

export const employeeLoginResponseSchema = z.strictObject({
  session: employeeSessionSchema,
  accessToken: z.string().min(1),
  expiresAt: timestampSchema,
});

export const telegramUserIdSchema = z.string().regex(/^[1-9][0-9]{0,15}$/);

export const telegramAuthRequestSchema = z.strictObject({
  initData: z.string().min(1).max(8192),
});

export const customerSessionSchema = z.strictObject({
  customerId: objectIdSchema,
  telegramUserId: telegramUserIdSchema.optional(),
  expiresAt: timestampSchema,
});

export const customerAuthResponseSchema = z.strictObject({
  session: customerSessionSchema,
  accessToken: z.string().min(1),
});

export const telegramAuthResponseSchema = customerAuthResponseSchema.extend({
  session: customerSessionSchema.extend({ telegramUserId: telegramUserIdSchema }),
});

export type CustomerAuthResponse = z.infer<typeof customerAuthResponseSchema>;
export type EmployeeSession = z.infer<typeof employeeSessionSchema>;
export type EmployeeLoginRequest = z.infer<typeof employeeLoginRequestSchema>;
export type EmployeeLoginResponse = z.infer<typeof employeeLoginResponseSchema>;
export type TelegramAuthRequest = z.infer<typeof telegramAuthRequestSchema>;
export type CustomerSession = z.infer<typeof customerSessionSchema>;
export type TelegramAuthResponse = z.infer<typeof telegramAuthResponseSchema>;

export const telegramStatusSchema = z.strictObject({
  notifications: z.boolean(),
  retrying: z.number().int().nonnegative(),
});
