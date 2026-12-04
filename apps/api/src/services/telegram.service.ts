import type { Health } from "@project/shared";
import { Bot } from "grammy";
import type { ServiceSchema } from "moleculer";
import { env } from "../env.js";

export function telegramService(token: string): ServiceSchema {
  const bot = new Bot(token);

  return {
    name: "telegram",
    dependencies: ["health"],
    created() {
      bot.command("status", async (ctx) => {
        const { components } = await this.broker.call<Health>("health.read");
        await ctx.reply(components.map(({ name, status }) => `${name}: ${status}`).join("\n"));
      });
      bot.catch(() => this.logger.warn("Telegram update failed"));
    },
    async started() {
      await bot.init().catch(() => {
        throw new Error("Telegram bot initialization failed");
      });
      void bot.start().catch(() => this.logger.error("Telegram polling stopped unexpectedly"));
    },
    async stopped() {
      await bot.stop();
    },
  };
}

export const telegram = env.TELEGRAM_BOT_TOKEN
  ? telegramService(env.TELEGRAM_BOT_TOKEN)
  : undefined;
