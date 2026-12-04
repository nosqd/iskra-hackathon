import { roleSchema, type Role } from "@project/shared";
import { getModelForClass, prop } from "@typegoose/typegoose";

class Account {
  @prop({ type: () => String, required: true, unique: true })
  public subject!: string;

  @prop({ type: () => String, required: true, enum: roleSchema.options })
  public role!: Role;
}

export const AccountModel = getModelForClass(Account);
