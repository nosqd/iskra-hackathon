import { z } from "zod";
import { moneyMinorSchema, objectIdSchema } from "./domain.js";

export const productTypeSchema = z.enum(["PRODUCT", "SERVICE"]);
export const productImageIdSchema = z.uuidv4();
export const maxProductImages = 8;
export const maxProductImageBytes = 4 * 1024 * 1024;
const imageIdsSchema = z.array(productImageIdSchema).max(maxProductImages);
const revisionSchema = z.number().int().nonnegative();

export const productInputSchema = z.strictObject({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  description: z.string().max(4000),
  type: productTypeSchema,
  priceMinor: moneyMinorSchema,
});

export const productSchema = productInputSchema.extend({
  id: objectIdSchema,
  active: z.boolean(),
  imageIds: imageIdsSchema.default([]),
  coverImageId: productImageIdSchema.nullable().default(null),
  revision: revisionSchema,
});

export const publicProductSchema = productSchema.omit({ active: true, revision: true });
export const catalogListRequestSchema = z.strictObject({});
export const catalogListResponseSchema = z.array(publicProductSchema);
export const catalogReadResponseSchema = publicProductSchema;
export const managedCatalogSchema = z.array(productSchema);
export const productUpdateSchema = productInputSchema.omit({ type: true }).extend({
  revision: revisionSchema,
});
export const productRevisionSchema = z.strictObject({ revision: revisionSchema });
export const productImageUploadSchema = z.strictObject({
  ticket: z.string().min(1).max(2048),
});
export const productImageUploadFormSchema = z.strictObject({
  url: z.url({ protocol: /^https?$/ }),
  fields: z.record(z.string(), z.string()),
  ticket: productImageUploadSchema.shape.ticket,
});
export const productGallerySchema = productRevisionSchema
  .extend({
    imageIds: imageIdsSchema,
    coverImageId: productImageIdSchema.nullable(),
  })
  .refine(
    ({ imageIds, coverImageId }) =>
      new Set(imageIds).size === imageIds.length &&
      (imageIds.length === 0
        ? coverImageId === null
        : coverImageId !== null && imageIds.includes(coverImageId)),
  );
export const productImagePathSchema = z.strictObject({
  id: objectIdSchema,
  imageId: productImageIdSchema,
});

export type ProductType = z.infer<typeof productTypeSchema>;
export type ProductInput = z.infer<typeof productInputSchema>;
export type Product = z.infer<typeof productSchema>;
export type PublicProduct = z.infer<typeof publicProductSchema>;
export type CatalogListResponse = z.infer<typeof catalogListResponseSchema>;
