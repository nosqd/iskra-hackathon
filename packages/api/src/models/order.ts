import {
  moneyMinorSchema,
  nonnegativeQuantitySchema,
  orderItemSchema,
  orderSourceSchema,
  orderStatusSchema,
  productTypeSchema,
  quantitySchema,
  versionSchema,
  type OrderSource,
  type OrderStatus,
  type ProductType,
} from "@iskra/shared";
import { getModelForClass, index, modelOptions, pre, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";
import { Contact, isValidContact } from "./customer.js";

@modelOptions({ schemaOptions: { _id: false } })
export class OrderItem {
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public productId!: Types.ObjectId;

  @prop({ type: () => String, required: true, maxlength: 64 })
  public sku!: string;

  @prop({ type: () => String, required: true, maxlength: 200 })
  public name!: string;

  @prop({ type: () => String, required: true, enum: productTypeSchema.options })
  public type!: ProductType;

  @prop({
    type: () => Number,
    required: true,
    validate: (value: number) => quantitySchema.safeParse(value).success,
  })
  public quantity!: number;

  @prop({
    type: () => Number,
    required: true,
    validate: (value: number) => moneyMinorSchema.safeParse(value).success,
  })
  public unitPriceMinor!: number;

  @prop({
    type: () => Number,
    required: true,
    validate: (value: number) => moneyMinorSchema.safeParse(value).success,
  })
  public lineTotalMinor!: number;

  @prop({
    type: () => Number,
    required: true,
    validate: (value: number) => nonnegativeQuantitySchema.safeParse(value).success,
  })
  public shortageQuantity!: number;
}

function validOrderItems(items: OrderItem[]): boolean {
  if (items.length < 1 || items.length > 100) return false;
  if (new Set(items.map((item) => item?.productId?.toHexString())).size !== items.length)
    return false;
  return items.every(
    (item) =>
      item &&
      orderItemSchema.safeParse({
        productId: item.productId?.toHexString(),
        sku: item.sku,
        name: item.name,
        type: item.type,
        quantity: item.quantity,
        unitPriceMinor: item.unitPriceMinor,
        lineTotalMinor: item.lineTotalMinor,
        shortageQuantity: item.shortageQuantity,
      }).success,
  );
}

@index({ number: 1 }, { unique: true })
@index({ customerId: 1, createdAt: -1 })
@index({ status: 1, createdAt: -1 })
@modelOptions({ schemaOptions: { timestamps: true } })
@pre<Order>("validate", function () {
  if (!this.items?.every((item) => item != null)) return;
  if (this.totalMinor !== this.items.reduce((sum, item) => sum + item.lineTotalMinor, 0)) {
    this.invalidate("totalMinor", "Invalid order total");
  }
  if (this.status === "IN_PRODUCTION" && !this.confirmedDueAt) {
    this.invalidate("confirmedDueAt", "Production requires a confirmed due date");
  }
  if (
    (this.status === "READY" || this.status === "COMPLETED") &&
    this.items.some((item) => item.shortageQuantity !== 0)
  ) {
    this.invalidate("items", "Ready or completed orders cannot have a shortage");
  }
})
export class Order {
  @prop({ type: () => String, required: true, maxlength: 64 })
  public number!: string;

  @prop({ type: () => String, select: false, index: true, unique: true, sparse: true })
  public trackingTokenHash?: string;

  @prop({ type: () => String, required: true, enum: orderSourceSchema.options })
  public source!: OrderSource;

  @prop({ type: () => Boolean })
  public accountOrder?: boolean;

  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public customerId!: Types.ObjectId;

  @prop({ type: () => Contact, required: true, validate: isValidContact })
  public contact!: Contact;

  @prop({ type: () => [OrderItem], required: true, validate: validOrderItems })
  public items!: OrderItem[];

  @prop({
    type: () => Number,
    required: true,
    validate: (value: number) => moneyMinorSchema.safeParse(value).success,
  })
  public totalMinor!: number;

  @prop({ type: () => Date, default: null })
  public desiredDueAt!: Date | null;

  @prop({ type: () => Date, default: null })
  public confirmedDueAt!: Date | null;

  @prop({ type: () => String, required: true, enum: orderStatusSchema.options, default: "NEW" })
  public status!: OrderStatus;

  @prop({ type: () => Boolean })
  public inventoryUnchecked?: boolean;

  @prop({ type: () => Schema.Types.ObjectId, default: null })
  public assigneeId!: Types.ObjectId | null;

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

export const OrderModel = getModelForClass(Order);
