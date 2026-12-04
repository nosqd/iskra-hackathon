import { productionStatusSchema } from "@iskra/shared";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ProductionTable } from "../../../features/workspace/operations/ProductionTable";
import {
  internalCatalogOptions,
  ordersOptions,
  productionOptions,
} from "../../../features/workspace/queries";

export const Route = createFileRoute("/workspace/_protected/production")({
  validateSearch: z.object({ status: productionStatusSchema.optional().catch(undefined) }),
  loader: ({ context: { queryClient, credentials } }) => {
    void queryClient.prefetchQuery(productionOptions(credentials));
    void queryClient.prefetchQuery(ordersOptions(credentials));
    void queryClient.prefetchQuery(internalCatalogOptions(credentials));
  },
  component: ProductionPage,
});

function ProductionPage() {
  const { status } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ProductionTable
      status={status}
      changeStatus={(next) => void navigate({ search: { status: next } })}
    />
  );
}
