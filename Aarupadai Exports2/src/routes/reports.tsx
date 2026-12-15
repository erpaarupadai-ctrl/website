import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { LazyRoute } from "@/components/common/LazyRouteWrapper";

const ReportsPage = React.lazy(() =>
  import("@/features/reports/ReportsPage").then((m) => ({ default: m.ReportsPage })),
);

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "Reports | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="reports" pageTitle="Reports">
      <LazyRoute>
        <ReportsPage />
      </LazyRoute>
    </ProtectedRoute>
  ),
});
