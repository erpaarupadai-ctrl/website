import { createFileRoute } from "@tanstack/react-router";
import { DepartmentHistory } from "@frontend/features/departments/DepartmentHistory";

export const Route = createFileRoute("/packing/history")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Packing History" }] }),
  component: () => <DepartmentHistory department="packing" />,
});
