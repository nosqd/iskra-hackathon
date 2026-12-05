import { readFileSync } from "node:fs";
import { createEmployeeSchema } from "@iskra/shared";
import mongoose from "mongoose";
import { env, readAccountProvisioningEnv } from "./env.js";
import { AccountModel } from "./models/account.js";
import { assertAnotherAdmin, withEmployeeWrite } from "./services/employees/write-lock.js";
import { hashPassword } from "./password.js";

const [command, adminSubject, ...extra] = process.argv.slice(2);
const createOnly = command === "--create-admin";
if (command !== undefined && (!createOnly || !adminSubject || extra.length)) {
  console.error("Usage: node dist/provision-account.js --create-admin LOGIN < password-file");
  process.exit(1);
}
if (createOnly && process.stdin.isTTY) {
  console.error("Pass the administrator password through stdin.");
  process.exit(1);
}

const credentials = createOnly ? undefined : readAccountProvisioningEnv();
const account = createEmployeeSchema.safeParse({
  subject: createOnly ? adminSubject : credentials?.EMPLOYEE_SUBJECT,
  role: createOnly ? "admin" : credentials?.EMPLOYEE_ROLE,
  password: createOnly
    ? readFileSync(0, "utf8").replace(/\r?\n$/, "")
    : credentials?.EMPLOYEE_PASSWORD,
});
if (!account.success) {
  console.error("Set a valid employee subject and role, and a password of 15 to 256 characters.");
  process.exit(1);
}
const { subject, role, password } = account.data;
try {
  const passwordHash = await hashPassword(password);
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5_000, autoIndex: false });
  await AccountModel.createIndexes();
  const created = await withEmployeeWrite(async (session) => {
    const target = await AccountModel.findOne({ subject }).session(session);
    if (createOnly) {
      if (target) return false;
      await new AccountModel({ subject, role, passwordHash }).save({ session });
      return true;
    }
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
    return true;
  });
  if (created) console.log(createOnly ? "Administrator created." : "Employee account saved.");
  else {
    console.error("An employee with that login already exists.");
    process.exitCode = 1;
  }
} catch {
  console.error("Could not save the employee account. Check MongoDB settings and access.");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
