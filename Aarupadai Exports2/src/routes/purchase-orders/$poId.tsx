import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { PurchaseOrderDetailPage } from "@/features/purchase-orders/PurchaseOrderDetailPage";

export const Route = createFileRoute("/purchase-orders/$poId")({
  head: () => ({ meta: [{ title: "PO Detail | Aarupadai Export" }] }),
  component: function PoDetailRoute() {
    const { poId } = Route.useParams();
    return (
      <ProtectedRoute routeKey="purchase_orders" pageTitle="Purchase Order">
        <PurchaseOrderDetailPage poId={poId} />
      </ProtectedRoute>
    );
  },
});
