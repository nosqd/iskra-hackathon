import { randomUUID } from "node:crypto";
import { idParamsSchema, maxProductImages, productImageUploadSchema } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { output } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { changeProduct, productConflict, readProduct } from "../product.js";
import { deleteImage, prepareImage, putImage } from "../storage.js";

const params = productImageUploadSchema.extend(idParamsSchema.shape);

export const uploadImage = {
  params: zodParams(params),
  async handler(ctx: Context<output<typeof params>, RequestMeta>) {
    requireAccess(ctx.meta.user, "catalog:manage");
    const { id, revision, base64 } = ctx.params;
    const product = await readProduct(id);
    if ((product.revision ?? 0) !== revision) return productConflict();
    const images = product.imageIds ?? [];
    if (images.length >= maxProductImages) {
      throw new Errors.MoleculerClientError("Product image limit reached", 422, "IMAGE_LIMIT");
    }

    const imageId = randomUUID();
    await putImage(id, imageId, await prepareImage(base64));
    try {
      return await changeProduct(id, revision, {
        imageIds: [...images, imageId],
        coverImageId: product.coverImageId ?? imageId,
      });
    } catch (error) {
      if (error instanceof Errors.MoleculerClientError && error.code === 409) {
        await deleteImage(id, imageId).catch(() =>
          ctx.broker.logger.warn("Image cleanup failed", id, imageId),
        );
      }
      throw error;
    }
  },
} satisfies ActionSchema;
