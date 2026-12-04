import { createFileRoute } from "@tanstack/react-router";
import { WorkspaceSection } from "../../../features/workspace/WorkspaceSection";

export const Route = createFileRoute("/workspace/_protected/inventory")({
  component: () => <WorkspaceSection path="/workspace/inventory" />,
});
