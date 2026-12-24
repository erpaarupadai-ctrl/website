import { ArrowRight, ClipboardList, FileText, PackageCheck, Scissors } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
import { Card, CardContent } from "@frontend/components/ui/card";
import { formatINR } from "@frontend/lib/format";
import { calculateJobOrderAmount, type StitchingJobOrder } from "@shared/stitching";
import type { StitchingSection } from "./config";

export function StitchingOverview({
  orders,
  issuedCount,
  onOpen,
}: {
  orders: StitchingJobOrder[];
  issuedCount: number;
  onOpen: (section: StitchingSection) => void;
}) {
  const stats = [
    { label: "Open job orders", value: String(orders.length), icon: FileText },
    { label: "Work issued", value: String(issuedCount), icon: PackageCheck },
    { label: "Awaiting issue", value: String(orders.length - issuedCount), icon: ClipboardList },
  ];

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 p-5 sm:p-8">
      <header className="mb-1">
        <p className="text-sm font-medium text-[#5B6B8A]">Stitching</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#173A8A]">Overview</h2>
        <p className="mt-1 text-sm text-[#5B6B8A]">Track job orders and get to your next task.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="rounded-2xl border-[#DCE5FF] bg-white shadow-sm">
            <CardContent className="flex items-center justify-between p-5 sm:p-5">
              <div>
                <p className="text-sm font-medium text-[#5B6B8A]">{label}</p>
                <p className="mt-2 text-3xl font-semibold leading-none text-[#173A8A]">{value}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1F5FF]">
                <Icon className="h-5 w-5 text-[#3459A6]" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="glass border-[#DCE5FF]">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#526DAA]">
              Quick actions
            </p>
            <h2 className="mt-1 text-lg font-medium text-[#173A8A]">What would you like to do?</h2>
            <p className="mt-1 text-sm text-[#5B6B8A]">
              Each section keeps the existing stitching form and workflow.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="bg-[#173A8A] hover:bg-[#102A70]" onClick={() => onOpen("job-order")}>
              <Scissors className="h-4 w-4" /> New job order
            </Button>
            <Button
              variant="outline"
              className="border-[#DCE5FF] bg-[#F4F7FF] text-[#173A8A] hover:bg-[#EEF3FF]"
              onClick={() => onOpen("delivery")}
            >
              <ClipboardList className="h-4 w-4" /> Stitching Issued
            </Button>
            <Button
              variant="outline"
              className="border-[#DCE5FF] bg-[#F4F7FF] text-[#173A8A] hover:bg-[#EEF3FF]"
              onClick={() => onOpen("received")}
            >
              <PackageCheck className="h-4 w-4" /> Stitching Received
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="glass border-[#DCE5FF]">
        <CardContent className="p-0 sm:p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE5FF] px-5 py-4">
            <div>
              <h2 className="font-medium text-[#173A8A]">Job orders</h2>
              <p className="mt-1 text-xs text-[#5B6B8A]">
                Job orders saved in the Stitching database
              </p>
            </div>
            <Button
              variant="ghost"
              className="text-[#3459A6] hover:bg-[#F4F7FF] hover:text-[#173A8A]"
              onClick={() => onOpen("delivery")}
            >
              Open delivery <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-[#5B6B8A]">
                <tr className="border-b border-[#E8EDFA]">
                  <th className="px-5 py-3 font-medium">Job order</th>
                  <th className="px-4 py-3 font-medium">Unit / article</th>
                  <th className="px-4 py-3 font-medium">PO</th>
                  <th className="px-4 py-3 text-right font-medium">Quantity</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.jobOrderNumber} className="border-b border-[#E8EDFA] last:border-0">
                    <td className="px-5 py-3 font-medium text-[#3459A6]">{order.jobOrderNumber}</td>
                    <td className="px-4 py-3">
                      <span className="block text-[#173A8A]">{order.unitName}</span>
                      <span className="text-xs text-[#5B6B8A]">
                        {order.articleNumber} · {order.articleName}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#405579]">{order.purchaseOrderNumber}</td>
                    <td className="px-4 py-3 text-right text-[#405579]">
                      {order.itemCount} {order.quantityUnit}
                    </td>
                    <td className="px-4 py-3 text-right text-[#405579]">
                      {formatINR(calculateJobOrderAmount(order))}
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill issued={order.issueStatus === "issued"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatusPill({ issued }: { issued: boolean }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        issued ? "bg-[#EAF6EF] text-[#287344]" : "bg-[#FFF4DB] text-[#805A00]"
      }`}
    >
      {issued ? "Issued" : "Awaiting issue"}
    </span>
  );
}

