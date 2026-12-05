import { orderPhoneSchema, type OrderIssue } from "@iskra/shared";
import { Errors } from "moleculer";

export function invalidOrder(fields: OrderIssue[]) {
  return new Errors.MoleculerClientError("Invalid order fields", 422, "VALIDATION_ERROR", {
    fields,
  });
}

export function validateOrderPhone(phone?: string) {
  if (phone && !orderPhoneSchema.safeParse(phone).success)
    throw invalidOrder([{ reason: "phone" }]);
}
