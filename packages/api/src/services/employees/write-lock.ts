import { Errors } from "moleculer";
import mongoose, { type ClientSession } from "mongoose";
import { AccountModel } from "../../models/account.js";

const lockId = "employee-accounts";

export async function withEmployeeWrite<T>(write: (session: ClientSession) => Promise<T>) {
  const locks = mongoose.connection.collection<{ _id: string; version: number }>(
    "account_write_locks",
  );
  try {
    await locks.updateOne({ _id: lockId }, { $setOnInsert: { version: 0 } }, { upsert: true });
  } catch (error) {
    if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error;
  }

  return mongoose.connection.transaction(async (session) => {
    await locks.updateOne({ _id: lockId }, { $inc: { version: 1 } }, { session });
    return write(session);
  });
}

export async function assertAnotherAdmin(accountId: string, session: ClientSession) {
  if (
    !(await AccountModel.exists({
      _id: { $ne: accountId },
      role: "admin",
      disabled: { $ne: true },
    }).session(session))
  ) {
    throw new Errors.MoleculerClientError(
      "At least one active administrator is required",
      409,
      "LAST_ADMIN",
    );
  }
}
