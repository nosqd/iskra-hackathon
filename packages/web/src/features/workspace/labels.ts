import type { OrderEvent, OrderSource, OrderStatus, ProductionStatus } from "@iskra/shared";
import { m } from "../../paraglide/messages.js";
import { getLocale } from "../../paraglide/runtime.js";

export const orderStatusLabels = {
  NEW: m.ops_new,
  CONFIRMED: m.ops_confirmed,
  IN_PRODUCTION: m.ops_in_production,
  READY: m.ops_ready,
  COMPLETED: m.ops_completed,
  CANCELLED: m.ops_cancelled,
} satisfies Record<OrderStatus, () => string>;

export const productionStatusLabels = {
  PENDING: m.ops_pending,
  IN_PROGRESS: m.ops_in_progress,
  COMPLETED: m.ops_produced,
  CANCELLED: m.ops_cancelled,
} satisfies Record<ProductionStatus, () => string>;

export const sourceLabels = {
  WEB: m.ops_web,
  CRM: m.ops_crm,
  TELEGRAM: m.ops_telegram,
} satisfies Record<OrderSource, () => string>;

export const auditLabels = {
  CREATED: m.ops_created,
  UPDATED: m.ops_updated,
  CONFIRMED: m.ops_confirmed,
  PRODUCTION_PLANNED: m.ops_planned,
  PRODUCTION_COMPLETED: m.ops_produced,
  READY: m.ops_ready,
  COMPLETED: m.ops_completed,
  CANCELLED: m.ops_cancelled,
} satisfies Record<OrderEvent["action"], () => string>;

export function formatDate(value: string | null) {
  return value
    ? new Intl.DateTimeFormat(getLocale(), { dateStyle: "short", timeStyle: "short" }).format(
        new Date(value),
      )
    : m.ops_not_set();
}

export const orderStatusColors: Record<OrderStatus, string> = {
  NEW: "default",
  CONFIRMED: "blue",
  IN_PRODUCTION: "gold",
  READY: "green",
  COMPLETED: "cyan",
  CANCELLED: "red",
};

export const productionStatusColors: Record<ProductionStatus, string> = {
  PENDING: "default",
  IN_PROGRESS: "gold",
  COMPLETED: "green",
  CANCELLED: "red",
};
