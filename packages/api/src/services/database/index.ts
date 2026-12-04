import type { ServiceSchema } from "moleculer";
import mongoose from "mongoose";
import { env } from "../../env.js";
import { initializeModules } from "../../modules.js";
import { AccountModel } from "../../models/account.js";
import { CustomerModel } from "../../models/customer.js";
import { InventoryAllocationModel } from "../../models/inventory-allocation.js";
import { ReadyIntentModel } from "../../models/ready-intent.js";
import { InventoryItemModel } from "../../models/inventory-item.js";
import { OrderModel } from "../../models/order.js";
import { OrderOperationModel } from "../../models/order-operation.js";
import { OrderEventModel } from "../../models/order-event.js";
import { ProductModel } from "../../models/product.js";
import { ProductionTaskModel } from "../../models/production-task.js";
import { ReservationModel } from "../../models/reservation.js";

import { readiness } from "./actions/readiness.js";

export async function connectDatabase() {
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5_000,
    autoIndex: false,
  });
  await Promise.all([
    AccountModel.createIndexes(),
    CustomerModel.createIndexes(),
    InventoryItemModel.createIndexes(),
    InventoryAllocationModel.createIndexes(),
    ReadyIntentModel.createIndexes(),
    OrderModel.createIndexes(),
    OrderOperationModel.createIndexes(),
    OrderEventModel.createIndexes(),
    ProductModel.createIndexes(),
    ProductionTaskModel.createIndexes(),
    ReservationModel.createIndexes(),
  ]);
  await initializeModules();
}

export const databaseService = {
  name: "database",
  actions: { readiness },
  async stopped() {
    await mongoose.disconnect();
  },
} satisfies ServiceSchema;
