import { z } from "zod";
import { employeeLoginRequestSchema, employeeRoleSchema } from "./access.js";
import { objectIdSchema, timestampSchema } from "./domain.js";

export const accountPasswordSchema = employeeLoginRequestSchema.shape.password.min(15);
export const createEmployeeSchema = employeeLoginRequestSchema.extend({
  password: accountPasswordSchema,
  role: employeeRoleSchema,
});

export const employeeChangesSchema = z
  .strictObject({
    role: employeeRoleSchema.optional(),
    disabled: z.boolean().optional(),
    password: accountPasswordSchema.optional(),
  })
  .refine(
    ({ role, disabled, password }) =>
      role !== undefined || disabled !== undefined || password !== undefined,
  );

export const employeeUpdateParamsSchema = z.strictObject({
  id: objectIdSchema,
  changes: employeeChangesSchema,
});

export const managedEmployeeSchema = z.strictObject({
  id: objectIdSchema,
  subject: employeeLoginRequestSchema.shape.subject,
  role: employeeRoleSchema,
  disabled: z.boolean(),
  localLogin: z.boolean(),
});

export const employeeAuditSchema = z.strictObject({
  id: objectIdSchema,
  actorId: objectIdSchema,
  accountId: objectIdSchema,
  action: z.enum(["CREATED", "UPDATED"]),
  changes: z.array(z.enum(["role", "disabled", "password"])),
  occurredAt: timestampSchema,
});

export const employeesSchema = z.array(managedEmployeeSchema);
export const employeeAuditsSchema = z.array(employeeAuditSchema);
export type ManagedEmployee = z.output<typeof managedEmployeeSchema>;
export type EmployeeChanges = z.output<typeof employeeChangesSchema>;
export type CreateEmployee = z.output<typeof createEmployeeSchema>;
