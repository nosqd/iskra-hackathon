import {
  createEmployeeSchema,
  employeeUpdateParamsSchema,
  employeesSchema,
  emptyParamsSchema,
  managedEmployeeSchema,
  type CreateEmployee,
  type ManagedEmployee,
} from "@iskra/shared";
import { Errors, type Context } from "moleculer";
import mongoose, { type ClientSession, type HydratedDocument } from "mongoose";
import type { output } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { AccountModel, type Account } from "../../../models/account.js";
import { EmployeeAuditModel } from "../../../models/employee-audit.js";
import { hashPassword } from "../../../password.js";
import { zodParams } from "../../../validation.js";
import { assertAnotherAdmin, withEmployeeWrite } from "../write-lock.js";

function managed(account: HydratedDocument<Account>): ManagedEmployee {
  return managedEmployeeSchema.parse({
    id: account.id,
    subject: account.subject,
    role: account.role,
    disabled: account.disabled === true,
    localLogin: Boolean(account.passwordHash),
  });
}

async function currentAdmin(id: string, session: ClientSession) {
  const actor = await AccountModel.findOne({
    _id: id,
    role: "admin",
    disabled: { $ne: true },
  }).session(session);
  if (!actor) throw new Errors.MoleculerClientError("Permission denied", 403, "FORBIDDEN");
  return actor;
}

export const list = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<unknown, RequestMeta>) {
    requireAccess(ctx.meta.user, "employees:manage");
    const rows = await AccountModel.find().select("+passwordHash").sort({ subject: 1 });
    return employeesSchema.parse(rows.map(managed));
  },
};

export const create = {
  params: zodParams(createEmployeeSchema),
  tracing: false,
  async handler(ctx: Context<CreateEmployee, RequestMeta>) {
    const { id } = requireAccess(ctx.meta.user, "employees:manage");
    const { subject, role, password } = ctx.params;
    const passwordHash = await hashPassword(password);
    try {
      return await withEmployeeWrite(async (session) => {
        const actor = await currentAdmin(id, session);
        const account = await new AccountModel({ subject, role, passwordHash }).save({ session });
        await new EmployeeAuditModel({
          actorId: actor._id,
          accountId: account._id,
          action: "CREATED",
          changes: ["role", "password"],
          occurredAt: new Date(),
        }).save({ session });
        return managed(account);
      });
    } catch (error) {
      if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
        throw new Errors.MoleculerClientError(
          "Employee login already exists",
          409,
          "EMPLOYEE_EXISTS",
        );
      }
      throw error;
    }
  },
};

export const update = {
  params: zodParams(employeeUpdateParamsSchema),
  tracing: false,
  async handler(ctx: Context<output<typeof employeeUpdateParamsSchema>, RequestMeta>) {
    const actorSession = requireAccess(ctx.meta.user, "employees:manage");
    const { id, changes } = ctx.params;
    const passwordHash =
      changes.password === undefined ? undefined : await hashPassword(changes.password);
    return withEmployeeWrite(async (session) => {
      const actor = await currentAdmin(actorSession.id, session);
      const account = await AccountModel.findById(id).select("+passwordHash").session(session);
      if (!account) throw new Errors.MoleculerClientError("Employee not found", 404, "NOT_FOUND");
      const role = changes.role ?? account.role;
      const disabled = changes.disabled ?? account.disabled === true;
      if (account.role === "admin" && !account.disabled && (disabled || role !== "admin")) {
        await assertAnotherAdmin(id, session);
      }

      const changed = [
        ...(account.role !== role ? ["role"] : []),
        ...((account.disabled === true) !== disabled ? ["disabled"] : []),
        ...(passwordHash ? ["password"] : []),
      ];
      if (!changed.length) return managed(account);
      if (passwordHash || (disabled && !account.disabled)) {
        account.sessionVersion = (account.sessionVersion ?? 0) + 1;
        account.sessionsInvalidatedAt = new Date();
      }
      account.role = role;
      account.disabled = disabled;
      if (passwordHash) account.passwordHash = passwordHash;
      await account.save({ session });
      await new EmployeeAuditModel({
        actorId: actor._id,
        accountId: account._id,
        action: "UPDATED",
        changes: changed,
        occurredAt: new Date(),
      }).save({ session });
      return managed(account);
    });
  },
};
