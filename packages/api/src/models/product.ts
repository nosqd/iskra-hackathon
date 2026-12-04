import { moneyMinorSchema, productTypeSchema, type ProductType } from "@iskra/shared";
import { getModelForClass, index, prop } from "@typegoose/typegoose";

@index({ sku: 1 }, { unique: true })
@index({ active: 1, sku: 1 })
export class Product {
  @prop({ type: () => String, required: true, trim: true, maxlength: 64 })
  public sku!: string;

  @prop({ type: () => String, required: true, trim: true, maxlength: 200 })
  public name!: string;

  @prop({
    type: () => String,
    default: "",
    maxlength: 4000,
    validate: (value: string) => typeof value === "string",
  })
  public description!: string;

  @prop({ type: () => String, required: true, enum: productTypeSchema.options })
  public type!: ProductType;

  @prop({
    type: () => Number,
    required: true,
    validate: (value: number) => moneyMinorSchema.safeParse(value).success,
  })
  public priceMinor!: number;

  @prop({ type: () => Boolean, required: true })
  public active!: boolean;

  @prop({ type: () => [String], default: [] })
  public imageIds?: string[];

  @prop({ type: () => String, default: null })
  public coverImageId?: string | null;

  @prop({ type: () => Number, default: 0 })
  public revision?: number;
}

export const ProductModel = getModelForClass(Product);
