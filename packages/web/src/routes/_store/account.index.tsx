import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Alert, Button, Card, Descriptions, Space, Spin } from "antd";
import { z } from "zod";
import { accountOptions, authOptions, startGoogle } from "../../features/store/account/requests";
import { accountSession, setAccountSession } from "../../features/store/account/session";
import { customerOrdersKey } from "../../features/store/queries/order";
import { ApiError } from "../../lib/api";
import { m } from "../../paraglide/messages.js";

export const Route = createFileRoute("/_store/account/")({
  validateSearch: z.object({ oauthError: z.boolean().optional().catch(undefined) }),
  beforeLoad: () => {
    const credentials = accountSession();
    if (!credentials) throw redirect({ to: "/account/login", search: { next: "/account" } });
    return { credentials };
  },
  component: AccountPage,
});

function AccountPage() {
  const { credentials } = Route.useRouteContext();
  const { oauthError } = Route.useSearch();
  const account = useQuery(accountOptions(credentials.accessToken, credentials.session.customerId));
  const options = useQuery(authOptions);
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const google = useMutation({ mutationFn: () => startGoogle("/account", true) });
  function signOut() {
    setAccountSession();
    queryClient.removeQueries({ queryKey: ["customer-account"] });
    queryClient.removeQueries({ queryKey: customerOrdersKey });
    void navigate({ to: "/", replace: true });
  }
  if (account.isPending) return <Spin description={m.workspace_session_loading()} />;
  if (!account.data)
    return (
      <Alert
        type="error"
        title={m.request_failed()}
        action={
          account.error instanceof ApiError &&
          (account.error.status === 401 || account.error.status === 403) ? (
            <Button onClick={signOut}>{m.workspace_sign_out()}</Button>
          ) : (
            <Button onClick={() => void account.refetch()}>{m.workspace_retry()}</Button>
          )
        }
      />
    );

  return (
    <Card title={m.customer_account_title()} className="store-auth-card mx-auto max-w-xl">
      <Space orientation="vertical" size="middle" className="w-full">
        {oauthError && <Alert type="warning" title={m.customer_google_failed()} />}
        <Descriptions
          column={1}
          items={[
            { key: "name", label: m.customer_name(), children: account.data.name },
            { key: "login", label: m.workspace_subject(), children: account.data.username ?? "—" },
            {
              key: "google",
              label: "Google",
              children: account.data.googleLinked
                ? m.customer_google_linked()
                : m.customer_google_unlinked(),
            },
          ]}
        />
        <Space wrap>
          <Link to="/my-orders">{m.customer_orders_title()}</Link>
          {options.data?.google && !account.data.googleLinked && (
            <Button loading={google.isPending} onClick={() => google.mutate()}>
              {m.customer_google_link()}
            </Button>
          )}
          <Button onClick={signOut}>{m.workspace_sign_out()}</Button>
        </Space>
      </Space>
    </Card>
  );
}
