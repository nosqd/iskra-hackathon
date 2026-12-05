import {
  inventoryItemSchema,
  inventoryReceiptSchema,
  type CatalogListResponse,
  type InventoryReceipt,
} from "@iskra/shared";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Form, InputNumber, Select } from "antd";
import { useRef, useState } from "react";
import { ApiError, apiMutationOptions, request } from "../../../lib/api";
import { m } from "../../../paraglide/messages.js";
import { useWorkspaceCredentials } from "../queries";

export function InventoryReceiptForm({
  products,
  close,
}: {
  products: CatalogListResponse;
  close: () => void;
}) {
  const credentials = useWorkspaceCredentials();
  const [form] = Form.useForm<InventoryReceipt>();
  const [error, setError] = useState<string>();
  const attempt = useRef<{ signature: string; key: string }>(null);
  const busy = useRef(false);
  const mutation = useMutation({
    ...apiMutationOptions(
      ({ body, key }: { body: InventoryReceipt; key: string }) =>
        request({
          method: "POST",
          path: "/api/inventory/receipts",
          body,
          schema: inventoryItemSchema,
          auth: credentials.accessToken,
          idempotencyKey: key,
        }),
      () => [["workspace", credentials.id, "inventory"]],
    ),
    meta: { inlineError: true },
  });

  async function submit(values: InventoryReceipt) {
    if (busy.current) return;
    const parsed = inventoryReceiptSchema.safeParse(values);
    if (!parsed.success) {
      form.setFields([{ name: "quantity", errors: [m.order_quantity_invalid()] }]);
      return;
    }
    const signature = JSON.stringify(parsed.data);
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, key: crypto.randomUUID() };
    busy.current = true;
    setError(undefined);
    try {
      await mutation.mutateAsync({ body: parsed.data, key: attempt.current.key });
      close();
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "PHYSICAL_STOCK_REQUIRED")
        setError(m.inventory_physical_only());
      else if (failure instanceof ApiError && failure.code === "STOCK_QUANTITY_LIMIT")
        setError(m.inventory_quantity_limit());
      else if (failure instanceof ApiError && failure.status === 404)
        setError(m.order_product_invalid());
      else setError(navigator.onLine ? m.request_try_again() : m.request_offline());
    } finally {
      busy.current = false;
    }
  }

  return (
    <Form
      form={form}
      layout="vertical"
      size="middle"
      disabled={mutation.isPending}
      scrollToFirstError={{ focus: true }}
      onFinish={(value) => void submit(value)}
    >
      <Form.Item
        name="productId"
        label={m.ops_product()}
        rules={[{ required: true, message: m.order_product_invalid() }]}
      >
        <Select
          showSearch={{ optionFilterProp: "label" }}
          options={products.map((product) => ({
            value: product.id,
            label: `${product.name} · ${product.sku}`,
          }))}
        />
      </Form.Item>
      <Form.Item
        name="quantity"
        label={m.ops_quantity()}
        rules={[{ required: true, type: "integer", min: 1, message: m.order_quantity_invalid() }]}
      >
        <InputNumber min={1} max={Number.MAX_SAFE_INTEGER} style={{ width: "100%" }} />
      </Form.Item>
      {error && <Alert className="mb-4" showIcon type="error" title={error} />}
      <Button type="primary" htmlType="submit" loading={mutation.isPending} block>
        {m.inventory_receive()}
      </Button>
    </Form>
  );
}
