import { emptyParamsSchema, sessionSchema, type Session } from "@project/shared";
import type { Context, ServiceSchema } from "moleculer";
import { requireAccess, type RequestMeta } from "../auth.js";

export const sessionRoles = ["viewer", "admin"] as const;

export const sessionService = {
  name: "session",
  dependencies: ["database"],
  actions: {
    read: {
      params: { $$strict: true },
      handler(ctx: Context<Record<string, never>, RequestMeta>): Session {
        const user = requireAccess(ctx.meta.user, sessionRoles, "session:read");
        emptyParamsSchema.parse(ctx.params ?? {});
        return sessionSchema.parse(user);
      },
    },
  },
} satisfies ServiceSchema;
