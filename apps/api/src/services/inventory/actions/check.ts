import {
  inventoryCheckRequestSchema,
  inventoryCheckResponseSchema,
  type InventoryCheckRequest,
  type InventoryCheckResponse,
} from "@project/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { RequestMeta } from "../../../auth.js";
import { InventoryItemModel } from "../../../models/inventory-item.js";
import { ProductModel } from "../../../models/product.js";
import { requireInventoryRead } from "../access.js";
import { toInventoryItem } from "../stock.js";

export const check = {
  params: {
    $$strict: true,
    items: {
      type: "array",
      min: 1,
      max: 100,
      items: {
        type: "object",
        strict: true,
        props: {
          productId: { type: "string", pattern: /^[0-9a-f]{24}$/ },
          quantity: { type: "number", integer: true, min: 1, max: Number.MAX_SAFE_INTEGER },
        },
      },
    },
  },
  async handler(ctx: Context<InventoryCheckRequest, RequestMeta>): Promise<InventoryCheckResponse> {
    requireInventoryRead(ctx.meta.user);
    const params = inventoryCheckRequestSchema.safeParse(ctx.params);
    if (!params.success) {
      throw new Errors.MoleculerClientError("Invalid request parameters", 422, "VALIDATION_ERROR");
    }

    const ids = params.data.items.map((item) => item.productId);
    const products = await ProductModel.find({ _id: { $in: ids } })
      .select("type")
      .lean()
      .exec();
    if (products.length !== ids.length) {
      throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
    }
    if (products.some((product) => product.type !== "PRODUCT")) {
      throw new Errors.MoleculerClientError(
        "Stock checks apply only to physical products",
        422,
        "VALIDATION_ERROR",
      );
    }

    const stock = await InventoryItemModel.find({ productId: { $in: ids } })
      .lean()
      .exec();
    const availableById = new Map(
      stock.map((item) => {
        const dto = toInventoryItem(item);
        return [dto.productId, dto.available] as const;
      }),
    );

    return inventoryCheckResponseSchema.parse({
      items: params.data.items.map(({ productId, quantity }) => {
        const available = availableById.get(productId) ?? 0;
        return {
          productId,
          requested: quantity,
          available,
          shortage: Math.max(0, quantity - available),
        };
      }),
    });
  },
} satisfies ActionSchema;
