import { createFileRoute } from "@tanstack/react-router";
import { CatalogTable } from "../../../features/workspace/catalog/CatalogTable";
import { managedCatalogOptions } from "../../../features/workspace/catalog/queries";

export const Route = createFileRoute("/workspace/_protected/catalog")({
  loader: ({ context: { queryClient, credentials } }) => {
    void queryClient.prefetchQuery(managedCatalogOptions(credentials));
  },
  component: CatalogTable,
});
