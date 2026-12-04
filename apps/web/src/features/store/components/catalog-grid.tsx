import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Empty, Spin } from "antd";
import { m } from "../../../paraglide/messages.js";
import { catalogOptions } from "../queries/catalog";
import { ProductCard } from "./product-card";

export function CatalogGrid() {
  const catalog = useQuery(catalogOptions);

  if (catalog.isPending) {
    return (
      <div className="flex min-h-48 items-center justify-center">
        <Spin description={m.catalog_loading()} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {catalog.isError && (
        <Alert
          showIcon
          type="error"
          title={m.catalog_load_failed()}
          action={
            <Button
              size="medium"
              loading={catalog.isFetching}
              onClick={() => void catalog.refetch()}
            >
              {m.catalog_retry()}
            </Button>
          }
        />
      )}
      {catalog.data?.length ? (
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.data.map((product) => (
            <li key={product.id} className="min-w-0">
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      ) : (
        catalog.isSuccess && (
          <Empty
            className="py-12"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={m.catalog_empty()}
          />
        )
      )}
    </div>
  );
}
