import { getModelForClass, index, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

@index({ scope: 1, key: 1 }, { unique: true })
export class OrderOperation {
  @prop({ type: () => String, required: true })
  public scope!: string;

  @prop({ type: () => String, required: true, select: false })
  public key!: string;

  @prop({ type: () => String, required: true })
  public requestHash!: string;

  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public orderId!: Types.ObjectId;

  @prop({ type: () => String, required: true, select: false })
  public encryptedResponse!: string;
}

export const OrderOperationModel = getModelForClass(OrderOperation);
