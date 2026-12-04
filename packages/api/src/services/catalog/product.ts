import { Errors } from "moleculer";
import { maxProductImages, productSchema, type PublicProduct } from "@iskra/shared";
import type { Types } from "mongoose";
import { ProductModel, type Product } from "../../models/product.js";

export function toPublicProduct(product: Product & { _id: Types.ObjectId }): PublicProduct {
  return {
    id: product._id.toHexString(),
    sku: product.sku,
    name: product.name,
    description: product.description,
    type: product.type,
    priceMinor: product.priceMinor,
    imageIds: product.imageIds ?? [],
    coverImageId: product.coverImageId ?? null,
  };
}

export function toManagedProduct(product: Product & { _id: Types.ObjectId }) {
  return productSchema.parse({
    ...toPublicProduct(product),
    active: product.active,
    revision: product.revision ?? 0,
  });
}

export async function readProduct(id: string) {
  const product = await ProductModel.findById(id).lean().exec();
  if (!product) throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
  return product;
}

export function productConflict(): never {
  throw new Errors.MoleculerClientError("Product has changed", 409, "PRODUCT_CHANGED");
}

export async function changeProduct(id: string, revision: number, fields: Partial<Product>) {
  const filter =
    revision === 0
      ? { _id: id, $or: [{ revision: 0 }, { revision: { $exists: false } }] }
      : { _id: id, revision };
  const changed = await ProductModel.findOneAndUpdate(
    filter,
    { $set: fields, $inc: { revision: 1 } },
    { new: true, runValidators: true },
  )
    .lean()
    .exec();
  if (!changed) {
    await readProduct(id);
    return productConflict();
  }
  return toManagedProduct(changed);
}

export function handleProductWriteError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    throw new Errors.MoleculerClientError("SKU already exists", 409, "SKU_EXISTS");
  }
  throw error;
}

export async function readProductForImageUpload(id: string, revision: number) {
  const product = await readProduct(id);
  if ((product.revision ?? 0) !== revision) return productConflict();
  if ((product.imageIds?.length ?? 0) >= maxProductImages) {
    throw new Errors.MoleculerClientError("Product image limit reached", 422, "IMAGE_LIMIT");
  }
  return product;
}
