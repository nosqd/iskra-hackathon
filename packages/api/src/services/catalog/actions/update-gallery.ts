import { idParamsSchema, productGallerySchema } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { output } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { changeProduct, productConflict, readProduct } from "../product.js";
import { deleteImage } from "../storage.js";

const params = productGallerySchema.safeExtend(idParamsSchema.shape);

export const updateGallery = {
  params: zodParams(params),
  async handler(ctx: Context<output<typeof params>, RequestMeta>) {
    requireAccess(ctx.meta.user, "catalog:manage");
    const { id, revision, imageIds, coverImageId } = ctx.params;
    const product = await readProduct(id);
    if ((product.revision ?? 0) !== revision) return productConflict();

    const previous = product.imageIds ?? [];
    if (imageIds.some((imageId) => !previous.includes(imageId))) {
      throw new Errors.MoleculerClientError("Unknown product image", 422, "INVALID_PRODUCT_IMAGE");
    }
    const updated = await changeProduct(id, revision, { imageIds, coverImageId });
    const removed = previous.filter((imageId) => !imageIds.includes(imageId));
    await Promise.all(
      removed.map((imageId) =>
        deleteImage(id, imageId).catch(() =>
          ctx.broker.logger.warn("Image cleanup failed", id, imageId),
        ),
      ),
    );
    return updated;
  },
} satisfies ActionSchema;
