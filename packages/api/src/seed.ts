import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { employeeLoginRequestSchema } from "@iskra/shared";
import { Errors } from "moleculer";
import mongoose from "mongoose";
import sharp from "sharp";
import { demoProducts, reserveDemo } from "./demo-catalog.js";
import { env, readDemoSeedEnv } from "./env.js";
import { AccountModel } from "./models/account.js";
import { CustomerModel } from "./models/customer.js";
import { InventoryItemModel } from "./models/inventory-item.js";
import { OrderModel } from "./models/order.js";
import { ProductModel } from "./models/product.js";
import { ReservationModel } from "./models/reservation.js";
import { hashPassword } from "./password.js";
import { changeProduct } from "./services/catalog/product.js";
import { deleteImage, prepareImage, putImage } from "./services/catalog/storage.js";

const demoContact = { name: "Учебный клиент", email: "customer@example.invalid" };
const legacyDemoSkus = [
  "DEMO-CHAIR",
  "DEMO-TABLE",
  "DEMO-SHELF",
  "DEMO-LAMP",
  "DEMO-DELIVERY",
  "DEMO-ASSEMBLY",
];

async function seedProducts(reset: boolean, withImages: boolean) {
  for (const { image, ...product } of demoProducts) {
    const update = reset ? { $set: product } : { $setOnInsert: product };
    const saved = await ProductModel.findOneAndUpdate({ sku: product.sku }, update, {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }).exec();
    if (!saved) throw new Error(`Demo product ${product.sku} was not saved`);
    if (!withImages || saved.imageIds?.length || (!reset && (saved.revision ?? 0) > 0)) continue;

    await seedProductImage(saved._id.toHexString(), saved.revision ?? 0, image);
  }
}

async function seedProductImage(productId: string, revision: number, image: string) {
  const imageId = randomUUID();
  const icon = await readFile(new URL(`../demo-images/${image}`, import.meta.url));
  const png = await sharp(icon, { density: 144 }).png().toBuffer();
  await putImage(productId, imageId, await prepareImage(png));
  try {
    await changeProduct(productId, revision, {
      imageIds: [imageId],
      coverImageId: imageId,
    });
  } catch (error) {
    if (error instanceof Errors.MoleculerClientError && error.code === 409) {
      await deleteImage(productId, imageId).catch(() =>
        console.warn("Could not clean up demo image", imageId),
      );
    }
    throw error;
  }
}

async function seed(): Promise<void> {
  const reset = process.argv.includes("--reset");
  const args = process.argv.slice(2);
  if (args.some((arg) => !["--reset", "--without-images"].includes(arg)))
    throw new Error("Unknown argument");
  if (reset && env.NODE_ENV !== "development")
    throw new Error("Reset is available only in development");

  const withImages = !args.includes("--without-images");
  if (
    withImages &&
    !(env.S3_ENDPOINT && env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY)
  ) {
    throw new Error("Configure S3 for demo images or use --without-images");
  }

  const password = readDemoSeedEnv().DEMO_EMPLOYEE_PASSWORD;
  const credentials = employeeLoginRequestSchema.shape.password.min(15).safeParse(password);
  if (!credentials.success) throw new Error("DEMO_EMPLOYEE_PASSWORD must be 15 to 256 characters");

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5_000, autoIndex: false });
  const legacyProducts = await ProductModel.exists({ sku: { $in: legacyDemoSkus } });
  const legacyOrder = await OrderModel.exists({
    number: reserveDemo.orderNumber,
    "items.sku": { $in: legacyDemoSkus },
  });
  if (legacyProducts || legacyOrder) {
    throw new Error("Legacy demo data detected. Use a new local database for the Iskra case demo.");
  }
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

  await seedProducts(reset, withImages);

  const stocked = await ProductModel.find({
    sku: { $in: demoProducts.filter((p) => p.type === "PRODUCT").map((p) => p.sku) },
  }).exec();
  for (const product of stocked) {
    const isReserved = product.sku === reserveDemo.sku;
    const onHand = isReserved ? reserveDemo.onHand : reserveDemo.otherProductOnHand;
    const reserved = isReserved ? reserveDemo.reserved : 0;
    const values = { productId: product._id, onHand, reserved };
    await InventoryItemModel.updateOne(
      { productId: product._id },
      reset ? { $set: values } : { $setOnInsert: values },
      { upsert: true },
    );
  }

  const robot = stocked.find((product) => product.sku === reserveDemo.sku);
  if (!robot) throw new Error("Demo robot kit was not saved");
  const customer = await CustomerModel.findOneAndUpdate(
    { "contact.email": demoContact.email },
    reset
      ? { $set: { contact: demoContact } }
      : { $setOnInsert: { contact: demoContact, telegramUserId: null } },
    { upsert: true, returnDocument: "after" },
  ).exec();
  if (!customer) throw new Error("Demo customer was not saved");
  const orderValues = {
    number: reserveDemo.orderNumber,
    source: "CRM",
    customerId: customer._id,
    contact: demoContact,
    items: [
      {
        productId: robot._id,
        sku: robot.sku,
        name: robot.name,
        type: robot.type,
        quantity: reserveDemo.reserved,
        unitPriceMinor: robot.priceMinor,
        lineTotalMinor: robot.priceMinor * reserveDemo.reserved,
        shortageQuantity: 0,
      },
    ],
    totalMinor: robot.priceMinor * reserveDemo.reserved,
    desiredDueAt: null,
    confirmedDueAt: null,
    status: "CONFIRMED",
    assigneeId: null,
    version: 0,
  };
  const order = await OrderModel.findOneAndUpdate(
    { number: reserveDemo.orderNumber },
    reset ? { $set: orderValues } : { $setOnInsert: orderValues },
    { upsert: true, returnDocument: "after" },
  ).exec();
  if (!order) throw new Error("Demo order was not saved");
  if (order.status === "CONFIRMED") {
    await ReservationModel.updateOne(
      { orderId: order._id, productId: robot._id, status: "ACTIVE" },
      reset
        ? { $set: { quantity: reserveDemo.reserved } }
        : {
            $setOnInsert: {
              orderId: order._id,
              productId: robot._id,
              quantity: reserveDemo.reserved,
              status: "ACTIVE",
            },
          },
      { upsert: true },
    );
  }
  if (!withImages) console.warn("Demo image upload skipped (--without-images).");
  console.log(
    `Educational demo data ready. Initial ${reserveDemo.sku} scenario: ${reserveDemo.onHand} on hand, ${reserveDemo.reserved} reserved, ${reserveDemo.onHand - reserveDemo.reserved} available; request ${reserveDemo.requested} to demonstrate a shortage.`,
  );
}

try {
  await seed();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Could not seed demo data");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
