import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { BillsPage } from "@/features/bills/BillsPage";

export const Route = createFileRoute("/bills/")({
  head: () => ({ meta: [{ title: "Bills | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="bills" pageTitle="Bills">
      <BillsPage />
    </ProtectedRoute>
  ),
});
