import {
  customerLoginResponseSchema,
  customerLoginSchema,
  customerRecoverySchema,
  customerRegisterSchema,
} from "@iskra/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Alert, Button, Card, Form, Input, Space, Typography } from "antd";
import { useState } from "react";
import { z } from "zod";
import { authOptions, startGoogle, storeReturn } from "../../features/store/account/requests";
import { accountSession, setAccountSession } from "../../features/store/account/session";
import { ApiError, request } from "../../lib/api";
import { m } from "../../paraglide/messages.js";

const actions = {
  login: { schema: customerLoginSchema, label: m.customer_sign_in },
  register: { schema: customerRegisterSchema, label: m.customer_register },
  recover: { schema: customerRecoverySchema, label: m.customer_recover },
};
type Mode = keyof typeof actions;

export const Route = createFileRoute("/_store/account/login")({
  validateSearch: z.object({
    next: z.string().max(2048).optional().catch(undefined),
    oauthError: z.boolean().optional().catch(undefined),
  }),
  beforeLoad: ({ search }) => {
    if (accountSession() && !search.oauthError)
      throw redirect({ href: storeReturn(search.next), replace: true });
  },
  component: LoginPage,
});

function LoginPage() {
  const { next, oauthError } = Route.useSearch();
  const options = useQuery(authOptions);
  const navigate = Route.useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState<string>();
  const [recovery, setRecovery] = useState<string>();
  const google = useMutation({ mutationFn: () => startGoogle(storeReturn(next), false) });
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
      await navigate({ href: storeReturn(next), replace: true });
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
      <Card title={m.customer_recovery_code()} className="store-auth-card mx-auto max-w-lg">
        <Space orientation="vertical">
          <p>{m.customer_recovery_keep()}</p>
          <Typography.Text code copyable>
            {recovery}
          </Typography.Text>
          <Button
            type="primary"
            onClick={() => void navigate({ href: storeReturn(next), replace: true })}
          >
            {m.customer_continue()}
          </Button>
        </Space>
      </Card>
    );

  return (
    <Card
      title={m.customer_account_title()}
      className="store-auth-card mx-auto max-w-lg"
      styles={{ body: { padding: 16 } }}
    >
      <Space orientation="vertical" size="middle" className="w-full">
        <fieldset
          aria-label={m.customer_account_title()}
          className="m-0 flex min-w-0 flex-wrap gap-1 border-0 p-0"
        >
          {(Object.keys(actions) as Mode[]).map((value) => (
            <Button
              key={value}
              size="small"
              color={mode === value ? "primary" : "default"}
              variant={mode === value ? "outlined" : "text"}
              aria-pressed={mode === value}
              disabled={local.isPending}
              onClick={() => {
                setMode(value);
                setError(undefined);
              }}
            >
              {value === "login" ? m.customer_login_tab() : actions[value].label()}
            </Button>
          ))}
        </fieldset>
        {oauthError && <Alert type="warning" title={m.customer_google_failed()} />}
        <Form
          key={mode}
          layout="vertical"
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
          <Button type="primary" block htmlType="submit" loading={local.isPending}>
            {actions[mode].label()}
          </Button>
        </Form>
        {options.data?.google && (
          <Button block loading={google.isPending} onClick={() => google.mutate()}>
            {m.customer_google_login()}
          </Button>
        )}
        <Link to="/">{m.back_to_catalog()}</Link>
      </Space>
    </Card>
  );
}
