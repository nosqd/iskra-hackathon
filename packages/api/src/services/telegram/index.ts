import type { Health } from "@iskra/shared";
import { Bot, GrammyError, InlineKeyboard } from "grammy";
import type { Service, ServiceSchema } from "moleculer";
import { env } from "../../env.js";
import { configuredModules, installationState, moduleEnabled } from "../../modules.js";
import { status as integrationStatus } from "./actions/status.js";
import { auth } from "./actions/auth.js";
import { notificationWorker, telegramRequestTimeoutSeconds } from "./notify.js";

export function telegramService(token: string): ServiceSchema {
  const bot = new Bot(token, { client: { timeoutSeconds: telegramRequestTimeoutSeconds } });
  const storeUrl = env.TELEGRAM_STORE_URL || env.APP_URL;

  const notifications = notificationWorker(bot.api, storeUrl);

  return {
    name: "telegram",
    dependencies: ["database", "health"],
    actions: { auth, status: integrationStatus, verify: { ...auth, visibility: "public" } },
    events: {
      "order.ready"(this: Service) {
        notifications.wake(this);
      },
    },
    created() {
      bot.chatType("private").command("start", async (ctx) => {
        if (
          (await installationState()).setupRequired ||
          !moduleEnabled("telegramMiniApp") ||
          !storeUrl
        ) {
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
      const { setupRequired } = await installationState();
      const awaitingSetup = setupRequired && !configuredModules();
      if (awaitingSetup || moduleEnabled("telegramNotifications")) notifications.start(this);
      if (!awaitingSetup && !moduleEnabled("telegramMiniApp") && !env.TELEGRAM_STATUS_USER_ID)
        return;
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
      await Promise.all([bot.stop(), notifications.stop()]);
    },
  };
}

export const telegram = env.TELEGRAM_BOT_TOKEN
  ? telegramService(env.TELEGRAM_BOT_TOKEN)
  : ({ name: "telegram", actions: { auth, status: integrationStatus } } satisfies ServiceSchema);
