import { employeeRoleSchema, type EmployeeRole } from "@project/shared";
import { getModelForClass, prop } from "@typegoose/typegoose";

class Account {
  @prop({ type: () => String, required: true, unique: true })
  public subject!: string;

  @prop({ type: () => String, required: true, enum: employeeRoleSchema.options })
  public role!: EmployeeRole;

  @prop({ type: () => String, select: false })
  public passwordHash?: string;
}

export const AccountModel = getModelForClass(Account);
