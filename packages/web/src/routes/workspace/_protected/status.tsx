import { createFileRoute } from "@tanstack/react-router";
import { StatusView, statusSearchSchema } from "../../../features/status/StatusView";
import { healthOptions } from "../../../lib/api";

export const Route = createFileRoute("/workspace/_protected/status")({
  validateSearch: statusSearchSchema,
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(healthOptions);
  },
  component: StatusPage,
});

function StatusPage() {
  const { service } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <StatusView
      service={service}
      onServiceChange={(value) => void navigate({ search: { service: value } })}
    />
  );
}
