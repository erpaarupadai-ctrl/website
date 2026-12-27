import { createFileRoute } from "@tanstack/react-router";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { DepartmentHistory } from "@frontend/features/departments/DepartmentHistory";

export const Route = createFileRoute("/packing/history")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Packing History" }] }),
  component: () => useRouterState({ select: (state) => state.location.pathname }).startsWith("/packing/history/") ? <Outlet /> : <DepartmentHistory department="packing" />,
});
