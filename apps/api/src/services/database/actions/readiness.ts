import { emptyParamsSchema } from "@project/shared";
import type { ActionSchema } from "moleculer";
import mongoose from "mongoose";
import { z } from "zod";
import { zodParams } from "../../../validation.js";

export const databaseReadinessSchema = z.object({ ready: z.boolean() });

export const readiness = {
  visibility: "public",
  params: zodParams(emptyParamsSchema),
  handler() {
    return databaseReadinessSchema.parse({ ready: mongoose.connection.readyState === 1 });
  },
} satisfies ActionSchema;
