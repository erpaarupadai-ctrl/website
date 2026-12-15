import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { LazyRoute } from "@/components/common/LazyRouteWrapper";

const AdminPage = React.lazy(() =>
  import("@/features/admin/AdminPage").then((m) => ({ default: m.AdminPage })),
);

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin Panel | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="admin" pageTitle="Admin Panel">
      <LazyRoute>
        <AdminPage />
      </LazyRoute>
    </ProtectedRoute>
  ),
});
