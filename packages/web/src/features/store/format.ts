import { getLocale } from "../../paraglide/runtime.js";

export function formatPrice(priceMinor: number) {
  return new Intl.NumberFormat(getLocale(), {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: priceMinor % 100 === 0 ? 0 : 2,
  }).format(priceMinor / 100);
}
