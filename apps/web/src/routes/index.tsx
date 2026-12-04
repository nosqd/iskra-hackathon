import { componentSchema, type ComponentName, type Health } from "@project/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Button, Card, Select, Table, Tag, type TableColumnsType } from "antd";
import { z } from "zod";
import { healthOptions } from "../lib/api";
import { m } from "../paraglide/messages.js";

const searchSchema = z.object({
  component: componentSchema.optional().catch(undefined),
});

export const Route = createFileRoute("/")({
  validateSearch: searchSchema,
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(healthOptions);
  },
  component: HealthPage,
});

type HealthRow = Health["components"][number];

const componentLabels = {
  api: m.component_api,
  database: m.component_database,
} satisfies Record<ComponentName, () => string>;

function HealthPage() {
  const { component } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const health = useQuery(healthOptions);
  const rows = health.data?.components.filter((row) => !component || row.name === component);

  const columns: TableColumnsType<HealthRow> = [
    {
      title: m.column_service(),
      dataIndex: "name",
      render: (_value: unknown, row) => componentLabels[row.name](),
    },
    {
      title: m.column_status(),
      dataIndex: "status",
      width: 180,
      render: (_value: unknown, row) =>
        row.status === "healthy" ? (
          <Tag color="success">{m.status_healthy()}</Tag>
        ) : (
          <Tag color="error">{m.status_unavailable()}</Tag>
        ),
    },
  ];

  return (
    <Card title={<h1 className="m-0">{m.status_title()}</h1>}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Select<ComponentName | "all">
            aria-label={m.component_filter()}
            className="w-44"
            value={component ?? "all"}
            onChange={(value) =>
              void navigate({ search: { component: value === "all" ? undefined : value } })
            }
            options={[
              { value: "all", label: m.component_all() },
              { value: "api", label: m.component_api() },
              { value: "database", label: m.component_database() },
            ]}
          />
          <Button
            loading={health.isFetching}
            onClick={() => void queryClient.invalidateQueries({ queryKey: healthOptions.queryKey })}
          >
            {m.refresh()}
          </Button>
        </div>
        {health.isError && <Alert type="error" title={m.status_load_failed()} showIcon />}
        <Table<HealthRow>
          columns={columns}
          dataSource={rows ?? []}
          loading={health.isPending}
          locale={{ emptyText: m.status_empty() }}
          pagination={false}
          rowKey="name"
        />
      </div>
    </Card>
  );
}
