import type { WorkspacePath } from "./sections";

export function loginDestination(next?: WorkspacePath) {
  return { to: "/workspace/login", search: { next }, replace: true } as const;
}

export class SectionForbidden extends Error {}
export class SectionDisabled extends Error {}
