import type { PublicProduct } from "@iskra/shared";
import { Link } from "@tanstack/react-router";
import { Button, InputNumber, Typography } from "antd";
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
  const total = selected.reduce(
    (sum, product) => sum + product.priceMinor * (items[product.id] ?? 0),
    0,
  );

  return (
    <div className="flex flex-col gap-4">
      <ul className="m-0 list-none divide-y p-0">
        {selected.map((product) => (
          <li key={product.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="flex min-w-0 flex-1 basis-44 flex-col gap-1">
              <Link className="wrap-anywhere" to="/products/$id" params={{ id: product.id }}>
                {product.name}
              </Link>
              <Typography.Text type="secondary">{formatPrice(product.priceMinor)}</Typography.Text>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {editable ? (
                <InputNumber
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
                <span>{m.cart_quantity_value({ quantity: String(items[product.id] ?? 0) })}</span>
              )}
              <strong>{formatPrice(product.priceMinor * (items[product.id] ?? 0))}</strong>
              {editable && (
                <Button onClick={() => setQuantity(product.id, 0)}>{m.cart_remove()}</Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex justify-between gap-4 border-t pt-4">
        <Typography.Text strong>{m.cart_preliminary_total()}</Typography.Text>
        <Typography.Text strong>{formatPrice(total)}</Typography.Text>
      </div>
    </div>
  );
}
