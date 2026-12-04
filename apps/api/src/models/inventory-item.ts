import { nonnegativeQuantitySchema } from "@project/shared";
import { getModelForClass, index, pre, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

@index({ productId: 1 }, { unique: true })
@pre<InventoryItem>("validate", function () {
  if (this.reserved > this.onHand) {
    this.invalidate("reserved", "Reserved quantity must not exceed on-hand quantity");
  }
})
export class InventoryItem {
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public productId!: Types.ObjectId;

  @prop({
    type: () => Number,
    required: true,
    default: 0,
    validate: (value: number) => nonnegativeQuantitySchema.safeParse(value).success,
  })
  public onHand!: number;

  @prop({
    type: () => Number,
    required: true,
    default: 0,
    validate: (value: number) => nonnegativeQuantitySchema.safeParse(value).success,
  })
  public reserved!: number;
}

export const InventoryItemModel = getModelForClass(InventoryItem);
