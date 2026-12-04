import { employeeLoginRequestSchema, employeeRoleSchema } from "@iskra/shared";
import mongoose from "mongoose";
import { env, readAccountProvisioningEnv } from "./env.js";
import { AccountModel } from "./models/account.js";
import { assertAnotherAdmin, withEmployeeWrite } from "./services/employees/write-lock.js";
import { hashPassword } from "./password.js";

const provisioningSchema = employeeLoginRequestSchema.extend({
  role: employeeRoleSchema,
  password: employeeLoginRequestSchema.shape.password.min(15),
});

const credentials = readAccountProvisioningEnv();
const account = provisioningSchema.safeParse({
  subject: credentials.EMPLOYEE_SUBJECT,
  role: credentials.EMPLOYEE_ROLE,
  password: credentials.EMPLOYEE_PASSWORD,
});
if (!account.success) {
  console.error("Set a valid employee subject and role, and a password of 15 to 256 characters.");
  process.exitCode = 1;
} else {
  const { subject, role, password } = account.data;
  try {
    const passwordHash = await hashPassword(password);
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5_000, autoIndex: false });
    await AccountModel.createIndexes();
    await withEmployeeWrite(async (session) => {
      const target = await AccountModel.findOne({ subject }).session(session);
      if (target?.role === "admin" && !target.disabled && role !== "admin") {
        await assertAnotherAdmin(target.id, session);
      }
      await AccountModel.updateOne(
        { subject },
        {
          $set: { role, passwordHash, sessionsInvalidatedAt: new Date() },
          $inc: { sessionVersion: 1 },
        },
        { upsert: true, session },
      );
    });
    console.log("Employee account saved.");
  } catch {
    console.error("Could not save the employee account. Check MongoDB settings and access.");
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
