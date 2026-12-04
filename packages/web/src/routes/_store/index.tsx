import { productTypeSchema, type ProductType } from "@iskra/shared";
import { createFileRoute } from "@tanstack/react-router";
import { Button, Input, Select, Typography } from "antd";
import { z } from "zod";
import { CatalogGrid } from "../../features/store/components/catalog-grid";
import { catalogOptions } from "../../features/store/queries/catalog";
import { m } from "../../paraglide/messages.js";

const searchSchema = z.object({
  q: z.string().min(1).optional().catch(undefined),
  type: productTypeSchema.optional().catch(undefined),
});

export const Route = createFileRoute("/_store/")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: m.catalog_page_title() }] }),
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(catalogOptions);
  },
  component: CatalogPage,
});

function CatalogPage() {
  const { q, type } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <section aria-labelledby="catalog-title" className="flex flex-col gap-5">
      <Typography.Title id="catalog-title" style={{ margin: 0 }}>
        {m.catalog_title()}
      </Typography.Title>
      <div className="flex flex-wrap gap-3">
        <Input
          aria-label={m.catalog_search()}
          placeholder={m.catalog_search()}
          className="w-full sm:w-64"
          size="medium"
          value={q ?? ""}
          onChange={({ target: { value } }) =>
            void navigate({
              search: (previous) => ({ ...previous, q: value || undefined }),
              replace: true,
              resetScroll: false,
            })
          }
        />
        <Select<ProductType | "">
          aria-label={m.catalog_type_filter()}
          className="w-40"
          size="medium"
          value={type ?? ""}
          onChange={(value) =>
            void navigate({
              search: (previous) => ({ ...previous, type: value || undefined }),
              resetScroll: false,
            })
          }
          options={[
            { label: m.catalog_all_types(), value: "" },
            { label: m.catalog_product(), value: "PRODUCT" },
            { label: m.catalog_service(), value: "SERVICE" },
          ]}
        />
        <Button
          disabled={!q && !type}
          size="medium"
          onClick={() => void navigate({ search: {}, resetScroll: false })}
        >
          {m.catalog_reset_filters()}
        </Button>
      </div>
      <CatalogGrid searchTerm={q} productType={type} />
    </section>
  );
}
