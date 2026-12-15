import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { PurchaseOrdersPage } from "@/features/purchase-orders/PurchaseOrdersPage";

export const Route = createFileRoute("/purchase-orders/")({
  head: () => ({ meta: [{ title: "Purchase Orders | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="purchase_orders" pageTitle="Purchase Orders">
      <PurchaseOrdersPage />
    </ProtectedRoute>
  ),
});
