import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { LazyRoute } from "@/components/common/LazyRouteWrapper";

const QcPage = React.lazy(() =>
  import("@/features/qc/QcPage").then((m) => ({ default: m.QcPage })),
);

export const Route = createFileRoute("/qc")({
  head: () => ({ meta: [{ title: "Quality Control | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="qc" pageTitle="Quality Control">
      <LazyRoute>
        <QcPage />
      </LazyRoute>
    </ProtectedRoute>
  ),
});
