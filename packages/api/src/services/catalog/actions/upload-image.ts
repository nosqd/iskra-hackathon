import { randomUUID } from "node:crypto";
import { idParamsSchema, productImageUploadSchema } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { output } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { changeProduct, readProductForImageUpload } from "../product.js";
import {
  deleteImage,
  deleteImageUpload,
  prepareImage,
  putImage,
  readImageUpload,
} from "../storage.js";
import { readUploadTicket } from "../upload-ticket.js";

const params = productImageUploadSchema.extend(idParamsSchema.shape);

export const uploadImage = {
  params: zodParams(params),
  tracing: false,
  async handler(ctx: Context<output<typeof params>, RequestMeta>) {
    const employee = requireAccess(ctx.meta.user, "catalog:manage");
    const { id, ticket } = ctx.params;
    const { revision, uploadId } = await readUploadTicket(ticket, employee.id, id);
    const product = await readProductForImageUpload(id, revision);

    const imageId = randomUUID();
    try {
      await putImage(id, imageId, await prepareImage(await readImageUpload(uploadId)));
    } catch (error) {
      if (error instanceof Errors.MoleculerError) throw error;
      ctx.broker.logger.warn(
        "Product image storage operation failed",
        error instanceof Error ? error.name : "Unknown",
      );
      throw new Errors.MoleculerClientError(
        "Image storage unavailable",
        503,
        "SERVICE_UNAVAILABLE",
      );
    }
    try {
      const updated = await changeProduct(id, revision, {
        imageIds: [...(product.imageIds ?? []), imageId],
        coverImageId: product.coverImageId ?? imageId,
      });
      await deleteImageUpload(uploadId).catch(() =>
        ctx.broker.logger.warn("Image upload cleanup failed", id, uploadId),
      );
      return updated;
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
