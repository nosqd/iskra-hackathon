import { productInputSchema, type Product, type ProductInput } from "@iskra/shared";
import { Alert, Form, Input, InputNumber, Modal, Select } from "antd";
import { useState } from "react";
import { ApiError } from "../../../lib/api";
import { m } from "../../../paraglide/messages.js";
import { useCatalogWrite } from "./queries";

type Fields = Omit<ProductInput, "priceMinor"> & { price: string };

export function ProductForm({ product, close }: { product?: Product; close: () => void }) {
  const [form] = Form.useForm<Fields>();
  const [invalid, setInvalid] = useState(false);
  const write = useCatalogWrite();
  const initialValues = product
    ? { ...product, price: (product.priceMinor / 100).toFixed(2) }
    : { description: "", type: "PRODUCT" };
  const required = [{ required: true, message: m.catalog_field_required() }];

  async function submit({ price, ...fields }: Fields) {
    const amount = /^(\d+)(?:\.(\d{1,2}))?$/.exec(price);
    const parsedPriceMinor = amount
      ? Number(amount[1]) * 100 + Number((amount[2] ?? "").padEnd(2, "0"))
      : NaN;
    const parsed = productInputSchema.safeParse({ ...fields, priceMinor: parsedPriceMinor });
    setInvalid(!parsed.success);
    if (!parsed.success) return;

    try {
      if (product) {
        const { sku, name, description, priceMinor } = parsed.data;
        await write.mutateAsync({
          kind: "update",
          id: product.id,
          body: { sku, name, description, priceMinor, revision: product.revision },
        });
      } else {
        await write.mutateAsync({ kind: "create", body: parsed.data });
      }
      close();
    } catch {
      return;
    }
  }

  return (
    <Modal
      open
      width={560}
      title={product ? m.catalog_edit_product() : m.catalog_create_product()}
      okButtonProps={{ size: "middle" }}
      okText={m.catalog_save()}
      cancelText={m.catalog_cancel()}
      confirmLoading={write.isPending}
      closable={!write.isPending}
      keyboard={!write.isPending}
      cancelButtonProps={{ disabled: write.isPending, size: "middle" }}
      mask={{ closable: false }}
      onCancel={close}
      onOk={() => form.submit()}
    >
      <Form
        form={form}
        layout="vertical"
        size="middle"
        initialValues={initialValues}
        onFinish={(fields) => void submit(fields)}
      >
        {write.error instanceof ApiError && write.error.code === "PRODUCT_CHANGED" && (
          <Alert type="warning" title={m.catalog_conflict()} className="mb-4" />
        )}
        {invalid && <Alert type="error" title={m.catalog_invalid_fields()} className="mb-4" />}
        <Form.Item name="name" label={m.catalog_name_field()} rules={required}>
          <Input maxLength={200} />
        </Form.Item>
        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
          <Form.Item name="sku" label={m.catalog_sku_field()} rules={required}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="type" label={m.catalog_type_field()} rules={required}>
            <Select
              disabled={Boolean(product)}
              options={[
                { value: "PRODUCT", label: m.catalog_product() },
                { value: "SERVICE", label: m.catalog_service() },
              ]}
            />
          </Form.Item>
        </div>
        <Form.Item name="description" label={m.catalog_description_field()}>
          <Input.TextArea maxLength={4000} rows={4} showCount />
        </Form.Item>
        <Form.Item name="price" label={m.catalog_price_field()} rules={required}>
          <InputNumber stringMode min="0" precision={2} style={{ width: "100%" }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
