import type { ServiceSchema } from "moleculer";
import mongoose from "mongoose";
import { env } from "../../env.js";
import { AccountModel } from "../../models/account.js";
import { CustomerModel } from "../../models/customer.js";
import { OrderModel } from "../../models/order.js";
import { ProductModel } from "../../models/product.js";

import { readiness } from "./actions/readiness.js";

export const databaseService = {
  name: "database",
  actions: { readiness },
  async started() {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5_000,
      autoIndex: false,
    });
    await Promise.all([
      AccountModel.createIndexes(),
      CustomerModel.createIndexes(),
      OrderModel.createIndexes(),
      ProductModel.createIndexes(),
    ]);
  },
  async stopped() {
    await mongoose.disconnect();
  },
} satisfies ServiceSchema;
