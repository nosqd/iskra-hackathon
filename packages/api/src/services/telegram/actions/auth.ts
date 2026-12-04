import {
  telegramAuthRequestSchema,
  type TelegramAuthRequest,
  type TelegramAuthResponse,
} from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import mongoose from "mongoose";
import { issueCustomerSession } from "../../../customer-auth.js";
import { env } from "../../../env.js";
import { CustomerModel } from "../../../models/customer.js";
import { requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";
import { verifyInitData } from "../verify-init-data.js";

export const auth = {
  params: zodParams(telegramAuthRequestSchema),
  tracing: false,
  async handler(ctx: Context<TelegramAuthRequest>): Promise<TelegramAuthResponse> {
    requireModule("telegramMiniApp", "public");
    if (!env.TELEGRAM_BOT_TOKEN) {
      return ctx
        .call<TelegramAuthResponse, TelegramAuthRequest>("telegram.verify", ctx.params)
        .catch((error: unknown) => {
          if (error instanceof Errors.ServiceNotFoundError) {
            throw new Errors.ServiceNotAvailableError({ action: "telegram.verify" });
          }
          throw error;
        });
    }
    const { telegramUserId, name } = verifyInitData(ctx.params.initData, env.TELEGRAM_BOT_TOKEN);
    const filter = { telegramUserId };
    const update = { $set: { "contact.name": name } };
    const options = { returnDocument: "after", runValidators: true } as const;
    const customer = await CustomerModel.findOneAndUpdate(filter, update, {
      ...options,
      upsert: true,
    })
      .exec()
      .catch(async (error: unknown) => {
        if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
          return CustomerModel.findOneAndUpdate(filter, update, options).exec();
        }
        throw error;
      });
    if (!customer) throw new Error("Telegram customer was not saved");
    return issueCustomerSession(customer.id, telegramUserId);
  },
} satisfies ActionSchema;
