import { getModelForClass, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

class ReadyIntent {
  @prop({ type: () => Schema.Types.ObjectId, required: true, unique: true })
  public eventId!: Types.ObjectId;

  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public orderId!: Types.ObjectId;

  @prop({ type: () => Number, required: true })
  public orderVersion!: number;

  @prop({ type: () => Date, required: true })
  public occurredAt!: Date;
}

export const ReadyIntentModel = getModelForClass(ReadyIntent);
