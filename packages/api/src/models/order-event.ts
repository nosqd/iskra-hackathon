import {
  orderEventSchema,
  orderStatusSchema,
  type OrderEvent as OrderEventDto,
} from "@iskra/shared";
import { getModelForClass, index, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

@index({ orderId: 1, occurredAt: 1, _id: 1 })
@index({ orderId: 1, operationId: 1, action: 1 }, { unique: true })
export class OrderEvent {
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public orderId!: Types.ObjectId;

  @prop({ type: () => String, required: true })
  public actorType!: OrderEventDto["actor"]["type"];

  @prop({ type: () => Schema.Types.ObjectId, default: null })
  public actorId!: Types.ObjectId | null;

  @prop({ type: () => String, required: true, enum: orderEventSchema.shape.action.options })
  public action!: OrderEventDto["action"];

  @prop({ type: () => Date, required: true })
  public occurredAt!: Date;

  @prop({ type: () => String, required: true })
  public operationId!: string;

  @prop({ type: () => String, required: true, enum: orderStatusSchema.options })
  public status!: OrderEventDto["status"];

  @prop({ type: () => String, default: null, enum: orderStatusSchema.options })
  public previousStatus!: OrderEventDto["previousStatus"];

  @prop({ type: () => [String], required: true })
  public changedFields!: string[];
}

export const OrderEventModel = getModelForClass(OrderEvent);
