import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { ReceiveBillPage } from "@/features/receiving/ReceiveBillPage";

export const Route = createFileRoute("/receive")({
  head: () => ({ meta: [{ title: "Receive Bill | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="receive" pageTitle="Receive Bill">
      <ReceiveBillPage />
    </ProtectedRoute>
  ),
});
