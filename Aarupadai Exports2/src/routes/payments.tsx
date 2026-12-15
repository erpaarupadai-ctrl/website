import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { LazyRoute } from "@/components/common/LazyRouteWrapper";

const PaymentsPage = React.lazy(() =>
  import("@/features/payments/PaymentsPage").then((m) => ({ default: m.PaymentsPage })),
);

export const Route = createFileRoute("/payments")({
  head: () => ({ meta: [{ title: "Payments | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="payments" pageTitle="Payments">
      <LazyRoute>
        <PaymentsPage />
      </LazyRoute>
    </ProtectedRoute>
  ),
});
