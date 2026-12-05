import { moduleSchema, type InstallationModule } from "@iskra/shared";
import { getModelForClass, prop } from "@typegoose/typegoose";

class Installation {
  @prop({ type: () => String, required: true })
  public _id!: string;

  @prop({ type: () => String })
  public name?: string;

  @prop({ type: () => [String], enum: moduleSchema.options, required: true })
  public modules!: InstallationModule[];
}

export const InstallationModel = getModelForClass(Installation);
