import type { HistoryState } from "@tanstack/react-router";
import type { WorkspacePath } from "./sections";

export function loginDestination(next?: WorkspacePath, href?: string) {
  return {
    to: "/workspace/login",
    search: { next },
    state: (previous: HistoryState) => ({ ...previous, loginReturnTo: href }),
    replace: true,
  } as const;
}

export class SectionForbidden extends Error {}
export class SectionDisabled extends Error {}
