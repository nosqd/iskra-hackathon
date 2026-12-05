import { formatOrderDue, OrderDueField, parseOrderDue } from "../../orders/OrderDueField";
import {
  describeOrderIssue,
  orderErrorIssues,
  orderFailure,
  orderField,
} from "../../orders/validation";
import {
  createOrderRequestSchema,
  orderIssues,
  orderPhoneSchema,
  type Order,
  type OrderIssue,
  type CatalogListResponse,
} from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Form, Input, InputNumber, Select, Space } from "antd";
import { useRef, useState } from "react";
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

function LineFields({ products }: { products: CatalogListResponse }) {
  return (
    <Form.List name="items">
      {(fields, { add, remove }) => (
        <div className="flex flex-col gap-2">
          {fields.map(({ key, name }) => (
            <div
              key={key}
              className="mb-1 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 sm:grid-cols-[minmax(0,1fr)_7rem_auto]"
            >
              <Form.Item
                name={[name, "productId"]}
                className="col-span-2 mb-2 sm:col-span-1"
                label={m.ops_product()}
                rules={[
                  {
                    required: true,
                    message: m.order_row_error({
                      row: name + 1,
                      message: m.order_product_invalid(),
                    }),
                  },
                ]}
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
                className="mb-2"
                label={m.ops_quantity()}
                rules={[
                  {
                    required: true,
                    type: "integer",
                    min: 1,
                    message: m.order_row_error({
                      row: name + 1,
                      message: m.order_quantity_invalid(),
                    }),
                  },
                ]}
              >
                <InputNumber
                  aria-label={m.ops_quantity()}
                  min={1}
                  max={Number.MAX_SAFE_INTEGER}
                  precision={0}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Button
                className="mb-2"
                danger
                disabled={fields.length <= 1}
                onClick={() => remove(name)}
              >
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
  const write = useWorkspaceWrite(true);
  const [form] = Form.useForm<Values>();
  const [errors, setErrors] = useState<string[]>([]);
  const fields = useRef<NonNullable<ReturnType<typeof orderField>>[]>([]).current;
  const desired = formatOrderDue(order?.desiredDueAt);
  const confirmed = formatOrderDue(order?.confirmedDueAt);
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

  function showIssues(issues: OrderIssue[]) {
    setErrors(issues.filter((issue) => !orderField(issue)).map(describeOrderIssue));
    const inputErrors = issues.flatMap((issue) => {
      const field = orderField(issue);
      if (!field) return [];
      fields.push(field);
      return [
        {
          name: field,
          errors: [describeOrderIssue(issue)],
        },
      ];
    });
    form.setFields(inputErrors);
    const first = inputErrors[0];
    if (first) form.scrollToField(first.name, { focus: true, block: "nearest" });
  }

  function failed(error: unknown) {
    const issues = orderErrorIssues(error);
    if (issues) showIssues(issues);
    else setErrors([orderFailure(error)]);
  }

  function submit(values: Values) {
    form.setFields(fields.splice(0).map((field) => ({ name: field, errors: [] })));
    setErrors([]);
    const { name, phone, email, items } = values;
    const desiredDate = parseOrderDue(values.desiredDueAt);
    const confirmedDate = parseOrderDue(values.confirmedDueAt);
    const input = {
      contact: {
        name,
        ...(phone?.trim() && { phone: phone.trim() }),
        ...(email?.trim() && { email: email.trim() }),
      },
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      desiredDueAt:
        (values.desiredDueAt ?? "") === desired
          ? (order?.desiredDueAt ?? null)
          : (desiredDate?.toJSON() ?? null),
    };
    const parsed = createOrderRequestSchema.safeParse(input);
    const issues = parsed.success ? [] : orderIssues(parsed.error.issues);
    if (
      input.contact.phone &&
      input.contact.phone !== order?.contact.phone &&
      !orderPhoneSchema.safeParse(input.contact.phone).success
    )
      issues.push({ reason: "phone" });
    if (desiredDate?.isValid() === false) issues.push({ reason: "desiredDueAt" });
    if (confirmedDate?.isValid() === false) issues.push({ reason: "confirmedDueAt" });
    if (issues.length) showIssues(issues);
    if (!parsed.success || issues.length) return;

    const { data } = parsed;
    if (!order) {
      void write.submit({ kind: "create", body: data }, close, failed);
      return;
    }
    const itemsChanged =
      data.items.length !== order.items.length ||
      data.items.some(({ productId, quantity }, index) => {
        const current = order.items[index];
        return productId !== current?.productId || quantity !== current.quantity;
      });
    const newConfirmed =
      (values.confirmedDueAt ?? "") === confirmed
        ? order.confirmedDueAt
        : (confirmedDate?.toISOString() ?? null);
    const body = {
      version: order.version,
      ...(itemsChanged && { items: data.items }),
      ...(data.contact.name !== order.contact.name ||
      data.contact.phone !== order.contact.phone ||
      data.contact.email !== order.contact.email
        ? { contact: data.contact }
        : {}),
      ...(data.desiredDueAt !== order.desiredDueAt && { desiredDueAt: data.desiredDueAt }),
      ...(newConfirmed !== order.confirmedDueAt && { confirmedDueAt: newConfirmed }),
    };
    if (Object.keys(body).length === 1) {
      close();
      return;
    }
    void write.submit({ kind: "update", id: order.id, body }, close, failed);
  }

  return (
    <Form<Values>
      form={form}
      scrollToFirstError={{ focus: true }}
      layout="vertical"
      size="middle"
      noValidate
      initialValues={initialValues}
      disabled={write.isPending}
      onFinish={submit}
    >
      <section className="form-section">
        <h3 className="form-section-title">{m.form_contact()}</h3>
        <Form.Item
          name="name"
          label={m.ops_customer()}
          rules={[{ required: true, message: m.order_name_invalid() }]}
        >
          <Input maxLength={200} />
        </Form.Item>
        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
          <Form.Item name="phone" label={m.ops_phone()} extra={m.order_contact_hint()}>
            <Input type="tel" maxLength={40} />
          </Form.Item>
          <Form.Item name="email" label={m.ops_email()}>
            <Input type="email" maxLength={254} />
          </Form.Item>
        </div>
      </section>
      <section className="form-section">
        <h3 className="form-section-title">{m.form_schedule()}</h3>
        <OrderDueField name="desiredDueAt" label={m.ops_desired_due()} />
        {order && <OrderDueField name="confirmedDueAt" label={m.ops_agreed_due()} />}
      </section>
      <section className="form-section">
        <h3 className="form-section-title">{m.form_order_items()}</h3>
        {catalog.isError ? (
          <Alert
            type="error"
            title={m.request_failed()}
            action={<Button onClick={() => void catalog.refetch()}>{m.workspace_retry()}</Button>}
          />
        ) : (
          <LineFields products={catalog.data ?? []} />
        )}
      </section>
      <div className="mt-5">
        {errors.map((error) => (
          <Alert key={error} className="mb-3" showIcon type="error" title={error} />
        ))}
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
