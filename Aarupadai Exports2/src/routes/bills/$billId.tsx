import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { BillDetailPage } from "@/features/bills/BillDetailPage";

export const Route = createFileRoute("/bills/$billId")({
  head: () => ({ meta: [{ title: "Bill Detail | Aarupadai Export" }] }),
  component: function BillDetailRoute() {
    const { billId } = Route.useParams();
    return (
      <ProtectedRoute routeKey="bills" pageTitle="Bill Audit">
        <BillDetailPage billId={billId} />
      </ProtectedRoute>
    );
  },
});
