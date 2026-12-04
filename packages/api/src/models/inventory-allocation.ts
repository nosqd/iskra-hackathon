import { getModelForClass, index, modelOptions, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

@modelOptions({ schemaOptions: { _id: false } })
export class AllocatedItem {
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public productId!: Types.ObjectId;

  @prop({ type: () => Number, required: true })
  public requested!: number;

  @prop({ type: () => Number, required: true })
  public reserved!: number;

  @prop({ type: () => Number, required: true })
  public shortage!: number;
}

@index({ orderId: 1 }, { unique: true })
class InventoryAllocation {
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public orderId!: Types.ObjectId;

  @prop({ type: () => String, required: true })
  public operationId!: string;

  @prop({ type: () => [AllocatedItem], required: true })
  public items!: AllocatedItem[];
}

export const InventoryAllocationModel = getModelForClass(InventoryAllocation);
