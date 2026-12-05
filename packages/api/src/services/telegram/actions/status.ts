import { emptyParamsSchema, telegramStatusSchema } from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { ReadyIntentModel } from "../../../models/ready-intent.js";
import { moduleEnabled, requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

export const status = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<unknown, RequestMeta>) {
    requireAccess(ctx.meta.user, "integrations:read");
    requireModule("telegramMiniApp");
    const notifications = moduleEnabled("telegramNotifications");
    const retrying = notifications
      ? await ReadyIntentModel.countDocuments({
          status: "FAILED",
          nextAttemptAt: { $type: "date" },
        })
      : 0;
    return telegramStatusSchema.parse({ notifications, retrying });
  },
} satisfies ActionSchema;
