import { productImagePathSchema } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { output } from "zod";
import { ProductModel } from "../../../models/product.js";
import { zodParams } from "../../../validation.js";
import { getImage } from "../storage.js";

export const readImage = {
  params: zodParams(productImagePathSchema),
  async handler(ctx: Context<output<typeof productImagePathSchema>>) {
    const { id, imageId } = ctx.params;
    if (!(await ProductModel.exists({ _id: id, imageIds: imageId }))) {
      throw new Errors.MoleculerClientError("Image not found", 404, "NOT_FOUND");
    }
    return getImage(id, imageId);
  },
} satisfies ActionSchema;
