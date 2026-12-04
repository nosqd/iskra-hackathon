import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ component: z.string().optional().catch(undefined) }),
  beforeLoad: ({ search: { component } }) => {
    throw redirect({
      to: "/status",
      replace: true,
      search: { service: component === "api" ? "gateway" : component },
    });
  },
});
