import { enabledModulesSchema, moduleSchema, type InstallationModule } from "@iskra/shared";
import { Errors } from "moleculer";
import mongoose, { type ClientSession } from "mongoose";
import { env } from "./env.js";
import { AccountModel } from "./models/account.js";
import { CustomerModel } from "./models/customer.js";
import { InstallationModel } from "./models/installation.js";
import { OrderModel } from "./models/order.js";
import { ProductionTaskModel, activeProductionStatuses } from "./models/production-task.js";
import { ReadyIntentModel } from "./models/ready-intent.js";
import { ReservationModel } from "./models/reservation.js";

export const installationId = "installation";
const telegramModules = ["telegramMiniApp", "telegramNotifications"] as const;
let enabled: InstallationModule[] | undefined;
let name: string | undefined;
let setupRequired = false;

export function defaultModules() {
  const modules = moduleSchema.options.filter(
    (module) => module !== "telegramMiniApp" && module !== "telegramNotifications",
  );
  return env.TELEGRAM_BOT_TOKEN ? [...modules, ...telegramModules] : modules;
}

export function configuredModules() {
  if (!env.ISKRA_MODULES) return undefined;
  return enabledModulesSchema.parse(env.ISKRA_MODULES.split(",").map((module) => module.trim()));
}

export async function checkDependencies(
  next: readonly InstallationModule[],
  session: ClientSession,
) {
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
  const saved = await mongoose.connection.transaction(async (session) => {
    const current = await InstallationModel.findById(installationId).session(session).lean();
    const modules = enabledModulesSchema.parse(requested ?? current?.modules ?? defaultModules());
    const next = moduleSchema.options.filter((module) => modules.includes(module));
    if (next.includes("telegramMiniApp") && !env.TELEGRAM_BOT_TOKEN && !env.MOLECULER_NATS_URL) {
      throw new Error("telegramMiniApp requires TELEGRAM_BOT_TOKEN");
    }
    const pending = Boolean(
      env.ISKRA_SETUP_SECRET && !current?.name && !(await AccountModel.exists({}).session(session)),
    );
    if (
      current &&
      next.length === current.modules.length &&
      next.every((module) => current.modules.includes(module))
    ) {
      return { modules: next, name: current.name, pending };
    }

    await checkDependencies(next, session);
    await InstallationModel.updateOne(
      { _id: installationId },
      { $set: { modules: next } },
      { upsert: true, session },
    );
    return { modules: next, name: current?.name, pending };
  });
  enabled = saved.modules;
  name = saved.name;
  setupRequired = saved.pending;
  if (setupRequired && env.MOLECULER_NATS_URL) {
    throw new Error("Complete first-run setup on one API node before configuring NATS");
  }
}

export async function installationState() {
  if (setupRequired && (await AccountModel.exists({}))) {
    const saved = await InstallationModel.findById(installationId).lean();
    if (!saved) throw new Error("Installation profile missing");
    enabled = saved.modules;
    name = saved.name;
    setupRequired = false;
  }
  return { modules: enabledModules(), name, setupRequired };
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
