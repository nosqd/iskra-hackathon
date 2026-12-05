import { GrammyError, InlineKeyboard, type Api } from "grammy";
import type { Service } from "moleculer";
import { installationState } from "../../modules.js";
import { CustomerModel } from "../../models/customer.js";
import { OrderModel } from "../../models/order.js";
import { ReadyIntentModel } from "../../models/ready-intent.js";

const intervalMs = 3_000;
export const telegramRequestTimeoutSeconds = 15;
const claimTimeoutMs = 2 * 60_000;
const pending = { $or: [{ status: "PENDING" as const }, { status: { $exists: false } }] };

const attemptLimit = 5;

interface NotificationChannel {
  send(recipient: string, orderNumber: string): Promise<unknown>;
}

function telegramChannel(api: Api, storeUrl: string): NotificationChannel {
  const orderLink = storeUrl ? new URL("/my-orders", storeUrl).href : "";
  const options = orderLink
    ? { reply_markup: new InlineKeyboard().webApp("Мои заказы", orderLink) }
    : {};
  return {
    send: (recipient, orderNumber) =>
      api.sendMessage(recipient, `Заказ ${orderNumber} готов.`, options),
  };
}

function failedDelivery(error: unknown, attempt: number) {
  if (!(error instanceof GrammyError) || error.error_code >= 500) {
    return { status: "UNKNOWN", failureCode: "REQUEST_UNCERTAIN" };
  }
  const failureCode = `TELEGRAM_${error.error_code}`;
  if (error.error_code !== 429 || attempt >= attemptLimit) return { status: "FAILED", failureCode };
  const backoff = Math.min(300, 3 * 2 ** (attempt - 1));
  const delay = Math.max(error.parameters.retry_after ?? 0, backoff);
  return { status: "FAILED", failureCode, nextAttemptAt: new Date(Date.now() + delay * 1000) };
}

export function notificationWorker(api: Api, storeUrl: string) {
  const channel = telegramChannel(api, storeUrl);
  let timer: ReturnType<typeof setInterval> | undefined;
  let active: Promise<void> | undefined;

  async function deliver(service: Service) {
    const { modules, setupRequired } = await installationState();
    if (setupRequired || !modules.includes("telegramNotifications")) return;
    const available = {
      $or: [
        ...pending.$or,
        {
          status: "FAILED" as const,
          failureCode: "TELEGRAM_429",
          attempts: { $lt: attemptLimit },
          nextAttemptAt: { $lte: new Date() },
        },
      ],
    };
    await ReadyIntentModel.updateMany(
      { status: "SENDING", startedAt: { $lt: new Date(Date.now() - claimTimeoutMs) } },
      { $set: { status: "UNKNOWN", failureCode: "INTERRUPTED" } },
    );
    const batch = await ReadyIntentModel.find(available).sort({ occurredAt: 1 }).limit(25).lean();
    for (const intent of batch) {
      if (!timer) return;
      const order = await OrderModel.findOne({
        _id: intent.orderId,
        source: "TELEGRAM",
        status: { $in: ["READY", "COMPLETED"] },
      })
        .select("number customerId")
        .lean();
      const customer =
        order && (await CustomerModel.findById(order.customerId).select("telegramUserId").lean());
      const recipient = customer?.telegramUserId;
      const unclaimed = { _id: intent._id, ...available };
      if (!order || !recipient || (intent.recipient && intent.recipient !== recipient)) {
        await ReadyIntentModel.updateOne(unclaimed, { $set: { status: "SKIPPED" } });
        continue;
      }

      const startedAt = new Date();
      const claim = await ReadyIntentModel.updateOne(unclaimed, {
        $set: { status: "SENDING", recipient, startedAt },
        $inc: { attempts: 1 },
        $unset: { nextAttemptAt: 1, failureCode: 1 },
      });
      if (!claim.modifiedCount) continue;

      const sending = { _id: intent._id, status: "SENDING" as const, startedAt };
      const failure = await channel.send(recipient, order.number).then(
        () => null,
        (error: unknown) => failedDelivery(error, (intent.attempts ?? 0) + 1),
      );
      await ReadyIntentModel.updateOne(sending, { $set: failure ?? { status: "SENT" } });
      if (failure)
        service.logger.warn(
          "Telegram order notification",
          intent.eventId.toHexString(),
          failure.failureCode,
        );
    }
  }

  return {
    wake(service: Service) {
      if (!timer || active) return;
      active = deliver(service)
        .catch(() => service.logger.error("Telegram notification queue processing failed"))
        .finally(() => {
          active = undefined;
        });
    },
    start(service: Service) {
      timer = setInterval(() => this.wake(service), intervalMs);
      this.wake(service);
    },
    async stop() {
      clearInterval(timer);
      timer = undefined;
      await active;
    },
  };
}
