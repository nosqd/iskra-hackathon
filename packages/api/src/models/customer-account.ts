import { getModelForClass, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

class CustomerAccount {
  @prop({ type: () => Schema.Types.ObjectId, required: true, unique: true })
  public customerId!: Types.ObjectId;
  @prop({ type: () => String, unique: true, sparse: true })
  public username?: string;
  @prop({ type: () => String, unique: true, sparse: true })
  public googleSubject?: string;
  @prop({ type: () => String, select: false })
  public passwordHash?: string;
  @prop({ type: () => String, select: false })
  public recoveryHash?: string;
  @prop({ type: () => Number, required: true, default: 0 })
  public sessionVersion!: number;
}

export const CustomerAccountModel = getModelForClass(CustomerAccount);
