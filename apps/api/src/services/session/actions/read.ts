import { emptyParamsSchema, type EmployeeSession } from "@project/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";

export const read = {
  params: zodParams(emptyParamsSchema),
  handler(ctx: Context<Record<string, never>, RequestMeta>): EmployeeSession {
    return requireAccess(ctx.meta.user, "session:read");
  },
} satisfies ActionSchema;
