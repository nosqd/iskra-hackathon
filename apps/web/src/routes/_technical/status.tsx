import type { HealthInstance, ServiceHealth } from "@project/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Button, Card, Select, Table, Tag, type TableColumnsType } from "antd";
import { z } from "zod";
import { healthOptions } from "../../lib/api";
import { m } from "../../paraglide/messages.js";

const searchSchema = z.object({
  service: z.string().min(1).optional().catch(undefined),
});

export const Route = createFileRoute("/_technical/status")({
  validateSearch: searchSchema,
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(healthOptions);
  },
  component: StatusPage,
});

const statusLabels = {
  available: m.status_available,
  degraded: m.status_degraded,
  unavailable: m.status_unavailable,
} satisfies Record<ServiceHealth["status"], () => string>;

const statusColors = {
  available: "success",
  degraded: "warning",
  unavailable: "error",
} satisfies Record<ServiceHealth["status"], string>;

function StatusTag({ status }: { status: ServiceHealth["status"] }) {
  return <Tag color={statusColors[status]}>{statusLabels[status]()}</Tag>;
}

function InstanceTable({ instances }: { instances: HealthInstance[] }) {
  const columns: TableColumnsType<HealthInstance> = [
    { title: m.column_node(), dataIndex: "nodeId", ellipsis: true },
    {
      title: m.column_status(),
      width: 150,
      render: (_value: unknown, row) => <StatusTag status={row.status} />,
    },
  ];

  return (
    <Table<HealthInstance>
      columns={columns}
      dataSource={instances}
      pagination={{ pageSize: 12, hideOnSinglePage: true, showSizeChanger: false }}
      rowKey="nodeId"
      size="small"
    />
  );
}

function renderInstances(row: ServiceHealth) {
  return <InstanceTable instances={row.instances} />;
}

function StatusPage() {
  const { service } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const health = useQuery(healthOptions);
  const services = health.data?.services ?? [];
  const rows = service ? services.filter(({ fullName }) => fullName === service) : services;
  const options = [
    { label: m.service_all(), value: "" },
    ...services.map(({ fullName }) => ({ label: fullName, value: fullName })),
  ];

  const columns: TableColumnsType<ServiceHealth> = [
    { title: m.column_service(), dataIndex: "fullName", ellipsis: true },
    {
      title: m.column_instances(),
      width: 140,
      render: (_value: unknown, { instances }) =>
        m.instances_available({
          available: String(instances.filter(({ status }) => status === "available").length),
          total: String(instances.length),
        }),
    },
    {
      title: m.column_status(),
      width: 170,
      render: (_value: unknown, row) => <StatusTag status={row.status} />,
    },
  ];

  return (
    <Card title={<h1 className="m-0">{m.status_title()}</h1>}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Select<string>
            aria-label={m.service_filter()}
            className="w-56"
            value={service ?? ""}
            showSearch={{ optionFilterProp: "label" }}
            onChange={(value) => void navigate({ search: { service: value || undefined } })}
            options={options}
          />
          <Button
            loading={health.isFetching}
            onClick={() => void queryClient.invalidateQueries({ queryKey: healthOptions.queryKey })}
          >
            {m.refresh()}
          </Button>
        </div>
        {health.isError && <Alert type="error" title={m.status_load_failed()} showIcon />}
        <Table<ServiceHealth>
          columns={columns}
          dataSource={rows}
          loading={health.isPending}
          locale={{
            emptyText: m.status_empty(),
            expand: m.instances_show(),
            collapse: m.instances_hide(),
          }}
          expandable={{ expandedRowRender: renderInstances }}
          pagination={{ pageSize: 20, hideOnSinglePage: true, showSizeChanger: false }}
          scroll={{ x: 470 }}
          rowKey="fullName"
        />
      </div>
    </Card>
  );
}
