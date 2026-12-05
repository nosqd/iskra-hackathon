import { employeeLoginRequestSchema, type EmployeeLoginRequest } from "@iskra/shared";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Alert, Button, Form, Input } from "antd";
import { useState } from "react";
import { z } from "zod";
import { workspacePathSchema } from "../../features/workspace/sections";
import { ApiError } from "../../lib/api";
import {
  clearSession,
  getCredentials,
  isExpired,
  isSessionRejected,
  sessionOptions,
  signIn,
} from "../../lib/session";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/workspace/login")({
  validateSearch: z.object({ next: workspacePathSchema.optional().catch(undefined) }),
  beforeLoad: ({ context: { queryClient }, location, search }) => {
    const destination = getLoginDestination(location.state, search.next);
    const credentials = getCredentials();
    if (!credentials) return { destination };
    const error = queryClient.getQueryState(sessionOptions(credentials).queryKey)?.error;
    if (isExpired(credentials) || isSessionRejected(error)) {
      clearSession(queryClient, credentials);
      return { destination };
    }
    throw redirect({ href: destination, replace: true });
  },
  head: () => ({ meta: [{ title: m.workspace_sign_in_title() }] }),
  component: LoginPage,
});

function LoginPage() {
  const [form] = Form.useForm<EmployeeLoginRequest>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const { destination } = Route.useRouteContext();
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
      await navigate({ href: destination, replace: true });
    } catch (failure) {
      setError(loginErrorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-page px-4 py-10 sm:py-16">
      <h1 className="auth-title">{m.workspace_sign_in_title()}</h1>
      <div className="auth-panel">
        <Form<EmployeeLoginRequest>
          form={form}
          layout="vertical"
          size="large"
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
        <Alert
          className="mt-5"
          type="info"
          title={m.workspace_demo_title()}
          description={m.workspace_demo_credentials()}
          showIcon
        />
      </div>
    </main>
  );
}

const loginIntentSchema = z.object({ loginReturnTo: z.string().optional() });

function getLoginDestination(state: unknown, next?: string) {
  const fallback = next ?? "/workspace";
  const path = loginIntentSchema.safeParse(state).data?.loginReturnTo;
  if (!path?.startsWith("/")) return fallback;
  const url = URL.parse(path, window.location.origin);
  if (!url || url.origin !== window.location.origin || url.pathname.startsWith("//"))
    return fallback;
  if (url.pathname.replace(/\/+$/, "") === "/workspace/login") return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

function loginErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return m.workspace_login_invalid();
    if (error.status === 422) return m.request_invalid();
    if (error.status === 429) return m.request_rate_limited();
  }
  return m.request_try_again();
}
