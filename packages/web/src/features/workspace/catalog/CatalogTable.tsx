import type { Product } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Popconfirm, Space, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { m } from "../../../paraglide/messages.js";
import { formatPrice } from "../../store/format";
import { useWorkspaceCredentials } from "../queries";
import { ProductForm } from "./ProductForm";
import { ProductImages } from "./ProductImages";
import { managedCatalogOptions, useCatalogWrite } from "./queries";

type Editor = { kind: "form"; product?: Product } | { kind: "images"; id: string };

export function CatalogTable() {
  const credentials = useWorkspaceCredentials();
  const catalog = useQuery(managedCatalogOptions(credentials));
  const [editor, setEditor] = useState<Editor>();
  const write = useCatalogWrite();
  const imageProduct =
    editor?.kind === "images"
      ? catalog.data?.find((product) => product.id === editor.id)
      : undefined;

  function close() {
    setEditor(undefined);
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography.Title level={2} style={{ margin: 0 }}>
          {m.workspace_catalog()}
        </Typography.Title>
        <Button type="primary" onClick={() => setEditor({ kind: "form" })}>
          {m.catalog_create_product()}
        </Button>
      </div>
      {catalog.isError && (
        <Alert
          type="error"
          title={m.catalog_load_failed()}
          action={<Button onClick={() => void catalog.refetch()}>{m.catalog_retry()}</Button>}
        />
      )}
      <Table<Product>
        size="small"
        rowKey="id"
        loading={catalog.isPending}
        dataSource={catalog.data ?? []}
        locale={{ emptyText: m.catalog_empty() }}
        scroll={{ x: "max-content" }}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        columns={[
          { title: m.catalog_sku_field(), dataIndex: "sku" },
          { title: m.catalog_name_field(), dataIndex: "name" },
          {
            title: m.catalog_type_field(),
            render: (_, product) =>
              product.type === "PRODUCT" ? m.catalog_product() : m.catalog_service(),
          },
          {
            title: m.catalog_price_field(),
            align: "right",
            render: (_, product) => formatPrice(product.priceMinor),
          },
          {
            title: m.catalog_state_field(),
            render: (_, product) => (
              <Tag color={product.active ? "green" : "default"}>
                {product.active ? m.catalog_active() : m.catalog_inactive()}
              </Tag>
            ),
          },
          {
            key: "actions",
            render: (_, product) => (
              <Space wrap>
                <Button size="small" onClick={() => setEditor({ kind: "form", product })}>
                  {m.catalog_edit_product()}
                </Button>
                <Button size="small" onClick={() => setEditor({ kind: "images", id: product.id })}>
                  {m.catalog_manage_photos({ count: product.imageIds.length })}
                </Button>
                {product.active && (
                  <Popconfirm
                    title={m.catalog_deactivate_confirm()}
                    okText={m.catalog_deactivate()}
                    cancelText={m.catalog_cancel()}
                    onConfirm={() =>
                      write.mutate({
                        kind: "deactivate",
                        id: product.id,
                        body: { revision: product.revision },
                      })
                    }
                  >
                    <Button size="small" danger disabled={write.isPending}>
                      {m.catalog_deactivate()}
                    </Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />
      {editor?.kind === "form" && (
        <ProductForm {...(editor.product ? { product: editor.product } : {})} close={close} />
      )}
      {imageProduct && <ProductImages key={imageProduct.id} product={imageProduct} close={close} />}
    </section>
  );
}
