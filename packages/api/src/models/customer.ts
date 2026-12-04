import {
  customerContactSchema,
  customerProfileContactSchema,
  telegramUserIdSchema,
} from "@iskra/shared";
import { getModelForClass, index, modelOptions, prop } from "@typegoose/typegoose";

@modelOptions({ schemaOptions: { _id: false } })
export class Contact {
  @prop({ type: () => String, required: true, trim: true, maxlength: 200 })
  public name!: string;

  @prop({ type: () => String, trim: true, minlength: 3, maxlength: 40 })
  public phone?: string;

  @prop({ type: () => String, maxlength: 254 })
  public email?: string;
}

export function isValidContact(contact: Contact): boolean {
  return customerContactSchema.safeParse({
    name: contact.name,
    phone: contact.phone,
    email: contact.email,
  }).success;
}

@index(
  { telegramUserId: 1 },
  { unique: true, partialFilterExpression: { telegramUserId: { $type: "string" } } },
)
export class Customer {
  @prop({
    type: () => Contact,
    required: true,
    validate: (contact: Contact) =>
      customerProfileContactSchema.safeParse({
        name: contact.name,
        phone: contact.phone,
        email: contact.email,
      }).success,
  })
  public contact!: Contact;

  @prop({
    type: () => String,
    default: null,
    validate: (value: string | null) => telegramUserIdSchema.nullable().safeParse(value).success,
  })
  public telegramUserId!: string | null;
}

export const CustomerModel = getModelForClass(Customer);
