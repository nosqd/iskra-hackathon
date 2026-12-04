import { createFileRoute, redirect } from "@tanstack/react-router";
import {
  loginDestination,
  SectionForbidden,
  SessionError,
  SessionGuard,
  SessionPending,
} from "../../features/workspace/SessionGuard";
import { canOpenSection, getWorkspacePath } from "../../features/workspace/sections";
import {
  clearSession,
  getCredentials,
  isExpired,
  isSessionRejected,
  sessionOptions,
} from "../../lib/session";

export const Route = createFileRoute("/workspace/_protected")({
  async beforeLoad({ context: { queryClient }, matches }) {
    const path = getWorkspacePath(matches);
    const credentials = getCredentials();
    if (!credentials) throw redirect(loginDestination(path));
    if (isExpired(credentials)) {
      clearSession(queryClient, credentials);
      throw redirect(loginDestination(path));
    }

    const session = await queryClient
      .fetchQuery({ ...sessionOptions(credentials), staleTime: 0 })
      .catch((error: unknown) => {
        if (!isSessionRejected(error)) throw error;
        clearSession(queryClient, credentials);
        throw redirect(loginDestination(path));
      });
    if (getCredentials()?.id !== credentials.id) throw redirect(loginDestination());
    if (path && !canOpenSection(session, path)) throw new SectionForbidden();
    return { credentials };
  },
  pendingComponent: SessionPending,
  errorComponent: SessionError,
  component: SessionGuard,
});
