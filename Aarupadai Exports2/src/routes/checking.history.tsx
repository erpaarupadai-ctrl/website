import { createFileRoute } from "@tanstack/react-router";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { DepartmentHistory } from "@frontend/features/departments/DepartmentHistory";

export const Route = createFileRoute("/checking/history")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Checking History" }] }),
  component: () => useRouterState({ select: (state) => state.location.pathname }).startsWith("/checking/history/") ? <Outlet /> : <DepartmentHistory department="checking" />,
});
