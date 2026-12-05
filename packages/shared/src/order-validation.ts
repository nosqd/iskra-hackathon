import { z } from "zod";

export const orderPhoneSchema = z
  .string()
  .regex(/^\+?[0-9(][0-9 ().-]*$/)
  .refine((phone) => {
    const digits = phone.replace(/\D/g, "").length;
    return digits >= 7 && digits <= 15;
  });

const contactReason = z.enum(["name", "phone", "email", "contact"]);
const dateReason = z.enum(["desiredDueAt", "confirmedDueAt"]);
const itemReason = z.enum(["productId", "quantity", "duplicateItem"]);
const orderReason = z.enum(["items", "total", "form"]);

export const orderIssueSchema = z.union([
  z.strictObject({ reason: contactReason.or(dateReason).or(orderReason) }),
  z.strictObject({ reason: itemReason, row: z.int().min(0).max(99) }),
]);
export const orderIssuesSchema = z.strictObject({
  fields: z.array(orderIssueSchema).min(1).max(201),
});
export type OrderIssue = z.infer<typeof orderIssueSchema>;

export function orderIssues(issues: readonly { path: readonly PropertyKey[]; code?: string }[]) {
  const unique = new Map<string, OrderIssue>();
  for (const { path, code } of issues) {
    const [field, index, lineField] = path;
    const contact = field === "contact" ? contactReason.safeParse(index ?? field).data : undefined;
    const date = dateReason.safeParse(field).data;
    const line =
      field === "items"
        ? orderIssueSchema.safeParse({
            reason: lineField === "productId" && code === "custom" ? "duplicateItem" : lineField,
            row: index,
          }).data
        : undefined;
    const reason = contact ?? date ?? (field === "items" ? "items" : "form");
    const issue: OrderIssue = line ?? { reason };
    unique.set(JSON.stringify(issue), issue);
  }
  return [...unique.values()];
}
