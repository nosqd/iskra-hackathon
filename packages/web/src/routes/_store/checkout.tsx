import {
  createOrderRequestSchema,
  idempotencyKeySchema,
  type CreateOrderRequest,
  type CreateOrderResponse,
} from "@iskra/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Button, Input, Spin, Typography } from "antd";
import { useRef, useState, type FormEvent } from "react";
import { useCart } from "../../features/store/cart";
import { CartItems, CartSummary } from "../../features/store/components/cart-items";
import { OrderSuccess } from "../../features/store/components/order-success";
import { TelegramSessionStatus } from "../../features/store/components/telegram-session-status";
import { useStoreSession } from "../../features/store/telegram-session";
import { catalogOptions } from "../../features/store/queries/catalog";
import { createOrder, customerOrdersKey } from "../../features/store/queries/order";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/_store/checkout")({
  head: () => ({ meta: [{ title: m.checkout_page_title() }] }),
  component: CheckoutPage,
});

const attemptStorageKey = "store-order-attempt";

async function payloadDigest(payload: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function CheckoutPage() {
  const session = useStoreSession();
  const credentials =
    session.kind === "telegram" || session.kind === "account" ? session.credentials : undefined;
  const canSubmit = session.kind === "guest" || Boolean(credentials);
  const items = useCart((state) => state.items);
  const clearCart = useCart((state) => state.clear);
  const catalog = useQuery(catalogOptions);
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [validationError, setValidationError] = useState(false);
  const [result, setResult] = useState<CreateOrderResponse>();
  const attempt = useRef<{ digest: string; key: string } | undefined>(undefined);
  const submitting = useRef(false);
  const mutation = useMutation({
    mutationFn: ({ input, key }: { input: CreateOrderRequest; key: string }) =>
      createOrder(input, key, credentials?.accessToken),
  });
  const count = Object.keys(items).length;
  const selected = catalog.data?.filter((product) => items[product.id]) ?? [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !canSubmit ||
      submitting.current ||
      !catalog.isSuccess ||
      !count ||
      selected.length !== count
    )
      return;
    const desiredDate = dueAt ? new Date(dueAt) : null;
    if (
      desiredDate &&
      (!Number.isFinite(desiredDate.getTime()) || desiredDate.getTime() <= Date.now())
    ) {
      setValidationError(true);
      return;
    }
    const parsed = createOrderRequestSchema.safeParse({
      contact: { name, ...(phone.trim() && { phone }), ...(email.trim() && { email }) },
      items: selected.map((product) => ({ productId: product.id, quantity: items[product.id] })),
      desiredDueAt: desiredDate?.toISOString() ?? null,
    });
    if (!parsed.success) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    submitting.current = true;
    try {
      const digest = await payloadDigest(
        JSON.stringify(credentials ? [credentials.session.customerId, parsed.data] : parsed.data),
      );
      if (attempt.current?.digest !== digest) {
        const saved = sessionStorage.getItem(attemptStorageKey);
        const [savedDigest, savedKey] = saved?.split(":") ?? [];
        const validSavedKey = idempotencyKeySchema.safeParse(savedKey);
        attempt.current = {
          digest,
          key:
            savedDigest === digest && validSavedKey.success
              ? validSavedKey.data
              : crypto.randomUUID(),
        };
        sessionStorage.setItem(attemptStorageKey, `${digest}:${attempt.current.key}`);
      }
      const created = await mutation.mutateAsync({ input: parsed.data, key: attempt.current.key });
      setResult(created);
      clearCart();
      sessionStorage.removeItem(attemptStorageKey);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["catalog"] }),
        queryClient.invalidateQueries({ queryKey: customerOrdersKey }),
      ]);
    } catch {
      submitting.current = false;
    }
  }

  if (result) return <OrderSuccess result={result} />;

  return (
    <section className="flex flex-col gap-5">
      <Typography.Title className="store-page-title" style={{ margin: 0 }}>
        {m.checkout_title()}
      </Typography.Title>
      {catalog.isPending && <Spin description={m.catalog_loading()} />}
      {catalog.isError && (
        <Alert
          type="error"
          title={m.catalog_load_failed()}
          action={<Button onClick={() => void catalog.refetch()}>{m.catalog_retry()}</Button>}
        />
      )}
      {catalog.isSuccess && (!count || count !== selected.length) && (
        <Alert
          type="warning"
          title={m.checkout_cart_invalid()}
          action={<Link to="/cart">{m.cart_view()}</Link>}
        />
      )}
      {catalog.isSuccess && count > 0 && count === selected.length && (
        <>
          <div className="store-checkout-grid">
            <aside className="store-panel min-w-0">
              <Typography.Title level={4} style={{ margin: 0 }}>
                {m.store_order_summary()}
              </Typography.Title>
              <CartItems products={selected} editable={false} />
              <CartSummary products={selected}>
                <Typography.Text type="secondary">{m.checkout_price_note()}</Typography.Text>
              </CartSummary>
            </aside>
            <form
              onSubmit={(event) => void submit(event)}
              className="flex min-w-0 flex-col gap-4"
              noValidate
            >
              <Typography.Title level={4} style={{ margin: 0 }}>
                {m.store_contacts()}
              </Typography.Title>
              <label className="flex flex-col gap-2">
                <span>{m.checkout_name()}</span>
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={200}
                  required
                />
              </label>
              <Typography.Text type="secondary">{m.store_contact_hint()}</Typography.Text>
              <label className="flex flex-col gap-2">
                <span>{m.checkout_phone()}</span>
                <Input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  autoComplete="tel"
                  maxLength={40}
                />
              </label>
              <label className="flex flex-col gap-2">
                <span>{m.checkout_email()}</span>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  maxLength={254}
                />
              </label>
              <label className="flex flex-col gap-2">
                <span>{m.checkout_due_at()}</span>
                <Input
                  type="datetime-local"
                  value={dueAt}
                  onChange={(event) => setDueAt(event.target.value)}
                />
              </label>
              <TelegramSessionStatus />
              {validationError && <Alert type="error" title={m.checkout_invalid()} />}
              {mutation.isError && (
                <Alert
                  type="error"
                  title={m.checkout_failed()}
                  description={m.checkout_retry_note()}
                />
              )}
              <Button
                type="primary"
                size="large"
                htmlType="submit"
                loading={mutation.isPending}
                disabled={!canSubmit || mutation.isPending}
              >
                {m.checkout_submit()}
              </Button>
            </form>
          </div>
        </>
      )}
      <Link to="/cart">{m.cart_view()}</Link>
    </section>
  );
}
