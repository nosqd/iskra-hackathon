import type { ServiceSchema } from "moleculer";
import mongoose from "mongoose";
import { env } from "../../env.js";
import { initializeModules } from "../../modules.js";
import { AccountModel } from "../../models/account.js";
import { CustomerAccountModel } from "../../models/customer-account.js";
import { GoogleFlowModel } from "../../models/google-flow.js";
import { CustomerModel } from "../../models/customer.js";
import { EmployeeAuditModel } from "../../models/employee-audit.js";
import { InventoryAllocationModel } from "../../models/inventory-allocation.js";
import { ReadyIntentModel } from "../../models/ready-intent.js";
import { InventoryItemModel } from "../../models/inventory-item.js";
import { InventoryReceiptModel } from "../../models/inventory-receipt.js";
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
    EmployeeAuditModel.createIndexes(),
    CustomerModel.createIndexes(),
    CustomerAccountModel.createIndexes(),
    GoogleFlowModel.createIndexes(),
    InventoryItemModel.createIndexes(),
    InventoryReceiptModel.createIndexes(),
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
