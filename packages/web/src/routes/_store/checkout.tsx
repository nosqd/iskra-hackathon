import { OrderDueField, parseOrderDue } from "../../features/orders/OrderDueField";
import {
  createOrderRequestSchema,
  idempotencyKeySchema,
  orderIssues,
  orderPhoneSchema,
  type OrderIssue,
  type CreateOrderRequest,
  type CreateOrderResponse,
} from "@iskra/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Button, Form, Input, Spin, Typography } from "antd";
import { useRef, useState } from "react";
import { useCart } from "../../features/store/cart";
import { CartItems, CartSummary } from "../../features/store/components/cart-items";
import { OrderSuccess } from "../../features/store/components/order-success";
import { TelegramSessionStatus } from "../../features/store/components/telegram-session-status";
import { useStoreSession } from "../../features/store/telegram-session";
import { catalogOptions } from "../../features/store/queries/catalog";
import { createOrder, customerOrdersKey } from "../../features/store/queries/order";
import {
  describeOrderIssue,
  orderErrorIssues,
  orderFailure,
  orderField,
} from "../../features/orders/validation";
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

interface CheckoutValues {
  name: string;
  phone?: string;
  email?: string;
  desiredDueAt?: string;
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
  const [form] = Form.useForm<CheckoutValues>();
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const summary = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<CreateOrderResponse>();
  const attempt = useRef<{ digest: string; key: string } | undefined>(undefined);
  const submitting = useRef(false);
  const mutation = useMutation({
    meta: { inlineError: true },
    mutationFn: ({ input, key }: { input: CreateOrderRequest; key: string }) =>
      createOrder(input, key, credentials?.accessToken),
  });
  const count = Object.keys(items).length;
  const selected = catalog.data?.filter((product) => items[product.id]) ?? [];

  function showIssues(issues: OrderIssue[]) {
    const fieldErrors = issues.flatMap((issue) => {
      const field = orderField(issue);
      return typeof field === "string" && field !== "confirmedDueAt"
        ? [{ name: field, errors: [describeOrderIssue(issue)] }]
        : [];
    });
    const alerts = issues
      .filter((issue) => typeof orderField(issue) !== "string")
      .map(describeOrderIssue);
    setValidationErrors(alerts);
    form.setFields(fieldErrors);
    const first = fieldErrors[0];
    if (first) form.scrollToField(first.name, { focus: true, block: "nearest" });
    else if (alerts.length) requestAnimationFrame(() => summary.current?.focus());
  }

  async function submit({ name, phone, email, desiredDueAt }: CheckoutValues) {
    if (
      !canSubmit ||
      submitting.current ||
      !catalog.isSuccess ||
      !count ||
      selected.length !== count
    )
      return;
    form.setFields(
      (["name", "phone", "email", "desiredDueAt"] as const).map((field) => ({
        name: field,
        errors: [],
      })),
    );
    setValidationErrors([]);
    const contact = {
      name,
      ...(phone?.trim() && { phone: phone.trim() }),
      ...(email?.trim() && { email: email.trim() }),
    };
    const desiredDate = parseOrderDue(desiredDueAt);
    const parsed = createOrderRequestSchema.safeParse({
      contact,
      items: selected.map((product) => ({ productId: product.id, quantity: items[product.id] })),
      desiredDueAt: desiredDate?.toJSON() ?? null,
    });
    const issues = parsed.success ? [] : orderIssues(parsed.error.issues);
    if (contact.phone && !orderPhoneSchema.safeParse(contact.phone).success)
      issues.push({ reason: "phone" });
    if (desiredDate?.isValid() === false) issues.push({ reason: "desiredDueAt" });
    if (issues.length) showIssues(issues);
    if (!parsed.success || issues.length) return;
    if (desiredDate && desiredDate.valueOf() <= Date.now()) {
      form.setFields([{ name: "desiredDueAt", errors: [m.order_date_future()] }]);
      form.scrollToField("desiredDueAt", { focus: true, block: "nearest" });
      return;
    }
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
    } catch (error) {
      const serverIssues = orderErrorIssues(error);
      if (serverIssues) showIssues(serverIssues);
      else setValidationErrors([orderFailure(error)]);
    } finally {
      submitting.current = false;
    }
  }

  if (result) return <OrderSuccess result={result} />;

  return (
    <section className="flex flex-col gap-6">
      <Typography.Title className="app-page-title" style={{ margin: 0 }}>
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
        <div className="purchase-grid checkout-grid">
          <aside className="form-panel checkout-review flex min-w-0 flex-col gap-4">
            <h2 className="form-section-title mb-0">{m.store_order_summary()}</h2>
            <CartItems products={selected} editable={false} />
            <CartSummary products={selected}>
              <Typography.Text type="secondary">{m.checkout_price_note()}</Typography.Text>
              <Link to="/cart" className="app-secondary-link">
                {m.cart_view()}
              </Link>
            </CartSummary>
          </aside>
          <Form<CheckoutValues>
            form={form}
            layout="vertical"
            size="large"
            scrollToFirstError={{ focus: true }}
            onFinish={(values) => void submit(values)}
            className="form-panel checkout-form"
            noValidate
          >
            <h2 className="form-section-title">{m.store_contacts()}</h2>
            <Form.Item
              name="name"
              label={m.checkout_name()}
              rules={[{ required: true, whitespace: true, message: m.order_name_invalid() }]}
            >
              <Input autoComplete="name" maxLength={200} />
            </Form.Item>
            <div className="grid grid-cols-1 gap-x-3 md:grid-cols-2">
              <Form.Item name="phone" label={m.checkout_phone()}>
                <Input type="tel" autoComplete="tel" maxLength={40} />
              </Form.Item>
              <Form.Item name="email" label={m.checkout_email()}>
                <Input type="email" autoComplete="email" maxLength={254} />
              </Form.Item>
            </div>
            <Typography.Paragraph type="secondary" className="text-xs" style={{ marginTop: -8 }}>
              {m.order_contact_hint()}
            </Typography.Paragraph>
            <OrderDueField name="desiredDueAt" label={m.checkout_due_at()} />
            <TelegramSessionStatus />
            {validationErrors.length > 0 && (
              <div ref={summary} tabIndex={-1} className="mb-4 flex flex-col gap-2">
                {validationErrors.map((error) => (
                  <Alert key={error} type="error" showIcon title={error} />
                ))}
              </div>
            )}
            <Button
              type="primary"
              block
              htmlType="submit"
              loading={mutation.isPending}
              disabled={!canSubmit || mutation.isPending}
            >
              {m.checkout_submit()}
            </Button>
          </Form>
        </div>
      )}
      {(!catalog.isSuccess || count === 0 || count !== selected.length) && (
        <Link to="/cart">{m.cart_view()}</Link>
      )}
    </section>
  );
}
