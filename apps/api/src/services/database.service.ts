import type { ServiceSchema } from "moleculer";
import mongoose from "mongoose";
import { env } from "../env.js";
import { AccountModel } from "../models/account.js";

export const databaseService = {
  name: "database",
  async started() {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5_000,
      autoIndex: false,
    });
    await AccountModel.createIndexes();
  },
  async stopped() {
    await mongoose.disconnect();
  },
} satisfies ServiceSchema;
