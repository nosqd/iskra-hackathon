import { enabledModulesSchema, moduleSchema, type InstallationModule } from "@iskra/shared";
import { Errors } from "moleculer";
import mongoose, { type ClientSession } from "mongoose";
import { env } from "./env.js";
import { CustomerModel } from "./models/customer.js";
import { InstallationModel } from "./models/installation.js";
import { OrderModel } from "./models/order.js";
import { ProductionTaskModel, activeProductionStatuses } from "./models/production-task.js";
import { ReadyIntentModel } from "./models/ready-intent.js";
import { ReservationModel } from "./models/reservation.js";

const installationId = "installation";
const telegramModules = ["telegramMiniApp", "telegramNotifications"] as const;
let enabled: readonly InstallationModule[] | undefined;

function defaultModules() {
  const modules = moduleSchema.options.filter(
    (module) => module !== "telegramMiniApp" && module !== "telegramNotifications",
  );
  return env.TELEGRAM_BOT_TOKEN ? [...modules, ...telegramModules] : modules;
}

function configuredModules() {
  if (!env.ISKRA_MODULES) return undefined;
  return enabledModulesSchema.parse(env.ISKRA_MODULES.split(",").map((module) => module.trim()));
}

async function checkDependencies(next: readonly InstallationModule[], session: ClientSession) {
  if (
    !next.includes("inventory") &&
    (await ReservationModel.exists({ status: "ACTIVE" }).session(session))
  ) {
    throw new Error("Cannot disable inventory while stock reservations are active");
  }
  if (
    !next.includes("production") &&
    ((await ProductionTaskModel.exists({
      status: { $in: activeProductionStatuses },
    }).session(session)) ||
      (await OrderModel.exists({ status: "IN_PRODUCTION" }).session(session)))
  ) {
    throw new Error("Cannot disable production while orders or tasks are in production");
  }
  if (next.includes("telegramNotifications")) return;

  if (await ReadyIntentModel.exists({ status: "SENDING" }).session(session)) {
    throw new Error("Cannot disable Telegram notifications while a delivery is in progress");
  }
  const [delivery] = await ReadyIntentModel.aggregate([
    {
      $match: {
        $or: [
          { status: "PENDING" },
          { status: { $exists: false } },
          { status: "FAILED", nextAttemptAt: { $type: "date" } },
        ],
      },
    },
    {
      $lookup: {
        from: OrderModel.collection.name,
        localField: "orderId",
        foreignField: "_id",
        as: "order",
      },
    },
    { $unwind: "$order" },
    { $match: { "order.source": "TELEGRAM", "order.status": { $in: ["READY", "COMPLETED"] } } },
    {
      $lookup: {
        from: CustomerModel.collection.name,
        localField: "order.customerId",
        foreignField: "_id",
        as: "customer",
      },
    },
    { $match: { customer: { $elemMatch: { telegramUserId: { $type: "string" } } } } },
    { $limit: 1 },
  ]).session(session);
  if (delivery)
    throw new Error("Cannot disable Telegram notifications while deliveries are queued");
}

export async function initializeModules() {
  const requested = configuredModules();
  enabled = await mongoose.connection.transaction(async (session) => {
    const saved = await InstallationModel.findById(installationId).session(session).lean();
    const modules = enabledModulesSchema.parse(requested ?? saved?.modules ?? defaultModules());
    const next = moduleSchema.options.filter((module) => modules.includes(module));
    if (next.includes("telegramMiniApp") && !env.TELEGRAM_BOT_TOKEN && !env.MOLECULER_NATS_URL) {
      throw new Error("telegramMiniApp requires TELEGRAM_BOT_TOKEN");
    }
    if (
      saved &&
      next.length === saved.modules.length &&
      next.every((module) => saved.modules.includes(module))
    ) {
      return next;
    }

    await checkDependencies(next, session);
    await InstallationModel.updateOne(
      { _id: installationId },
      { $set: { modules: next } },
      { upsert: true, session },
    );
    return next;
  });
}

export function enabledModules() {
  if (!enabled) throw new Error("Installation modules have not been initialized");
  return enabled;
}

export function moduleEnabled(module: InstallationModule) {
  return enabledModules().includes(module);
}

export function requireModule(
  module: InstallationModule,
  visibility: "staff" | "public" = "staff",
) {
  if (moduleEnabled(module)) return;
  if (visibility === "public") {
    throw new Errors.MoleculerClientError("Route or resource not found", 404, "NOT_FOUND");
  }
  throw new Errors.MoleculerClientError(
    "Module disabled for this installation",
    409,
    "MODULE_DISABLED",
  );
}
