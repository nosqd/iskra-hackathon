import { createFileRoute, redirect } from "@tanstack/react-router";
import { finishGoogle } from "../../features/store/account/requests";
import { accountSession } from "../../features/store/account/session";

export const Route = createFileRoute("/_store/account/google")({
  async beforeLoad() {
    const search = new URLSearchParams(window.location.search);
    const next = await finishGoogle(search.get("code"), search.get("state")).catch(() => undefined);
    if (next) throw redirect({ href: next, replace: true });
    throw redirect({
      to: accountSession() ? "/account" : "/account/login",
      search: { oauthError: true },
      replace: true,
    });
  },
});
