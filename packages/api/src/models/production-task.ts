import {
  productionStatusSchema,
  quantitySchema,
  versionSchema,
  type ProductionStatus,
} from "@iskra/shared";
import { getModelForClass, index, modelOptions, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

export const activeProductionStatuses = ["PENDING", "IN_PROGRESS"] satisfies ProductionStatus[];

@index(
  { orderId: 1, productId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: activeProductionStatuses } } },
)
@modelOptions({ schemaOptions: { timestamps: true } })
export class ProductionTask {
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

  @prop({ type: () => Date, required: true })
  public dueAt!: Date;

  @prop({
    type: () => String,
    required: true,
    default: "PENDING",
    enum: productionStatusSchema.options,
  })
  public status!: ProductionStatus;

  @prop({
    type: () => Number,
    required: true,
    default: 0,
    validate: (value: number) => versionSchema.safeParse(value).success,
  })
  public version!: number;

  public createdAt!: Date;
  public updatedAt!: Date;
}

export const ProductionTaskModel = getModelForClass(ProductionTask);
