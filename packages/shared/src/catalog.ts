import { z } from "zod";
import { moneyMinorSchema, objectIdSchema } from "./domain.js";

export const productTypeSchema = z.enum(["PRODUCT", "SERVICE"]);

export const productSchema = z.strictObject({
  id: objectIdSchema,
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  description: z.string().max(4000),
  type: productTypeSchema,
  priceMinor: moneyMinorSchema,
  active: z.boolean(),
});

export const publicProductSchema = productSchema.omit({ active: true });
export const catalogListRequestSchema = z.strictObject({});
export const catalogListResponseSchema = z.array(publicProductSchema);
export const catalogReadResponseSchema = publicProductSchema;

export type ProductType = z.infer<typeof productTypeSchema>;
export type Product = z.infer<typeof productSchema>;
export type PublicProduct = z.infer<typeof publicProductSchema>;
export type CatalogListResponse = z.infer<typeof catalogListResponseSchema>;
