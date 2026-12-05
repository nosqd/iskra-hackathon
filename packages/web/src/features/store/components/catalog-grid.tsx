import type { ProductType } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Empty, Skeleton, Typography } from "antd";
import { m } from "../../../paraglide/messages.js";
import { catalogOptions } from "../queries/catalog";
import { ProductCard } from "./product-card";

type CatalogGridProps = {
  searchTerm: string | undefined;
  productType: ProductType | undefined;
  onReset: () => void;
};

export function CatalogGrid({ searchTerm, productType, onReset }: CatalogGridProps) {
  const catalog = useQuery(catalogOptions);

  if (catalog.isPending) {
    return (
      <div className="store-grid" aria-label={m.catalog_loading()}>
        {Array.from({ length: 3 }, (_, index) => (
          <div className="flex min-w-0 flex-col gap-3" key={index}>
            <Skeleton.Image active className="aspect-[4/3] w-full!" />
            <Skeleton active paragraph={{ rows: 3 }} />
          </div>
        ))}
      </div>
    );
  }

  const normalizedSearch = searchTerm?.trim().normalize().toLowerCase() ?? "";
  const products = catalog.data?.filter(
    (product) =>
      (!productType || productType === product.type) &&
      product.name.normalize().toLowerCase().includes(normalizedSearch),
  );

  return (
    <div className="flex flex-col gap-4">
      {catalog.isError && (
        <Alert
          showIcon
          type="error"
          title={m.catalog_load_failed()}
          action={
            <Button loading={catalog.isFetching} onClick={() => void catalog.refetch()}>
              {m.catalog_retry()}
            </Button>
          }
        />
      )}
      {catalog.isSuccess && (
        <Typography.Text type="secondary" aria-live="polite">
          {m.store_result_count({ count: String(products?.length ?? 0) })}
        </Typography.Text>
      )}
      {products?.length ? (
        <ul className="store-grid m-0 list-none p-0">
          {products.map((product) => (
            <li key={product.id} className="min-w-0">
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      ) : (
        catalog.isSuccess && (
          <Empty
            className="py-8"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={catalog.data.length ? m.catalog_no_matches() : m.catalog_empty()}
          >
            {catalog.data.length > 0 && (
              <Button onClick={onReset}>{m.catalog_reset_filters()}</Button>
            )}
          </Empty>
        )
      )}
    </div>
  );
}
