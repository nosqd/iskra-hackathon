import type { PublicProduct } from "@iskra/shared";
import { Link } from "@tanstack/react-router";
import { Card, theme, Typography } from "antd";
import { m } from "../../../paraglide/messages.js";
import { formatPrice } from "../format";

import { ProductPhoto } from "./product-photo";

export function ProductCard({ product }: { product: PublicProduct }) {
  const { token } = theme.useToken();
  const typeLabel = product.type === "PRODUCT" ? m.catalog_product() : m.catalog_service();

  return (
    <Card
      className="h-full"
      classNames={{ body: "flex h-full flex-col gap-3 wrap-anywhere" }}
      styles={{ body: { padding: token.paddingLG } }}
    >
      <Link to="/products/$id" params={{ id: product.id }} aria-label={product.name}>
        <ProductPhoto productId={product.id} imageId={product.coverImageId} name={product.name} />
      </Link>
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
        <Link to="/products/$id" params={{ id: product.id }}>
          {product.name}
        </Link>
      </Typography.Title>
      {product.description.trim() && (
        <Typography.Paragraph className="whitespace-pre-line" style={{ margin: 0 }}>
          {product.description}
        </Typography.Paragraph>
      )}
      <div className="mt-auto pt-3">
        <Typography.Text strong style={{ fontSize: token.fontSizeHeading4 }}>
          {formatPrice(product.priceMinor)}
        </Typography.Text>
        <div className="mt-3">
          <Link to="/products/$id" params={{ id: product.id }}>
            {m.product_view()}
          </Link>
        </div>
      </div>
    </Card>
  );
}
