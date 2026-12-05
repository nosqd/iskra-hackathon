import {
  createEmployeeSchema,
  employeeAuditsSchema,
  employeeChangesSchema,
  employeeRoleSchema,
  employeesSchema,
  managedEmployeeSchema,
  type CreateEmployee,
  type EmployeeChanges,
  type ManagedEmployee,
} from "@iskra/shared";
import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Button, Form, Input, Modal, Select, Space, Table, Tag } from "antd";
import { useState } from "react";
import { apiMutationOptions, request } from "../../../lib/api";
import { m } from "../../../paraglide/messages.js";
import { formatDate } from "../labels";
import { useWorkspaceCredentials } from "../queries";

type Credentials = ReturnType<typeof useWorkspaceCredentials>;
const roles = {
  viewer: m.workspace_role_viewer,
  admin: m.workspace_role_admin,
  manager: m.workspace_role_manager,
  operations: m.workspace_role_operations,
  leader: m.workspace_role_leader,
};

export const employeesOptions = ({ id, accessToken }: Credentials) =>
  queryOptions({
    queryKey: ["workspace", id, "employees"],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: "/api/workspace/employees",
        schema: employeesSchema,
        auth: accessToken,
        signal,
      }),
    meta: { inlineError: true },
  });

type Save = { create: CreateEmployee } | { id: string; changes: EmployeeChanges };

export function Employees() {
  const credentials = useWorkspaceCredentials();
  const options = employeesOptions(credentials);
  const employees = useQuery(options);
  const history = useQuery(
    queryOptions({
      queryKey: [...options.queryKey, "audit"],
      queryFn: ({ signal }) =>
        request({
          method: "GET",
          path: "/api/workspace/employees/audit",
          schema: employeeAuditsSchema,
          auth: credentials.accessToken,
          signal,
        }),
    }),
  );
  const [editing, setEditing] = useState<ManagedEmployee | "new">();
  const mutation = useMutation(
    apiMutationOptions(
      (operation: Save) => {
        const common = { schema: managedEmployeeSchema, auth: credentials.accessToken };
        if ("create" in operation)
          return request({
            ...common,
            method: "POST",
            path: "/api/workspace/employees",
            body: operation.create,
          });
        return request({
          ...common,
          method: "PATCH",
          path: `/api/workspace/employees/${operation.id}`,
          body: { changes: operation.changes },
        });
      },
      () => [options.queryKey, ["employee-session"]],
    ),
  );
  const subjects = new Map(employees.data?.map(({ id, subject }) => [id, subject]));
  const changeLabels = {
    role: m.workspace_role,
    disabled: m.employee_status,
    password: m.workspace_password,
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0">{m.employees_title()}</h1>
        <Button type="primary" onClick={() => setEditing("new")}>
          {m.employee_create()}
        </Button>
      </div>
      {employees.isError && (
        <Alert
          type="error"
          title={m.request_failed()}
          action={<Button onClick={() => void employees.refetch()}>{m.workspace_retry()}</Button>}
        />
      )}
      <Table<ManagedEmployee>
        rowKey="id"
        dataSource={employees.data ?? []}
        loading={employees.isPending}
        columns={[
          { title: m.workspace_subject(), dataIndex: "subject" },
          { title: m.workspace_role(), render: (_, row) => roles[row.role]() },
          {
            title: m.employee_status(),
            render: (_, row) => (
              <Tag color={row.disabled ? "default" : "green"}>
                {row.disabled ? m.employee_blocked() : m.employee_active()}
              </Tag>
            ),
          },
          {
            title: m.ops_action(),
            render: (_, row) => <Button onClick={() => setEditing(row)}>{m.ops_edit()}</Button>,
          },
        ]}
        className="workspace-data-table"
        scroll={{ x: 440 }}
        tableLayout="fixed"
      />
      <h2 className="m-0">{m.ops_history()}</h2>
      <Table
        rowKey="id"
        dataSource={history.data ?? []}
        loading={history.isPending}
        className="workspace-data-table"
        scroll={{ x: 440 }}
        tableLayout="fixed"
        columns={[
          { title: m.ops_date(), render: (_, row) => formatDate(row.occurredAt) },
          { title: m.ops_actor(), render: (_, row) => subjects.get(row.actorId) ?? row.actorId },
          {
            title: m.workspace_subject(),
            render: (_, row) => subjects.get(row.accountId) ?? row.accountId,
          },
          {
            title: m.ops_action(),
            render: (_, row) =>
              row.action === "CREATED"
                ? m.employee_created()
                : row.changes.map((key) => changeLabels[key]()).join(" · "),
          },
        ]}
      />
      {editing && (
        <EmployeeForm
          employee={editing === "new" ? undefined : editing}
          pending={mutation.isPending}
          close={() => setEditing(undefined)}
          save={async (operation) => {
            await mutation.mutateAsync(operation);
            setEditing(undefined);
          }}
        />
      )}
    </section>
  );
}

function EmployeeForm({
  employee,
  pending,
  close,
  save,
}: {
  employee: ManagedEmployee | undefined;
  pending: boolean;
  close: () => void;
  save: (operation: Save) => Promise<void>;
}) {
  const [invalid, setInvalid] = useState(false);
  async function submit(values: {
    subject?: string;
    role: CreateEmployee["role"];
    password?: string;
    disabled?: boolean;
  }) {
    const { subject, role, password, disabled } = values;
    const changes = {
      ...(role !== employee?.role && { role }),
      ...(disabled !== employee?.disabled && { disabled }),
      ...(password && { password }),
    };
    const creating = createEmployeeSchema.safeParse({ subject, role, password });
    const updating = employeeChangesSchema.safeParse(changes);
    const operation = employee
      ? updating.success && { id: employee.id, changes: updating.data }
      : creating.success && { create: creating.data };
    setInvalid(!operation);
    if (operation) await save(operation).catch(() => undefined);
  }

  return (
    <Modal
      open
      onCancel={close}
      footer={null}
      title={<span className="wrap-anywhere">{employee?.subject ?? m.employee_create()}</span>}
      closable={!pending}
    >
      <Form
        layout="vertical"
        size="middle"
        disabled={pending}
        onFinish={(values) => void submit(values)}
        initialValues={{ role: employee?.role ?? "viewer", disabled: employee?.disabled ?? false }}
      >
        {!employee && (
          <Form.Item name="subject" label={m.workspace_subject()}>
            <Input maxLength={200} />
          </Form.Item>
        )}
        <Form.Item name="role" label={m.workspace_role()}>
          <Select
            options={employeeRoleSchema.options.map((value) => ({ value, label: roles[value]() }))}
          />
        </Form.Item>
        {employee && (
          <Form.Item name="disabled" label={m.employee_status()}>
            <Select
              options={[
                { value: false, label: m.employee_active() },
                { value: true, label: m.employee_blocked() },
              ]}
            />
          </Form.Item>
        )}
        <Form.Item
          name="password"
          label={employee ? m.employee_reset_password() : m.workspace_password()}
          extra={m.employee_password_rules()}
        >
          <Input.Password autoComplete="new-password" maxLength={256} />
        </Form.Item>
        <Space orientation="vertical">
          {invalid && <Alert type="error" title={m.request_invalid()} />}
          <Button type="primary" htmlType="submit" loading={pending}>
            {m.employee_save()}
          </Button>
        </Space>
      </Form>
    </Modal>
  );
}
