import { customerClaimSchema, trackingOrderSchema, type CustomerAuthResponse } from "@iskra/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Button, Card, Empty, Form, Input, Modal, Spin, Typography } from "antd";
import { TelegramSessionStatus } from "../../features/store/components/telegram-session-status";
import { TrackingDetails } from "../../features/store/components/tracking-details";
import { useState } from "react";
import { ApiError, request } from "../../lib/api";
import { customerOrdersKey, customerOrdersOptions } from "../../features/store/queries/order";
import { useStoreSession } from "../../features/store/telegram-session";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/_store/my-orders")({
  head: () => ({ meta: [{ title: m.customer_orders_title() }] }),
  component: MyOrders,
});

function MyOrders() {
  const session = useStoreSession();
  return (
    <section className="flex max-w-2xl flex-col gap-5">
      <Typography.Title className="app-page-title" style={{ margin: 0 }}>
        {m.customer_orders_title()}
      </Typography.Title>
      <TelegramSessionStatus />
      {session.kind === "guest" && (
        <Link to="/account/login" search={{ next: "/my-orders" }}>
          {m.customer_sign_in()}
        </Link>
      )}
      {session.kind === "account" && <ClaimOrder credentials={session.credentials} />}
      {(session.kind === "telegram" || session.kind === "account") && (
        <CustomerOrders credentials={session.credentials} />
      )}
    </section>
  );
}

function CustomerOrders({ credentials }: { credentials: CustomerAuthResponse }) {
  const orders = useQuery(customerOrdersOptions(credentials));
  if (orders.isPending) return <Spin description={m.tracking_loading()} />;
  if (orders.isError) {
    return (
      <Alert
        type="error"
        title={m.tracking_failed()}
        action={
          <Button loading={orders.isFetching} onClick={() => void orders.refetch()}>
            {m.catalog_retry()}
          </Button>
        }
      />
    );
  }
  if (!orders.data.length) return <Empty description={m.customer_orders_empty()} />;
  return orders.data.map((order) => (
    <Card key={order.number} size="small" styles={{ body: { display: "grid", gap: 12 } }}>
      <TrackingDetails order={order} titleLevel={2} />
    </Card>
  ));
}

function ClaimOrder({ credentials }: { credentials: CustomerAuthResponse }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const client = useQueryClient();
  const claim = useMutation({
    meta: { inlineError: true },
    mutationFn: (body: { token: string; contact: string }) =>
      request({
        method: "POST",
        path: "/api/customer/orders/claim",
        schema: trackingOrderSchema,
        body,
        auth: credentials.accessToken,
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: customerOrdersKey });
      setOpen(false);
    },
  });
  async function submit({ link, contact }: { link: string; contact: string }) {
    const url = URL.parse(link, window.location.origin);
    const token =
      url?.origin === window.location.origin
        ? /^\/tracking\/([0-9a-f]{64})\/?$/i.exec(url.pathname)?.[1]
        : undefined;
    const parsed = customerClaimSchema.safeParse({ token, contact });
    if (!parsed.success) {
      setError(m.request_invalid());
      return;
    }
    setError(undefined);
    try {
      await claim.mutateAsync(parsed.data);
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 404
          ? m.customer_claim_failed()
          : m.request_failed(),
      );
    }
  }
  return (
    <>
      <Button
        className="self-start"
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
      >
        {m.customer_claim_order()}
      </Button>
      <Modal
        open={open}
        destroyOnHidden
        onCancel={() => setOpen(false)}
        title={m.customer_claim_order()}
        footer={null}
      >
        <Form
          layout="vertical"
          size="middle"
          disabled={claim.isPending}
          onFinish={(value) => void submit(value)}
        >
          <Form.Item name="link" label={m.customer_claim_link()}>
            <Input maxLength={1024} />
          </Form.Item>
          <Form.Item name="contact" label={m.customer_claim_contact()}>
            <Input maxLength={254} />
          </Form.Item>
          {error && <Alert className="mb-3" type="error" title={error} />}
          <Button type="primary" htmlType="submit" loading={claim.isPending}>
            {m.customer_claim_order()}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
