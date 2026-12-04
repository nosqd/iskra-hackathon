import { employeeLoginRequestSchema } from "@project/shared";
import mongoose from "mongoose";
import { env, readDemoSeedEnv } from "./env.js";
import { AccountModel } from "./models/account.js";
import { CustomerModel } from "./models/customer.js";
import { InventoryItemModel } from "./models/inventory-item.js";
import { OrderModel } from "./models/order.js";
import { ProductModel } from "./models/product.js";
import { ReservationModel } from "./models/reservation.js";
import { hashPassword } from "./password.js";

const products = [
  {
    sku: "DEMO-CHAIR",
    name: "Стул Искра",
    description: "Деревянный стул",
    type: "PRODUCT",
    priceMinor: 1250000,
    active: true,
  },
  {
    sku: "DEMO-TABLE",
    name: "Стол Искра",
    description: "Обеденный стол",
    type: "PRODUCT",
    priceMinor: 3650000,
    active: true,
  },
  {
    sku: "DEMO-SHELF",
    name: "Полка Искра",
    description: "Настенная полка",
    type: "PRODUCT",
    priceMinor: 890000,
    active: true,
  },
  {
    sku: "DEMO-LAMP",
    name: "Лампа Искра",
    description: "Настольная лампа",
    type: "PRODUCT",
    priceMinor: 540000,
    active: true,
  },
  {
    sku: "DEMO-DELIVERY",
    name: "Доставка",
    description: "Доставка по городу",
    type: "SERVICE",
    priceMinor: 150000,
    active: true,
  },
  {
    sku: "DEMO-ASSEMBLY",
    name: "Сборка",
    description: "Сборка мебели",
    type: "SERVICE",
    priceMinor: 250000,
    active: true,
  },
] as const;

const demoContact = { name: "Демо клиент", email: "customer@example.invalid" };
const demoOrderNumber = "DEMO-RESERVE-001";

async function seed(): Promise<void> {
  const reset = process.argv.includes("--reset");
  if (process.argv.slice(2).some((arg) => arg !== "--reset")) throw new Error("Unknown argument");
  if (reset && env.NODE_ENV !== "development")
    throw new Error("Reset is available only in development");

  const password = readDemoSeedEnv().DEMO_EMPLOYEE_PASSWORD;
  const credentials = employeeLoginRequestSchema.shape.password.min(15).safeParse(password);
  if (!credentials.success) throw new Error("DEMO_EMPLOYEE_PASSWORD must be 15 to 256 characters");

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5_000, autoIndex: false });
  await Promise.all([
    AccountModel.createIndexes(),
    CustomerModel.createIndexes(),
    InventoryItemModel.createIndexes(),
    OrderModel.createIndexes(),
    ProductModel.createIndexes(),
    ReservationModel.createIndexes(),
  ]);

  const passwordHash = await hashPassword(credentials.data);
  for (const [subject, role] of [
    ["demo.manager", "manager"],
    ["demo.operations", "operations"],
    ["demo.admin", "admin"],
  ] as const) {
    const update = reset
      ? { $set: { role, passwordHash } }
      : { $setOnInsert: { role, passwordHash } };
    await AccountModel.updateOne({ subject }, update, { upsert: true });
  }

  for (const product of products) {
    const update = reset ? { $set: product } : { $setOnInsert: product };
    await ProductModel.updateOne({ sku: product.sku }, update, { upsert: true });
  }

  const stocked = await ProductModel.find({
    sku: { $in: products.filter((p) => p.type === "PRODUCT").map((p) => p.sku) },
  }).exec();
  for (const product of stocked) {
    const onHand = product.sku === "DEMO-CHAIR" ? 100 : 25;
    const reserved = product.sku === "DEMO-CHAIR" ? 60 : 0;
    const values = { productId: product._id, onHand, reserved };
    await InventoryItemModel.updateOne(
      { productId: product._id },
      reset ? { $set: values } : { $setOnInsert: values },
      { upsert: true },
    );
  }

  const chair = stocked.find((product) => product.sku === "DEMO-CHAIR");
  if (!chair) throw new Error("Demo chair was not saved");
  const customer = await CustomerModel.findOneAndUpdate(
    { "contact.email": demoContact.email },
    reset
      ? { $set: { contact: demoContact } }
      : { $setOnInsert: { contact: demoContact, telegramUserId: null } },
    { upsert: true, returnDocument: "after" },
  ).exec();
  if (!customer) throw new Error("Demo customer was not saved");
  const orderValues = {
    number: demoOrderNumber,
    source: "CRM",
    customerId: customer._id,
    contact: demoContact,
    items: [
      {
        productId: chair._id,
        sku: chair.sku,
        name: chair.name,
        type: chair.type,
        quantity: 60,
        unitPriceMinor: chair.priceMinor,
        lineTotalMinor: chair.priceMinor * 60,
        shortageQuantity: 0,
      },
    ],
    totalMinor: chair.priceMinor * 60,
    desiredDueAt: null,
    confirmedDueAt: null,
    status: "CONFIRMED",
    assigneeId: null,
    version: 0,
  };
  const order = await OrderModel.findOneAndUpdate(
    { number: demoOrderNumber },
    reset ? { $set: orderValues } : { $setOnInsert: orderValues },
    { upsert: true, returnDocument: "after" },
  ).exec();
  if (!order) throw new Error("Demo order was not saved");
  await ReservationModel.updateOne(
    { orderId: order._id, productId: chair._id, status: "ACTIVE" },
    reset
      ? { $set: { quantity: 60 } }
      : {
          $setOnInsert: {
            orderId: order._id,
            productId: chair._id,
            quantity: 60,
            status: "ACTIVE",
          },
        },
    { upsert: true },
  );
  console.log("Demo data ready. DEMO-CHAIR has 100 on hand, 60 reserved, 40 available.");
}

try {
  await seed();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Could not seed demo data");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
