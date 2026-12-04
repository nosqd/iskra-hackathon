import type { Health } from "@iskra/shared";
import { Bot, GrammyError, InlineKeyboard } from "grammy";
import type { ServiceSchema } from "moleculer";
import { env } from "../../env.js";

export function telegramService(token: string): ServiceSchema {
  const bot = new Bot(token);
  const storeUrl = env.TELEGRAM_STORE_URL || env.APP_URL;

  return {
    name: "telegram",
    dependencies: ["health"],
    created() {
      bot.chatType("private").command("start", async (ctx) => {
        if (!storeUrl) {
          await ctx.reply("Магазин пока недоступен.");
          return;
        }

        await ctx.reply("Откройте каталог магазина.", {
          reply_markup: new InlineKeyboard().webApp("Открыть магазин", storeUrl),
        });
      });

      bot.chatType("private").command("status", async (ctx) => {
        if (ctx.from.id !== env.TELEGRAM_STATUS_USER_ID) return;

        const { services } = await this.broker.call<Health>("health.read");
        const lines = services.map(({ fullName, instances }) => {
          const available = instances.filter(({ status }) => status === "available").length;
          return `${fullName} — доступно ${available} из ${instances.length}`;
        });
        await ctx.reply(lines.join("\n") || "Нет зарегистрированных сервисов");
      });
      bot.catch(() => this.logger.warn("Telegram update failed"));
    },
    async started() {
      await bot.init().catch(() => {
        throw new Error("Telegram bot initialization failed");
      });
      void bot.start().catch((error: unknown) => {
        if (error instanceof GrammyError && error.error_code === 409) {
          this.logger.error(
            "Telegram polling conflict; check that only one replica uses the token",
          );
          return;
        }
        this.logger.error("Telegram polling stopped unexpectedly");
      });
    },
    async stopped() {
      await bot.stop();
    },
  };
}

export const telegram = env.TELEGRAM_BOT_TOKEN
  ? telegramService(env.TELEGRAM_BOT_TOKEN)
  : undefined;
