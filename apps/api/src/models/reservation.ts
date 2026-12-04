import { quantitySchema, reservationStatusSchema, type ReservationStatus } from "@project/shared";
import { getModelForClass, index, modelOptions, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

@index(
  { orderId: 1, productId: 1 },
  { unique: true, partialFilterExpression: { status: "ACTIVE" } },
)
@modelOptions({ schemaOptions: { timestamps: true } })
export class Reservation {
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public orderId!: Types.ObjectId;

  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public productId!: Types.ObjectId;

  @prop({
    type: () => Number,
    required: true,
    validate: (value: number) => quantitySchema.safeParse(value).success,
  })
  public quantity!: number;

  @prop({
    type: () => String,
    required: true,
    enum: reservationStatusSchema.options,
    default: "ACTIVE",
  })
  public status!: ReservationStatus;

  public createdAt!: Date;
  public updatedAt!: Date;
}

export const ReservationModel = getModelForClass(Reservation);
