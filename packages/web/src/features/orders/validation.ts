import { orderIssuesSchema, type OrderIssue } from "@iskra/shared";
import { ApiError } from "../../lib/api";
import { m } from "../../paraglide/messages.js";

const fieldMessages = {
  name: m.order_name_invalid,
  phone: m.order_phone_invalid,
  email: m.order_email_invalid,
  contact: m.order_contact_required,
  desiredDueAt: m.order_date_invalid,
  confirmedDueAt: m.order_date_invalid,
  productId: m.order_product_invalid,
  quantity: m.order_quantity_invalid,
  items: m.order_items_invalid,
  duplicateItem: m.order_duplicate_invalid,
  total: m.order_total_invalid,
  form: m.request_invalid,
};

export function describeOrderIssue(issue: OrderIssue) {
  const message = fieldMessages[issue.reason]();
  return "row" in issue ? m.order_row_error({ row: issue.row + 1, message }) : message;
}

export function orderErrorIssues(error: unknown) {
  return error instanceof ApiError && error.code === "VALIDATION_ERROR"
    ? orderIssuesSchema.safeParse(error.details).data?.fields
    : undefined;
}

export function orderFailure(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === "VERSION_CONFLICT") return m.order_version_conflict();
    if (error.code === "DUE_DATE_REQUIRED") return m.order_due_edit_hint();
    if (error.code === "INSUFFICIENT_STOCK") return m.ops_insufficient_stock();
    if (error.code === "PRODUCTION_RUNNING") return m.ops_production_running();
    if (error.status === 401) return m.request_authenticate();
    if (error.status === 403) return m.request_forbidden();
    if (error.status === 409) return m.request_conflict();
    if (error.status === 422) return m.request_invalid();
    if (error.status === 429) return m.request_rate_limited();
  }
  return navigator.onLine ? m.request_try_again() : m.request_offline();
}

export function orderField(
  issue: OrderIssue,
):
  | "name"
  | "phone"
  | "email"
  | "desiredDueAt"
  | "confirmedDueAt"
  | ["items", number, "productId"]
  | ["items", number, "quantity"]
  | undefined {
  if ("row" in issue)
    return issue.reason === "quantity"
      ? ["items", issue.row, "quantity"]
      : ["items", issue.row, "productId"];
  const { reason } = issue;
  if (reason === "contact") return "phone";
  if (
    reason === "name" ||
    reason === "phone" ||
    reason === "email" ||
    reason === "desiredDueAt" ||
    reason === "confirmedDueAt"
  )
    return reason;
  return undefined;
}
