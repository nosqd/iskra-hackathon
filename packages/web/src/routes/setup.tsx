import {
  moduleDependencies,
  optionalModules,
  requiredModules,
  setupRequestSchema,
  type InstallationModule,
  type SetupRequest,
} from "@iskra/shared";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Alert, Button, Checkbox, Form, Input } from "antd";
import { useState } from "react";
import { ApiError } from "../lib/api";
import { finishSetup, installationOptions, setupOptions } from "../lib/installation";
import { m } from "../paraglide/messages.js";

const moduleNames = {
  workspace: m.section_workspace,
  accounts: m.setup_accounts,
  orders: m.setup_orders,
  audit: m.setup_audit,
  catalog: m.setup_catalog,
  sales: m.setup_sales,
  storefront: m.section_store,
  inventory: m.setup_inventory,
  production: m.setup_production,
  control: m.setup_control,
  telegramMiniApp: m.setup_telegram,
  telegramNotifications: m.setup_telegram_notifications,
} satisfies Record<InstallationModule, () => string>;

export const Route = createFileRoute("/setup")({
  loader: ({ context: { queryClient } }) =>
    queryClient.fetchQuery(setupOptions).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) throw notFound();
      throw error;
    }),
  head: () => ({ meta: [{ title: m.setup_title() }] }),
  component: SetupPage,
});

function SetupPage() {
  const { modules, available, modulesLocked } = Route.useLoaderData();
  const client = useQueryClient();
  const navigate = Route.useNavigate();
  const [form] = Form.useForm<SetupRequest>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(values: SetupRequest) {
    const parsed = setupRequestSchema.safeParse({
      ...values,
      modules: [...requiredModules, ...values.modules],
    });
    if (!parsed.success) {
      setError(m.setup_invalid());
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      const installation = await finishSetup(parsed.data);
      client.setQueryData(installationOptions.queryKey, installation);
      client.removeQueries({ queryKey: setupOptions.queryKey });
      form.resetFields();
      await navigate({ to: "/workspace/login", replace: true });
    } catch (failure) {
      setError(setupError(failure));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-xl box-border px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="auth-title">{m.setup_title()}</h1>
      <div className="form-panel">
        <Form<SetupRequest>
          form={form}
          layout="vertical"
          size="middle"
          disabled={pending}
          initialValues={{ modules: optionalModules.filter((module) => modules.includes(module)) }}
          onFinish={(values) => void submit(values)}
        >
          <Form.Item
            name="secret"
            label={m.setup_secret()}
            extra={m.setup_secret_hint()}
            rules={[{ required: true, min: 32, message: m.setup_secret_hint() }]}
          >
            <Input.Password autoComplete="off" maxLength={256} />
          </Form.Item>
          <Form.Item
            name="name"
            label={m.setup_name()}
            rules={[{ required: true, whitespace: true, message: m.setup_name_required() }]}
          >
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item
            name="subject"
            label={m.workspace_subject()}
            rules={[{ required: true, whitespace: true, message: m.workspace_subject_required() }]}
          >
            <Input autoComplete="username" maxLength={200} />
          </Form.Item>
          <Form.Item
            name="password"
            label={m.setup_admin_password()}
            rules={[{ required: true, min: 15, message: m.setup_password_hint() }]}
          >
            <Input.Password autoComplete="new-password" maxLength={256} />
          </Form.Item>
          <fieldset className="m-0 mb-6 min-w-0 border-0 p-0">
            <legend className="mb-2 p-0 font-semibold">{m.setup_modules()}</legend>
            <p className="mt-0 mb-3">
              {m.setup_required_modules({
                modules: requiredModules.map((module) => moduleNames[module]()).join(", "),
              })}
            </p>
            {modulesLocked && <p>{m.setup_modules_locked()}</p>}
            <Form.Item name="modules" className="mb-0!">
              <Checkbox.Group
                className="flex flex-col gap-2"
                options={optionalModules
                  .filter((module) => available.includes(module))
                  .map((module) => ({
                    label: moduleNames[module](),
                    value: module,
                  }))}
                disabled={pending || modulesLocked}
              />
            </Form.Item>
            {optionalModules
              .filter(
                (module) =>
                  available.includes(module) &&
                  moduleDependencies[module].some((dependency) =>
                    optionalModules.some((item) => item === dependency),
                  ),
              )
              .map((module) => (
                <p className="mt-2 mb-0" key={module}>
                  {m.setup_dependency({
                    module: moduleNames[module](),
                    dependencies: moduleDependencies[module]
                      .map((dependency) => moduleNames[dependency]())
                      .join(", "),
                  })}
                </p>
              ))}
          </fieldset>
          <div className="flex flex-col gap-3">
            {error && <Alert type="error" title={error} showIcon />}
            <Button type="primary" htmlType="submit" loading={pending} block>
              {m.setup_submit()}
            </Button>
          </div>
        </Form>
      </div>
    </main>
  );
}

function setupError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 403) return m.setup_bad_secret();
    if (error.status === 404) return m.setup_closed();
    if (error.status === 422) return m.setup_invalid();
    if (error.status === 429) return m.request_rate_limited();
  }
  return m.request_try_again();
}
