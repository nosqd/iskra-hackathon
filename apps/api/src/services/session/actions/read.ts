import { emptyParamsSchema, sessionSchema, type Session } from "@project/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";

export const sessionRoles = ["viewer", "admin"] as const;

export const read = {
  params: { $$strict: true },
  handler(ctx: Context<Record<string, never>, RequestMeta>): Session {
    const user = requireAccess(ctx.meta.user, sessionRoles, "session:read");
    emptyParamsSchema.parse(ctx.params ?? {});
    return sessionSchema.parse(user);
  },
} satisfies ActionSchema;
