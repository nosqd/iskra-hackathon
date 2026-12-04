import { createFileRoute } from "@tanstack/react-router";
import { Typography } from "antd";
import { CatalogGrid } from "../../features/store/components/catalog-grid";
import { catalogOptions } from "../../features/store/queries/catalog";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/_store/")({
  head: () => ({ meta: [{ title: m.catalog_page_title() }] }),
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(catalogOptions);
  },
  component: CatalogPage,
});

function CatalogPage() {
  return (
    <section aria-labelledby="catalog-title" className="flex flex-col gap-5">
      <Typography.Title id="catalog-title" style={{ margin: 0 }}>
        {m.catalog_title()}
      </Typography.Title>
      <CatalogGrid />
    </section>
  );
}
