import { Card, Empty } from "antd";
import { m } from "../../paraglide/messages.js";
import { workspaceSections, type WorkspacePath } from "./sections";

export function WorkspaceSection({ path }: { path: WorkspacePath }) {
  return (
    <Card title={<h1 className="m-0">{workspaceSections[path].label()}</h1>}>
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={m.workspace_section_unavailable()} />
    </Card>
  );
}
