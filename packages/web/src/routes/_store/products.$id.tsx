import { objectIdSchema } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Button, InputNumber, Spin, Typography } from "antd";
import { useState } from "react";
import { useCart } from "../../features/store/cart";
import { ProductGallery } from "../../features/store/components/product-gallery";
import { formatPrice } from "../../features/store/format";
import { productOptions } from "../../features/store/queries/catalog";
import { ApiError } from "../../lib/api";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/_store/products/$id")({
  head: () => ({ meta: [{ title: m.product_page_title() }] }),
  component: ProductPage,
});

function ProductPage() {
  const { id } = Route.useParams();
  const [quantity, setQuantity] = useState<number | null>(1);
  const setCartQuantity = useCart((state) => state.setQuantity);
  const currentQuantity = useCart((state) => state.items[id] ?? 0);
  const product = useQuery({
    ...productOptions(id),
    enabled: objectIdSchema.safeParse(id).success,
  });

  if (
    !objectIdSchema.safeParse(id).success ||
    (product.error instanceof ApiError && product.error.status === 404)
  ) {
    return (
      <Alert
        type="warning"
        title={m.product_not_found()}
        action={<Link to="/">{m.back_to_catalog()}</Link>}
      />
    );
  }
  if (product.isPending) return <Spin description={m.catalog_loading()} />;
  if (product.isError) {
    return (
      <Alert
        type="error"
        title={m.catalog_load_failed()}
        action={<Button onClick={() => void product.refetch()}>{m.catalog_retry()}</Button>}
      />
    );
  }

  return (
    <article className="flex max-w-2xl flex-col gap-5">
      <Link to="/">{m.back_to_catalog()}</Link>
      <Typography.Title style={{ margin: 0 }}>{product.data.name}</Typography.Title>
      <Typography.Text type="secondary">{m.catalog_sku({ sku: product.data.sku })}</Typography.Text>
      <ProductGallery key={`${id}:${product.data.imageIds.join(",")}`} product={product.data} />
      {product.data.description && (
        <Typography.Paragraph className="whitespace-pre-line">
          {product.data.description}
        </Typography.Paragraph>
      )}
      <Typography.Title level={3} style={{ margin: 0 }}>
        {formatPrice(product.data.priceMinor)}
      </Typography.Title>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-2">
          <span>{m.cart_quantity()}</span>
          <InputNumber
            min={1}
            max={1000000}
            precision={0}
            value={quantity}
            onChange={(value) => setQuantity(typeof value === "number" ? value : null)}
          />
        </label>
        <Button
          type="primary"
          disabled={
            !quantity || !Number.isSafeInteger(quantity) || quantity + currentQuantity > 1000000
          }
          onClick={() => {
            if (quantity) setCartQuantity(id, currentQuantity + quantity);
          }}
        >
          {m.cart_add()}
        </Button>
        <Link to="/cart">{m.cart_view()}</Link>
      </div>
    </article>
  );
}
