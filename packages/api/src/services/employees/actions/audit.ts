import { employeeAuditsSchema, emptyParamsSchema } from "@iskra/shared";
import type { Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { EmployeeAuditModel } from "../../../models/employee-audit.js";
import { zodParams } from "../../../validation.js";

export const audit = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<unknown, RequestMeta>) {
    requireAccess(ctx.meta.user, "employees:manage");
    const rows = await EmployeeAuditModel.find()
      .sort({ occurredAt: -1, _id: -1 })
      .limit(100)
      .lean();
    return employeeAuditsSchema.parse(
      rows.map((row) => ({
        id: row._id.toHexString(),
        actorId: row.actorId.toHexString(),
        accountId: row.accountId.toHexString(),
        action: row.action,
        changes: row.changes,
        occurredAt: row.occurredAt.toISOString(),
      })),
    );
  },
};
