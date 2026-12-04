import { getModelForClass, index, prop } from "@typegoose/typegoose";
import { Schema, type Types } from "mongoose";

@index({ occurredAt: -1 })
class EmployeeAudit {
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public actorId!: Types.ObjectId;
  @prop({ type: () => Schema.Types.ObjectId, required: true })
  public accountId!: Types.ObjectId;
  @prop({ type: () => String, enum: ["CREATED", "UPDATED"], required: true })
  public action!: "CREATED" | "UPDATED";
  @prop({ type: () => [String], required: true })
  public changes!: string[];
  @prop({ type: () => Date, required: true })
  public occurredAt!: Date;
}

export const EmployeeAuditModel = getModelForClass(EmployeeAudit);
