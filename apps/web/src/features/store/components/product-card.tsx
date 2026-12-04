import type { PublicProduct } from "@project/shared";
import { Card, theme, Typography } from "antd";
import { m } from "../../../paraglide/messages.js";
import { getLocale } from "../../../paraglide/runtime.js";

export function ProductCard({ product }: { product: PublicProduct }) {
  const { token } = theme.useToken();
  const rubles = `${product.priceMinor}e-2` as `${number}`;
  const price = new Intl.NumberFormat(getLocale(), {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: product.priceMinor % 100 === 0 ? 0 : 2,
  }).format(rubles);
  const typeLabel = product.type === "PRODUCT" ? m.catalog_product() : m.catalog_service();

  return (
    <Card
      className="h-full"
      classNames={{ body: "flex h-full flex-col gap-3 wrap-anywhere" }}
      styles={{ body: { padding: token.paddingLG } }}
    >
      <div
        className="flex flex-wrap items-baseline justify-between gap-x-3"
        style={{ color: token.colorTextSecondary, fontSize: token.fontSize }}
      >
        <span>{typeLabel}</span>
        <span>{m.catalog_sku({ sku: product.sku })}</span>
      </div>
      <Typography.Title
        level={2}
        style={{
          margin: 0,
          fontSize: token.fontSizeHeading4,
          lineHeight: token.lineHeightHeading4,
        }}
      >
        {product.name}
      </Typography.Title>
      {product.description.trim() && (
        <Typography.Paragraph className="whitespace-pre-line" style={{ margin: 0 }}>
          {product.description}
        </Typography.Paragraph>
      )}
      <div className="mt-auto pt-3">
        <Typography.Text strong style={{ fontSize: token.fontSizeHeading4 }}>
          {price}
        </Typography.Text>
      </div>
    </Card>
  );
}
