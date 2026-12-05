import { inventoryItemSchema, type InventoryItem as InventoryItemDto } from "@iskra/shared";
import type { InventoryItem } from "../../models/inventory-item.js";

export function toInventoryItem(
  item: Pick<InventoryItem, "productId" | "onHand" | "reserved">,
): InventoryItemDto {
  return inventoryItemSchema.parse({
    productId: item.productId.toHexString(),
    onHand: item.onHand,
    reserved: item.reserved,
    available: item.onHand - item.reserved,
  });
}
