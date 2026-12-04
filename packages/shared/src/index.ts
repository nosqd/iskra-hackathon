import { z } from "zod";

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export const emptyParamsSchema = z.strictObject({});

export const componentSchema = z.enum(["api", "database"]);

export const healthSchema = z.object({
  components: z.array(
    z.object({
      name: componentSchema,
      status: z.enum(["healthy", "unavailable"]),
    }),
  ),
});

export const roleSchema = z.enum(["viewer", "admin"]);
export const permissionSchema = z.enum(["session:read", "dashboard:manage"]);

export const sessionSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{24}$/),
  subject: z.string().min(1),
  role: roleSchema,
  permissions: z.array(permissionSchema),
});

export type ComponentName = z.infer<typeof componentSchema>;
export type Health = z.infer<typeof healthSchema>;
export type Role = z.infer<typeof roleSchema>;
export type Permission = z.infer<typeof permissionSchema>;
export type Session = z.infer<typeof sessionSchema>;
