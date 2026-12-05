import {
  customerLoginResponseSchema,
  customerLoginSchema,
  customerRecoverySchema,
  customerRegisterSchema,
} from "@iskra/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Alert, Button, Form, Input, Space, Typography } from "antd";
import { useState } from "react";
import { z } from "zod";
import { authOptions, startGoogle, storeReturn } from "../../features/store/account/requests";
import { accountSession, setAccountSession } from "../../features/store/account/session";
import { ApiError, request } from "../../lib/api";
import { m } from "../../paraglide/messages.js";

const actions = {
  login: { schema: customerLoginSchema, label: m.account_sign_in },
  register: { schema: customerRegisterSchema, label: m.customer_register },
  recover: { schema: customerRecoverySchema, label: m.customer_recover },
};
type Mode = keyof typeof actions;
const returnState = z.object({ loginReturnTo: z.string().max(2048).optional() });

export const Route = createFileRoute("/_store/account/login")({
  validateSearch: z.object({
    next: z.string().max(2048).optional().catch(undefined),
    oauthError: z.boolean().optional().catch(undefined),
  }),
  beforeLoad: ({ search, location }) => {
    const next = storeReturn(
      search.next ?? returnState.safeParse(location.state).data?.loginReturnTo,
    );
    if (accountSession() && !search.oauthError) throw redirect({ href: next, replace: true });
    return { next };
  },
  component: LoginPage,
});

function LoginPage() {
  const { oauthError } = Route.useSearch();
  const { next } = Route.useRouteContext();
  const options = useQuery(authOptions);
  const navigate = Route.useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState<string>();
  const [recovery, setRecovery] = useState<string>();
  const google = useMutation({ mutationFn: () => startGoogle(next, false) });
  const local = useMutation({
    meta: { inlineError: true },
    mutationFn: (body: unknown) =>
      request({
        method: "POST",
        path: `/api/customer/auth/${mode}`,
        body,
        schema: customerLoginResponseSchema,
      }),
  });
  async function submit(values: unknown) {
    const parsed = actions[mode].schema.safeParse(values);
    if (!parsed.success) {
      setError(m.request_invalid());
      return;
    }
    setError(undefined);
    try {
      const result = await local.mutateAsync(parsed.data);
      setAccountSession(result);
      if (result.recoveryCode) {
        setRecovery(result.recoveryCode);
        return;
      }
      await navigate({ href: next, replace: true });
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "CUSTOMER_USERNAME_EXISTS")
        setError(m.customer_username_exists());
      else if (failure instanceof ApiError && failure.status === 401)
        setError(m.customer_login_invalid());
      else if (failure instanceof ApiError && failure.status === 429)
        setError(m.request_rate_limited());
      else setError(m.request_failed());
    }
  }

  if (recovery)
    return (
      <section className="auth-page">
        <h1 className="auth-title">{m.customer_recovery_code()}</h1>
        <div className="auth-panel">
          <Space orientation="vertical" size="middle" className="w-full">
            <p>{m.customer_recovery_keep()}</p>
            <Typography.Text className="wrap-anywhere" code copyable>
              {recovery}
            </Typography.Text>
            <Button
              type="primary"
              size="large"
              block
              onClick={() => void navigate({ href: next, replace: true })}
            >
              {m.customer_continue()}
            </Button>
          </Space>
        </div>
      </section>
    );

  return (
    <section className="auth-page">
      <h1 className="auth-title">{m.customer_account_title()}</h1>
      <div className="auth-panel">
        <fieldset className="auth-modes" aria-label={m.customer_account_title()}>
          {(Object.keys(actions) as Mode[]).map((value) => (
            <Button
              key={value}
              color={value === mode ? "primary" : "default"}
              variant={value === mode ? "outlined" : "text"}
              aria-pressed={value === mode}
              disabled={local.isPending}
              onClick={() => {
                setMode(value);
                setError(undefined);
              }}
            >
              {value === "login" ? m.auth_login_tab() : actions[value].label()}
            </Button>
          ))}
        </fieldset>
        <div className="flex flex-col gap-4">
          {oauthError && <Alert type="warning" title={m.customer_google_failed()} />}
          <Form
            key={mode}
            layout="vertical"
            size="large"
            disabled={local.isPending}
            onFinish={(value) => void submit(value)}
          >
            {mode === "register" && (
              <Form.Item name="name" label={m.customer_name()}>
                <Input autoComplete="name" maxLength={200} />
              </Form.Item>
            )}
            <Form.Item
              name="username"
              label={m.workspace_subject()}
              extra={mode === "register" ? m.customer_username_help() : undefined}
            >
              <Input autoComplete="username" maxLength={64} />
            </Form.Item>
            {mode === "recover" && (
              <Form.Item name="recoveryCode" label={m.customer_recovery_code()}>
                <Input.Password autoComplete="off" />
              </Form.Item>
            )}
            <Form.Item
              name="password"
              label={m.workspace_password()}
              extra={mode === "login" ? undefined : m.employee_password_rules()}
            >
              <Input.Password
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                maxLength={256}
              />
            </Form.Item>
            {error && <Alert className="mb-3" type="error" title={error} />}
            <Button type="primary" htmlType="submit" block loading={local.isPending}>
              {actions[mode].label()}
            </Button>
          </Form>
          {options.data?.google && (
            <Button block size="large" loading={google.isPending} onClick={() => google.mutate()}>
              {m.customer_google_login()}
            </Button>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <Link to="/">{m.back_to_catalog()}</Link>
            <Link
              to="/workspace/login"
              preload={false}
              state={(previous) => ({ ...previous, loginReturnTo: next })}
            >
              {m.employee_sign_in_link()}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
