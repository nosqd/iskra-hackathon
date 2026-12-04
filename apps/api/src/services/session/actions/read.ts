import { emptyParamsSchema, sessionSchema, type Session } from "@project/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";

export const sessionRoles = ["viewer", "admin"] as const;

export const read = {
  params: zodParams(emptyParamsSchema),
  handler(ctx: Context<Record<string, never>, RequestMeta>): Session {
    const user = requireAccess(ctx.meta.user, sessionRoles, "session:read");
    return sessionSchema.parse(user);
  },
} satisfies ActionSchema;
