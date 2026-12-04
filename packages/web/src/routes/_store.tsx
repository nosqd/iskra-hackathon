import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_store")({
  component: () => (
    <div className="store-layout">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
    </div>
  ),
});
