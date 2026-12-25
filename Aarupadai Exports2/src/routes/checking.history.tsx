import { createFileRoute } from "@tanstack/react-router";
import { DepartmentHistory } from "@frontend/features/departments/DepartmentHistory";

export const Route = createFileRoute("/checking/history")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Checking History" }] }),
  component: () => <DepartmentHistory department="checking" />,
});
