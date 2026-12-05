import { productTypeSchema } from "@iskra/shared";
import { createFileRoute } from "@tanstack/react-router";
import { SearchOutlined } from "@ant-design/icons";
import { Button, Input, Radio, Typography } from "antd";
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
  head: () => ({ meta: [{ title: m.app_title() }] }),
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(catalogOptions);
  },
  component: CatalogPage,
});

function CatalogPage() {
  const { q, type } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <section aria-labelledby="catalog-title" className="flex flex-col gap-6">
      <Typography.Title id="catalog-title" className="app-page-title" style={{ margin: 0 }}>
        {m.catalog_title()}
      </Typography.Title>
      <div className="catalog-toolbar">
        <Input
          aria-label={m.catalog_search()}
          placeholder={m.catalog_search()}
          prefix={<SearchOutlined />}
          allowClear
          className="min-w-0 sm:max-w-sm"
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
        <Radio.Group
          aria-label={m.catalog_type_filter()}
          className="catalog-type-filter"
          optionType="button"
          value={type ?? ""}
          onChange={({ target: { value } }) =>
            void navigate({
              search: (previous) => ({
                ...previous,
                type: productTypeSchema.safeParse(value).data,
              }),
              resetScroll: false,
            })
          }
          options={[
            { label: m.catalog_all_types(), value: "" },
            { label: m.catalog_product(), value: "PRODUCT" },
            { label: m.catalog_service(), value: "SERVICE" },
          ]}
        />
        {(q || type) && (
          <Button
            type="link"
            size="medium"
            onClick={() => void navigate({ search: {}, resetScroll: false })}
          >
            {m.catalog_reset_filters()}
          </Button>
        )}
      </div>
      <CatalogGrid
        searchTerm={q}
        productType={type}
        onReset={() => void navigate({ search: {}, resetScroll: false })}
      />
    </section>
  );
}
