import type { PublicProduct } from "@iskra/shared";
import { ArrowRightOutlined } from "@ant-design/icons";
import { Link } from "@tanstack/react-router";
import { m } from "../../../paraglide/messages.js";
import { formatPrice } from "../format";
import { ProductPhoto } from "./product-photo";

export function ProductCard({ product }: { product: PublicProduct }) {
  const typeLabel = product.type === "PRODUCT" ? m.catalog_product() : m.catalog_service();
  return (
    <Link
      to="/products/$id"
      params={{ id: product.id }}
      aria-label={product.name}
      className="catalog-tile"
    >
      <ProductPhoto productId={product.id} imageId={product.coverImageId} name={product.name} />
      <div className="catalog-tile-meta">
        <span>{typeLabel}</span>
        <span title={product.sku} className="truncate">
          {m.catalog_sku({ sku: product.sku })}
        </span>
      </div>
      <div className="catalog-tile-copy">
        <h2 title={product.name}>{product.name}</h2>
        {product.description.trim() && <p>{product.description}</p>}
      </div>
      <div className="catalog-tile-price">
        <strong>{formatPrice(product.priceMinor)}</strong>
        <ArrowRightOutlined aria-hidden="true" />
      </div>
    </Link>
  );
}
