import { createOrderRequestSchema, type Order, type CatalogListResponse } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Form, Input, InputNumber, Select, Space } from "antd";
import { useState } from "react";
import { m } from "../../../paraglide/messages.js";
import { internalCatalogOptions, useWorkspaceCredentials, useWorkspaceWrite } from "../queries";

interface Values {
  name: string;
  phone?: string;
  email?: string;
  items: { productId: string; quantity: number }[];
  desiredDueAt?: string;
  confirmedDueAt?: string;
}

function localDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function toTimestamp(value?: string) {
  return value ? new Date(value).toISOString() : null;
}

function LineFields({ products }: { products: CatalogListResponse }) {
  return (
    <Form.List name="items">
      {(fields, { add, remove }) => (
        <div className="flex flex-col gap-2">
          {fields.map(({ key, name }) => (
            <div key={key} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-start gap-2">
              <Form.Item
                name={[name, "productId"]}
                rules={[{ required: true, message: m.ops_required() }]}
              >
                <Select
                  aria-label={m.ops_product()}
                  showSearch={{ optionFilterProp: "label" }}
                  options={products.map((product) => ({
                    value: product.id,
                    label: `${product.name} · ${product.sku}`,
                  }))}
                />
              </Form.Item>
              <Form.Item
                name={[name, "quantity"]}
                rules={[{ required: true, message: m.ops_required() }]}
              >
                <InputNumber
                  aria-label={m.ops_quantity()}
                  min={1}
                  max={Number.MAX_SAFE_INTEGER}
                  precision={0}
                  className="w-full"
                />
              </Form.Item>
              <Button danger disabled={fields.length <= 1} onClick={() => remove(name)}>
                {m.ops_remove()}
              </Button>
            </div>
          ))}
          <Button
            className="self-start"
            disabled={fields.length >= 100}
            onClick={() => add({ quantity: 1 })}
          >
            {m.ops_add_item()}
          </Button>
        </div>
      )}
    </Form.List>
  );
}

export function OrderForm({ order, close }: { order?: Order; close: () => void }) {
  const credentials = useWorkspaceCredentials();
  const catalog = useQuery(internalCatalogOptions(credentials));
  const write = useWorkspaceWrite();
  const [invalid, setInvalid] = useState(false);
  const desired = localDate(order?.desiredDueAt);
  const confirmed = localDate(order?.confirmedDueAt);
  const initialValues: Values = {
    name: order?.contact.name ?? "",
    phone: order?.contact.phone ?? "",
    email: order?.contact.email ?? "",
    desiredDueAt: desired,
    confirmedDueAt: confirmed,
    items: order?.items.map(({ productId, quantity }) => ({ productId, quantity })) ?? [
      { productId: "", quantity: 1 },
    ],
  };

  function submit(values: Values) {
    const { name, phone, email, items } = values;
    const parsed = createOrderRequestSchema.safeParse({
      contact: {
        name,
        ...(phone?.trim() && { phone }),
        ...(email?.trim() && { email: email.trim() }),
      },
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      desiredDueAt:
        (values.desiredDueAt ?? "") === desired
          ? (order?.desiredDueAt ?? null)
          : toTimestamp(values.desiredDueAt),
    });
    setInvalid(!parsed.success);
    if (!parsed.success) return;

    const { data } = parsed;
    if (!order) {
      write.submit({ kind: "create", body: data }, close);
      return;
    }
    const itemsChanged =
      data.items.length !== order.items.length ||
      data.items.some(({ productId, quantity }, index) => {
        const current = order.items[index];
        return productId !== current?.productId || quantity !== current.quantity;
      });
    const body = {
      version: order.version,
      ...(itemsChanged && { items: data.items }),
      ...(JSON.stringify(data.contact) !== JSON.stringify(order.contact) && {
        contact: data.contact,
      }),
      ...(data.desiredDueAt !== order.desiredDueAt && { desiredDueAt: data.desiredDueAt }),
      ...((values.confirmedDueAt ?? "") !== confirmed && {
        confirmedDueAt: toTimestamp(values.confirmedDueAt),
      }),
    };
    if (Object.keys(body).length === 1) {
      close();
      return;
    }
    write.submit({ kind: "update", id: order.id, body }, close);
  }

  return (
    <Form<Values>
      layout="vertical"
      initialValues={initialValues}
      disabled={write.isPending}
      onFinish={submit}
    >
      <Form.Item
        name="name"
        label={m.ops_customer()}
        rules={[{ required: true, message: m.ops_required() }]}
      >
        <Input maxLength={200} />
      </Form.Item>
      <Form.Item name="phone" label={m.ops_phone()}>
        <Input maxLength={40} />
      </Form.Item>
      <Form.Item name="email" label={m.ops_email()}>
        <Input type="email" maxLength={254} />
      </Form.Item>
      <Form.Item name="desiredDueAt" label={m.ops_desired_due()}>
        <Input type="datetime-local" />
      </Form.Item>
      {order && (
        <Form.Item name="confirmedDueAt" label={m.ops_agreed_due()}>
          <Input type="datetime-local" />
        </Form.Item>
      )}
      <p className="mt-0">{m.ops_items()}</p>
      {catalog.isError ? (
        <Alert
          type="error"
          title={m.request_failed()}
          action={<Button onClick={() => void catalog.refetch()}>{m.workspace_retry()}</Button>}
        />
      ) : (
        <LineFields products={catalog.data ?? []} />
      )}
      <div className="mt-4">
        {invalid && <Alert className="mb-3" type="error" title={m.ops_form_invalid()} />}
        <Space>
          <Button type="primary" htmlType="submit" loading={write.isPending}>
            {m.ops_save()}
          </Button>
          <Button onClick={close}>{m.ops_close()}</Button>
        </Space>
      </div>
    </Form>
  );
}
