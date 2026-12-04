import { employeeLoginRequestSchema, type EmployeeLoginRequest } from "@iskra/shared";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Alert, Button, Card, Form, Input } from "antd";
import { useState } from "react";
import { z } from "zod";
import { workspacePathSchema } from "../../features/workspace/sections";
import { ApiError } from "../../lib/api";
import { getCredentials, signIn } from "../../lib/session";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/workspace/login")({
  validateSearch: z.object({ next: workspacePathSchema.optional().catch(undefined) }),
  beforeLoad: ({ search }) => {
    if (getCredentials()) throw redirect({ to: search.next ?? "/workspace", replace: true });
  },
  head: () => ({ meta: [{ title: m.workspace_sign_in_title() }] }),
  component: LoginPage,
});

function LoginPage() {
  const [form] = Form.useForm<EmployeeLoginRequest>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const { next } = Route.useSearch();
  const navigate = Route.useNavigate();

  async function submit(values: EmployeeLoginRequest) {
    const parsed = employeeLoginRequestSchema.safeParse(values);
    if (!parsed.success) {
      setError(m.request_invalid());
      return;
    }

    setPending(true);
    setError(undefined);
    try {
      await signIn(parsed.data);
      form.resetFields();
      await navigate({ to: next ?? "/workspace", replace: true });
    } catch (failure) {
      setError(loginErrorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-16">
      <Card title={<h1 className="m-0">{m.workspace_sign_in_title()}</h1>}>
        <Form<EmployeeLoginRequest>
          form={form}
          layout="vertical"
          size="middle"
          disabled={pending}
          onFinish={(values) => void submit(values)}
        >
          <Form.Item
            name="subject"
            label={m.workspace_subject()}
            rules={[{ required: true, whitespace: true, message: m.workspace_subject_required() }]}
          >
            <Input autoComplete="username" maxLength={200} />
          </Form.Item>
          <Form.Item
            name="password"
            label={m.workspace_password()}
            rules={[{ required: true, message: m.workspace_password_required() }]}
          >
            <Input.Password autoComplete="current-password" maxLength={256} />
          </Form.Item>
          <div className="flex flex-col gap-3">
            {error && <Alert type="error" title={error} showIcon />}
            <Button type="primary" htmlType="submit" loading={pending} block>
              {m.workspace_sign_in()}
            </Button>
          </div>
        </Form>
      </Card>
    </main>
  );
}

function loginErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return m.workspace_login_invalid();
    if (error.status === 422) return m.request_invalid();
    if (error.status === 429) return m.request_rate_limited();
  }
  return m.request_try_again();
}
