import { emptyParamsSchema, healthSchema, type Health } from "@project/shared";
import type { Context, ServiceSchema } from "moleculer";
import mongoose from "mongoose";
import type { RequestMeta } from "../auth.js";

export const healthService = {
  name: "health",
  dependencies: ["database"],
  actions: {
    read: {
      params: { $$strict: true },
      handler(ctx: Context<Record<string, never>, RequestMeta>): Health {
        emptyParamsSchema.parse(ctx.params ?? {});
        return healthSchema.parse({
          components: [
            { name: "api", status: "healthy" },
            {
              name: "database",
              status: mongoose.connection.readyState === 1 ? "healthy" : "unavailable",
            },
          ],
        });
      },
    },
  },
} satisfies ServiceSchema;
