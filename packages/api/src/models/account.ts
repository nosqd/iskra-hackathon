import { employeeRoleSchema, type EmployeeRole } from "@iskra/shared";
import { getModelForClass, prop } from "@typegoose/typegoose";

export class Account {
  @prop({ type: () => String, required: true, unique: true })
  public subject!: string;

  @prop({ type: () => String, required: true, enum: employeeRoleSchema.options })
  public role!: EmployeeRole;

  @prop({ type: () => String, select: false })
  public passwordHash?: string;

  @prop({ type: () => Boolean })
  public disabled?: boolean;

  @prop({ type: () => Number })
  public sessionVersion?: number;

  @prop({ type: () => Date })
  public sessionsInvalidatedAt?: Date;
}

export const AccountModel = getModelForClass(Account);
