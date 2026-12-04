import { createFileRoute } from "@tanstack/react-router";
import { Employees, employeesOptions } from "../../../features/workspace/employees/Employees";

export const Route = createFileRoute("/workspace/_protected/employees")({
  loader: ({ context: { queryClient, credentials } }) => {
    void queryClient.prefetchQuery(employeesOptions(credentials));
  },
  component: Employees,
});
