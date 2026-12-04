import { GrammyError, InlineKeyboard, type Api } from "grammy";
import type { Service } from "moleculer";
import { CustomerModel } from "../../models/customer.js";
import { OrderModel } from "../../models/order.js";
import { ReadyIntentModel } from "../../models/ready-intent.js";

const intervalMs = 3_000;
export const telegramRequestTimeoutSeconds = 15;
const claimTimeoutMs = 2 * 60_000;
const pending = { $or: [{ status: "PENDING" as const }, { status: { $exists: false } }] };

export function notificationWorker(api: Api, storeUrl: string) {
  let timer: ReturnType<typeof setInterval> | undefined;
  let active: Promise<void> | undefined;

  async function deliver(service: Service) {
    const orderLink = storeUrl ? new URL("/my-orders", storeUrl).href : "";
    await ReadyIntentModel.updateMany(
      { status: "SENDING", startedAt: { $lt: new Date(Date.now() - claimTimeoutMs) } },
      { $set: { status: "UNKNOWN", failureCode: "INTERRUPTED" } },
    );
    const batch = await ReadyIntentModel.find(pending).sort({ occurredAt: 1 }).limit(25).lean();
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
      const unclaimed = { _id: intent._id, ...pending };
      if (!order || !recipient) {
        await ReadyIntentModel.updateOne(unclaimed, { $set: { status: "SKIPPED" } });
        continue;
      }

      const startedAt = new Date();
      const claim = await ReadyIntentModel.updateOne(unclaimed, {
        $set: { status: "SENDING", recipient, startedAt },
        $inc: { attempts: 1 },
      });
      if (!claim.modifiedCount) continue;

      const sending = { _id: intent._id, status: "SENDING" as const, startedAt };
      const options = orderLink
        ? { reply_markup: new InlineKeyboard().webApp("Мои заказы", orderLink) }
        : {};
      const failure = await api
        .sendMessage(recipient, `Заказ ${order.number} готов.`, options)
        .then(
          () => null,
          (error: unknown) =>
            error instanceof GrammyError
              ? { status: "FAILED", failureCode: `TELEGRAM_${error.error_code}` }
              : { status: "UNKNOWN", failureCode: "REQUEST_UNCERTAIN" },
        );
      await ReadyIntentModel.updateOne(sending, { $set: failure ?? { status: "SENT" } });
      if (failure)
        service.logger.warn(
          "Telegram order notification",
          intent.eventId.toHexString(),
          intent.orderId.toHexString(),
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
