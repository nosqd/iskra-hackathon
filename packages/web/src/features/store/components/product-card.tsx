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
      className="store-product-tile"
      aria-label={product.name}
    >
      <ProductPhoto productId={product.id} imageId={product.coverImageId} name={product.name} />
      <div className="store-product-meta">
        <span>{typeLabel}</span>
        <span className="truncate" title={product.sku}>
          {m.catalog_sku({ sku: product.sku })}
        </span>
      </div>
      <div className="store-card-copy">
        <h2 className="store-card-title" title={product.name}>
          {product.name}
        </h2>
        {product.description && <p className="store-card-description">{product.description}</p>}
      </div>
      <div className="store-tile-bottom">
        <strong>{formatPrice(product.priceMinor)}</strong>
        <ArrowRightOutlined aria-hidden="true" className="store-tile-arrow" />
      </div>
    </Link>
  );
}
