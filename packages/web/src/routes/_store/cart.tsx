import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Button, Empty, Spin, Typography } from "antd";
import { useCart } from "../../features/store/cart";
import { CartItems, CartSummary } from "../../features/store/components/cart-items";
import { catalogOptions } from "../../features/store/queries/catalog";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/_store/cart")({
  head: () => ({ meta: [{ title: m.cart_page_title() }] }),
  component: CartPage,
});

function CartPage() {
  const items = useCart((state) => state.items);
  const setQuantity = useCart((state) => state.setQuantity);
  const catalog = useQuery(catalogOptions);
  const count = Object.keys(items).length;
  const found = catalog.data?.filter((product) => items[product.id]) ?? [];
  const missing = Object.keys(items).filter(
    (id) => !catalog.data?.some((product) => product.id === id),
  );

  return (
    <section className="flex flex-col gap-4">
      <Typography.Title className="store-page-title" style={{ margin: 0 }}>
        {m.cart_title()}
      </Typography.Title>
      {catalog.isPending && <Spin description={m.catalog_loading()} />}
      {catalog.isError && (
        <Alert
          type="error"
          title={m.catalog_load_failed()}
          action={<Button onClick={() => void catalog.refetch()}>{m.catalog_retry()}</Button>}
        />
      )}
      {catalog.isSuccess && count === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={m.cart_empty()}>
          <Link to="/">{m.back_to_catalog()}</Link>
        </Empty>
      )}
      {catalog.isSuccess && count > found.length && (
        <Alert
          type="warning"
          title={m.cart_unavailable()}
          action={
            <Button onClick={() => missing.forEach((id) => setQuantity(id, 0))}>
              {m.cart_remove_unavailable()}
            </Button>
          }
        />
      )}
      {catalog.isSuccess && found.length > 0 && (
        <div className="store-checkout-grid">
          <div className="min-w-0">
            <CartItems products={found} />
          </div>
          <aside className="store-panel flex min-w-0 flex-col gap-3">
            <Typography.Title level={4} style={{ margin: 0 }}>
              {m.store_cart_summary()}
            </Typography.Title>
            <CartSummary products={found}>
              {count === found.length && (
                <Link className="store-primary-action" to="/checkout">
                  {m.checkout_open()}
                </Link>
              )}
              <Link to="/">{m.back_to_catalog()}</Link>
            </CartSummary>
          </aside>
        </div>
      )}
    </section>
  );
}
