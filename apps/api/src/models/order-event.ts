import { getModelForClass, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

export class OrderEvent {
  @prop({ type: () => Schema.Types.ObjectId, required: true, index: true })
  public orderId!: Types.ObjectId;

  @prop({ type: () => String, required: true })
  public actorType!: "EMPLOYEE" | "SYSTEM";

  @prop({ type: () => Schema.Types.ObjectId, default: null })
  public actorId!: Types.ObjectId | null;

  @prop({ type: () => String, required: true })
  public action!: "CREATED";

  @prop({ type: () => Date, required: true })
  public occurredAt!: Date;

  @prop({ type: () => String, required: true })
  public operationId!: string;

  @prop({ type: () => String, required: true })
  public status!: "NEW";

  @prop({ type: () => String, default: null })
  public previousStatus!: null;

  @prop({ type: () => [String], required: true })
  public changedFields!: string[];
}

export const OrderEventModel = getModelForClass(OrderEvent);
