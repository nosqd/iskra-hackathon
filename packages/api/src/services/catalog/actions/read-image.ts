import { productImagePathSchema } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { output } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { ProductModel } from "../../../models/product.js";
import { requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";
import { getImage } from "../storage.js";

type ImagePath = output<typeof productImagePathSchema>;

async function loadImage({ id, imageId }: ImagePath, onlyActive: boolean) {
  if (
    !(await ProductModel.exists({
      _id: id,
      imageIds: imageId,
      ...(onlyActive && { active: true }),
    }))
  ) {
    throw new Errors.MoleculerClientError("Image not found", 404, "NOT_FOUND");
  }
  return getImage(id, imageId);
}

export const readImage = {
  params: zodParams(productImagePathSchema),
  handler(ctx: Context<ImagePath>) {
    requireModule("storefront", "public");
    return loadImage(ctx.params, true);
  },
} satisfies ActionSchema;

export const workspaceImage = {
  params: zodParams(productImagePathSchema),
  handler(ctx: Context<ImagePath, RequestMeta>) {
    requireAccess(ctx.meta.user, "catalog:manage");
    return loadImage(ctx.params, false);
  },
} satisfies ActionSchema;
