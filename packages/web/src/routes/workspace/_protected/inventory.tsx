import { createFileRoute } from "@tanstack/react-router";
import { InventoryTable } from "../../../features/workspace/operations/InventoryTable";
import {
  internalCatalogOptions,
  inventoryOptions,
  ordersOptions,
} from "../../../features/workspace/queries";

export const Route = createFileRoute("/workspace/_protected/inventory")({
  loader: ({ context: { queryClient, credentials } }) => {
    void queryClient.prefetchQuery(inventoryOptions(credentials));
    void queryClient.prefetchQuery(ordersOptions(credentials));
    void queryClient.prefetchQuery(internalCatalogOptions(credentials));
  },
  component: InventoryTable,
});
