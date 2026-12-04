import { getModelForClass, index, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

const deliveryStatuses = ["PENDING", "SENDING", "SENT", "FAILED", "SKIPPED", "UNKNOWN"] as const;
type DeliveryStatus = (typeof deliveryStatuses)[number];

@index({ status: 1, occurredAt: 1 })
@index({ status: 1, startedAt: 1 })
@index({ status: 1, nextAttemptAt: 1, occurredAt: 1 })
class ReadyIntent {
  @prop({ type: () => Schema.Types.ObjectId, required: true, unique: true })
  public eventId!: Types.ObjectId;

  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public orderId!: Types.ObjectId;

  @prop({ type: () => Number, required: true })
  public orderVersion!: number;

  @prop({ type: () => Date, required: true })
  public occurredAt!: Date;

  @prop({ type: () => String, enum: deliveryStatuses, default: "PENDING" })
  public status!: DeliveryStatus;

  @prop({ type: () => String, default: null })
  public recipient!: string | null;

  @prop({ type: () => Number, default: 0 })
  public attempts!: number;

  @prop({ type: () => Date })
  public startedAt?: Date;

  @prop({ type: () => Date })
  public nextAttemptAt?: Date;

  @prop({ type: () => String })
  public failureCode?: string;
}

export const ReadyIntentModel = getModelForClass(ReadyIntent);
