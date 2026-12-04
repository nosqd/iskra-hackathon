import { createFileRoute } from "@tanstack/react-router";
import { catalogOptions } from "../../../features/store/queries/catalog";
import { InventoryTable } from "../../../features/workspace/operations/InventoryTable";
import { inventoryOptions, ordersOptions } from "../../../features/workspace/queries";

export const Route = createFileRoute("/workspace/_protected/inventory")({
  loader: ({ context: { queryClient, credentials } }) => {
    void queryClient.prefetchQuery(inventoryOptions(credentials));
    void queryClient.prefetchQuery(ordersOptions(credentials));
    void queryClient.prefetchQuery(catalogOptions);
  },
  component: InventoryTable,
});
