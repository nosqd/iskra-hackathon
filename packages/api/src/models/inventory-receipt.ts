import { getModelForClass, index, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

@index({ actorId: 1, key: 1 }, { unique: true })
class InventoryReceipt {
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public actorId!: Types.ObjectId;
  @prop({ type: () => String, required: true, select: false })
  public key!: string;
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public productId!: Types.ObjectId;
  @prop({ type: () => Number, required: true })
  public quantity!: number;
  @prop({ type: () => Number, required: true })
  public onHand!: number;
  @prop({ type: () => Number, required: true })
  public reserved!: number;
  @prop({ type: () => Date, required: true, default: Date.now })
  public receivedAt!: Date;
}

export const InventoryReceiptModel = getModelForClass(InventoryReceipt);
