import type { PublicProduct } from "@iskra/shared";
import { Link } from "@tanstack/react-router";
import { Button, InputNumber, Typography } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { ProductPhoto } from "./product-photo";
import { useCart } from "../cart";
import { formatPrice } from "../format";
import { m } from "../../../paraglide/messages.js";

export function CartItems({
  products,
  editable = true,
}: {
  products: PublicProduct[];
  editable?: boolean;
}) {
  const items = useCart((state) => state.items);
  const setQuantity = useCart((state) => state.setQuantity);
  const selected = products.filter((product) => items[product.id]);

  return (
    <ul className="m-0 list-none p-0">
      {selected.map((product) => (
        <li key={product.id} className="store-cart-row flex flex-wrap items-center gap-3 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="w-20 shrink-0">
              <ProductPhoto
                productId={product.id}
                imageId={product.coverImageId}
                name={product.name}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
              <Link to="/products/$id" params={{ id: product.id }}>
                {product.name}
              </Link>
              <Typography.Text type="secondary">{formatPrice(product.priceMinor)}</Typography.Text>
            </div>
          </div>
          <div className="store-cart-controls flex items-center gap-3">
            {editable ? (
              <InputNumber
                className="w-24"
                min={1}
                max={1000000}
                precision={0}
                aria-label={m.cart_quantity()}
                value={items[product.id] ?? 1}
                onChange={(value) => {
                  if (typeof value === "number") setQuantity(product.id, value);
                }}
              />
            ) : (
              <Typography.Text type="secondary">
                {m.cart_quantity_value({ quantity: String(items[product.id] ?? 0) })}
              </Typography.Text>
            )}
            <strong className="tabular-nums">
              {formatPrice(product.priceMinor * (items[product.id] ?? 0))}
            </strong>
            {editable && (
              <Button
                type="text"
                icon={<DeleteOutlined />}
                title={m.cart_remove()}
                aria-label={m.cart_remove()}
                onClick={() => setQuantity(product.id, 0)}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CartSummary({
  products,
  children,
}: {
  products: PublicProduct[];
  children?: ReactNode;
}) {
  const items = useCart((state) => state.items);
  const total = products.reduce(
    (sum, product) => sum + product.priceMinor * (items[product.id] ?? 0),
    0,
  );
  return (
    <div className="store-total flex flex-col gap-4 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Typography.Text>{m.cart_preliminary_total()}</Typography.Text>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {formatPrice(total)}
        </Typography.Title>
      </div>
      {children}
    </div>
  );
}
