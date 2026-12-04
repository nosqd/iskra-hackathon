import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  useNavigate,
  useRouteContext,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { Button, Result, Spin } from "antd";
import { useEffect } from "react";
import {
  clearSession,
  getCredentials,
  isExpired,
  isSessionRejected,
  sessionOptions,
} from "../../lib/session";
import { m } from "../../paraglide/messages.js";
import { canOpenSection, getWorkspacePath, type WorkspacePath } from "./sections";
import { WorkspaceShell } from "./WorkspaceShell";

export function loginDestination(next?: WorkspacePath) {
  return { to: "/workspace/login", search: { next }, replace: true } as const;
}

export function SessionPending() {
  return (
    <div className="mx-auto max-w-7xl p-6">
      <Spin description={m.workspace_session_loading()}>
        <div className="h-16" />
      </Spin>
    </div>
  );
}

export class SectionForbidden extends Error {}
export class SectionDisabled extends Error {}

export function SessionError({ error, reset }: { error: unknown; reset?: () => void }) {
  const router = useRouter();
  if (error instanceof SectionDisabled) {
    return (
      <Result
        status="warning"
        title={m.workspace_module_disabled()}
        extra={<Link to="/workspace">{m.workspace_back_to_overview()}</Link>}
      />
    );
  }
  if (error instanceof SectionForbidden) {
    return (
      <Result
        status="403"
        title={m.request_forbidden()}
        extra={<Link to="/workspace">{m.workspace_back_to_overview()}</Link>}
      />
    );
  }
  return (
    <Result
      status="error"
      title={m.workspace_session_failed()}
      extra={
        <Button
          onClick={() => {
            reset?.();
            void router.invalidate();
          }}
        >
          {m.workspace_retry()}
        </Button>
      }
    />
  );
}

export function SessionGuard() {
  const { credentials, modules } = useRouteContext({ from: "/workspace/_protected" });
  const queryClient = useQueryClient();
  const session = useQuery(sessionOptions(credentials));
  const navigate = useNavigate();
  const path = useRouterState({ select: ({ matches }) => getWorkspacePath(matches) });
  const rejected = isSessionRejected(session.error);
  const expired = isExpired(credentials);

  useEffect(() => {
    function expire() {
      clearSession(queryClient, credentials);
      void navigate(loginDestination(path));
    }
    if (rejected || expired) {
      expire();
      return;
    }
    const timeout = window.setTimeout(expire, Date.parse(credentials.expiresAt) - Date.now());
    return () => window.clearTimeout(timeout);
  }, [credentials, expired, navigate, path, queryClient, rejected]);

  function signOut() {
    clearSession(queryClient, credentials);
    void navigate(loginDestination());
  }

  if (getCredentials()?.id !== credentials.id || expired || rejected) return <SessionPending />;
  if (session.isError) return <SessionError error={session.error} />;
  if (!session.data) return <SessionPending />;

  return (
    <WorkspaceShell session={session.data} modules={modules} currentPath={path} onSignOut={signOut}>
      {path && !canOpenSection(session.data, path) ? (
        <SessionError error={new SectionForbidden()} />
      ) : (
        <Outlet />
      )}
    </WorkspaceShell>
  );
}
