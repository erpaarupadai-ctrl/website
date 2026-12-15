import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { LazyRoute } from "@/components/common/LazyRouteWrapper";

const DashboardPage = React.lazy(() =>
  import("@/features/dashboard/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="dashboard" pageTitle="Dashboard">
      <LazyRoute>
        <DashboardPage />
      </LazyRoute>
    </ProtectedRoute>
  ),
});
