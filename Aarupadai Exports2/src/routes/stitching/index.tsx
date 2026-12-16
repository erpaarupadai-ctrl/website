import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ClipboardList, Scissors } from "lucide-react";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatINR } from "@/lib/format";
import { formatDateTimeIST } from "@/lib/format";
import { formatJobOrderAmount, readStitchingJobOrders, type StitchingJobOrder } from "@/features/stitching/job-orders";

export const Route = createFileRoute("/stitching/")({
  head: () => ({ meta: [{ title: "Stitching | Aarupadai Export" }] }),
  component: () => (
    <ProtectedRoute routeKey="stitching" pageTitle="Stitching">
      <StitchingPage />
    </ProtectedRoute>
  ),
});

function StitchingPage() {
  const [orders, setOrders] = useState<StitchingJobOrder[]>([]);

  useEffect(() => setOrders(readStitchingJobOrders()), []);

  return (
    <div className="space-y-6">
      <PageHeader
        className="[&>div>p]:text-[#A9BFFF]"
        eyebrow="Production"
        title="Stitching"
        subtitle="Create stitching job orders and review orders saved on this device."
        actions={
          <>
            <Button asChild variant="outline" className="border-[#173A8A]/45 text-[#B8C8FF] hover:bg-[#173A8A]/15">
              <Link to="/stitching/job-order-issue-status"><ClipboardList className="h-4 w-4" /> Stitching Delivery</Link>
            </Button>
            <Button asChild className="bg-[#173A8A] shadow-none hover:bg-[#102A70]">
              <Link to="/stitching/job-order"><Scissors className="h-4 w-4" /> New Job Order</Link>
            </Button>
          </>
        }
      />

      {orders.length === 0 ? (
        <Card className="glass border-[#173A8A]/30">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <Scissors className="h-9 w-9 text-[#A9BFFF]" />
            <h2 className="mt-4 text-lg font-medium text-white">No stitching job orders yet</h2>
            <p className="mt-1 text-sm text-white/65">Create a job order to record vendor, article, and work conditions.</p>
            <Button asChild className="mt-5 bg-[#173A8A] shadow-none hover:bg-[#102A70]">
              <Link to="/stitching/job-order">Create Job Order</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Card key={order.jobOrderNumber} className="glass border-[#173A8A]/30">
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-[#A9BFFF]">{order.jobOrderNumber}</p>
                  <p className="mt-1 text-sm text-white">{order.unitName} · {order.articleName}</p>
                  <p className="mt-1 text-xs text-white/60">{order.purchaseOrderNumber} · {formatDateTimeIST(order.createdAt)}</p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-right">
                    <p className="text-sm font-medium text-white">{formatINR(formatJobOrderAmount(order))}</p>
                    <p className="text-xs text-white/60">{order.itemCount} {order.quantityUnit === "meters" ? "meters" : "pieces"}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#A9BFFF]" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

