import { createFileRoute } from "@tanstack/react-router";
import { WorkspaceSection } from "../../../features/workspace/WorkspaceSection";

export const Route = createFileRoute("/workspace/_protected/orders")({
  component: () => <WorkspaceSection path="/workspace/orders" />,
});
