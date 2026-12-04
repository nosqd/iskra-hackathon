import { emptyParamsSchema } from "@project/shared";
import type { ActionSchema, Context } from "moleculer";
import mongoose from "mongoose";
import { z } from "zod";
import type { RequestMeta } from "../../../auth.js";

export const databaseReadinessSchema = z.object({ ready: z.boolean() });

export const readiness = {
  visibility: "public",
  params: { $$strict: true },
  handler(ctx: Context<Record<string, never>, RequestMeta>) {
    emptyParamsSchema.parse(ctx.params ?? {});
    return databaseReadinessSchema.parse({ ready: mongoose.connection.readyState === 1 });
  },
} satisfies ActionSchema;
