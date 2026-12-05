import { createFileRoute, redirect } from "@tanstack/react-router";
import { SessionError, SessionGuard, SessionPending } from "../../features/workspace/SessionGuard";
import {
  loginDestination,
  SectionDisabled,
  SectionForbidden,
} from "../../features/workspace/session-routing";
import {
  canOpenSection,
  getWorkspacePath,
  sectionEnabled,
} from "../../features/workspace/sections";
import { installationOptions } from "../../lib/installation";
import {
  clearSession,
  getCredentials,
  isExpired,
  isSessionRejected,
  sessionOptions,
} from "../../lib/session";

export const Route = createFileRoute("/workspace/_protected")({
  async beforeLoad({ context: { queryClient }, matches, location }) {
    const path = getWorkspacePath(matches);
    const credentials = getCredentials();
    if (!credentials) throw redirect(loginDestination(path, location.href));
    if (isExpired(credentials)) {
      clearSession(queryClient, credentials);
      throw redirect(loginDestination(path, location.href));
    }

    const session = await queryClient
      .fetchQuery({ ...sessionOptions(credentials), staleTime: 0 })
      .catch((error: unknown) => {
        if (!isSessionRejected(error)) throw error;
        clearSession(queryClient, credentials);
        throw redirect(loginDestination(path, location.href));
      });
    if (getCredentials()?.id !== credentials.id) throw redirect(loginDestination());
    const { modules } = await queryClient.fetchQuery(installationOptions);
    if (path && !canOpenSection(session, path)) throw new SectionForbidden();
    if (path && !sectionEnabled(path, modules)) throw new SectionDisabled();
    return { credentials, modules };
  },
  pendingComponent: SessionPending,
  errorComponent: SessionError,
  component: SessionGuard,
});
