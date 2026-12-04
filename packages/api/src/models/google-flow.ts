import { getModelForClass, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

class GoogleFlow {
  @prop({ type: () => String, required: true })
  public _id!: string;
  @prop({ type: () => String, required: true })
  public proofHash!: string;
  @prop({ type: () => String, required: true })
  public verifier!: string;
  @prop({ type: () => String, required: true })
  public nonce!: string;
  @prop({ type: () => Schema.Types.ObjectId })
  public customerId?: Types.ObjectId;
  @prop({ type: () => Date, expires: 0, required: true })
  public expiresAt!: Date;
}

export const GoogleFlowModel = getModelForClass(GoogleFlow);
