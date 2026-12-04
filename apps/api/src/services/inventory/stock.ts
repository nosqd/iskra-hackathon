import { inventoryItemSchema, type InventoryItem as InventoryItemDto } from "@project/shared";
import type { InventoryItem } from "../../models/inventory-item.js";

export function toInventoryItem(item: InventoryItem): InventoryItemDto {
  return inventoryItemSchema.parse({
    productId: item.productId.toHexString(),
    onHand: item.onHand,
    reserved: item.reserved,
    available: item.onHand - item.reserved,
  });
}
