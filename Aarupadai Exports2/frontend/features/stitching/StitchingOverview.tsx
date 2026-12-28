import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarClock, ClipboardCheck, FilePlus2, PackageCheck, Truck } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
import { readStitchingReceived, type StitchingDeliveryEntry } from "@frontend/api/stitching.api";
import { type StitchingJobOrder } from "@shared/stitching";
import type { StitchingSection } from "./config";

type RecentDelivery = StitchingDeliveryEntry & {
  jobOrderNumber: string;
  unitName: string;
  articleName: string;
};

export function StitchingOverview({
  orders,
  onOpen,
}: {
  orders: StitchingJobOrder[];
  onOpen: (section: StitchingSection) => void;
}) {
  const [deliveryRecords, setDeliveryRecords] = useState<Awaited<ReturnType<typeof readStitchingReceived>>>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void readStitchingReceived()
      .then((records) => {
        if (active) setDeliveryRecords(records);
      })
      .catch((error: unknown) => console.error("Could not load recent stitching deliveries.", error))
      .finally(() => {
        if (active) setDeliveriesLoading(false);
      });
    return () => { active = false; };
  }, []);

  const orderByNumber = useMemo(
    () => new Map(orders.map((order) => [order.jobOrderNumber, order])),
    [orders],
  );
  const waitingForIssue = useMemo(
    () => orders
      .filter((order) => order.issueStatus !== "issued")
      .sort((a, b) => priorityDate(a).localeCompare(priorityDate(b))),
    [orders],
  );
  const recentDeliveries = useMemo<RecentDelivery[]>(() => deliveryRecords
    .flatMap((record) => (record.deliveries ?? []).map((delivery) => {
      const order = orderByNumber.get(record.jobOrderNumber);
      return {
        ...delivery,
        jobOrderNumber: record.jobOrderNumber,
        unitName: order?.unitName ?? "",
        articleName: order?.articleName || order?.articleNumber || "",
      };
    }))
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))
    .slice(0, 6), [deliveryRecords, orderByNumber]);

  return (
    <main className="mx-auto w-full max-w-[1500px] space-y-5 p-4 sm:p-7 lg:p-9">
      <header className="flex flex-col gap-5 rounded-3xl bg-[#173A8A] px-5 py-6 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-8">
        <div>
          <p className="text-sm font-medium text-[#C9D7FF]">STITCHING WORKSPACE</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Work queues</h1>
          <p className="mt-2 max-w-xl text-sm text-[#E1E9FF]">See what needs issuing and which deliveries have arrived most recently.</p>
        </div>
        <Button className="h-12 bg-white px-5 text-[#173A8A] hover:bg-[#EEF3FF]" onClick={() => onOpen("job-order")}>
          <FilePlus2 className="h-4 w-4" /> Create job order
        </Button>
      </header>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section aria-labelledby="waiting-issue-title" className="overflow-hidden rounded-2xl border border-[#DCE5FF] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDFA] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF5DF] text-[#936300]"><ClipboardCheck className="h-5 w-5" /></span>
              <div><h2 id="waiting-issue-title" className="text-lg font-semibold text-[#173A8A]">Waiting for issue</h2><p className="mt-0.5 text-sm text-[#66748F]">Orders ready to be sent to stitching units</p></div>
              <span className="rounded-full bg-[#FFF5DF] px-2.5 py-1 text-sm font-semibold text-[#805A00]">{waitingForIssue.length}</span>
            </div>
            <Button variant="outline" className="border-[#DCE5FF] text-[#173A8A]" onClick={() => onOpen("delivery")}>Open issue list <ArrowRight className="h-4 w-4" /></Button>
          </div>
          {waitingForIssue.length ? (
            <ul className="divide-y divide-[#EDF1F8]">
              {waitingForIssue.slice(0, 8).map((order) => <li key={order.jobOrderNumber}>
                <button type="button" onClick={() => onOpen("delivery")} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#F8FAFF] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#173A8A] sm:px-6">
                  <span className="min-w-0"><span className="block truncate font-semibold text-[#173A8A]">{order.jobOrderNumber}</span><span className="mt-1 block truncate text-sm text-[#405579]">{order.unitName || "Unit not entered"} · {order.piNumber || "No PI"}</span><span className="mt-1 block truncate text-xs text-[#71809D]">{order.articleNumber}{order.articleName ? ` · ${order.articleName}` : ""}</span></span>
                  <span className="shrink-0 text-right"><span className="block whitespace-nowrap font-semibold text-[#17243B]">{orderQuantityPieces(order).toLocaleString("en-IN")} pcs</span><span className="mt-1 flex items-center justify-end gap-1 text-xs text-[#71809D]"><CalendarClock className="h-3.5 w-3.5" />Due {formatDate(order.completionDate)}</span></span>
                </button>
              </li>)}
            </ul>
          ) : <EmptyQueue icon={ClipboardCheck} message="No job orders are waiting to be issued." />}
          {waitingForIssue.length > 8 && <div className="border-t border-[#E8EDFA] px-5 py-3 text-xs text-[#66748F]">Showing 8 of {waitingForIssue.length.toLocaleString("en-IN")} waiting orders.</div>}
        </section>

        <section aria-labelledby="recent-deliveries-title" className="overflow-hidden rounded-2xl border border-[#DCE5FF] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDFA] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF6EF] text-[#287344]"><PackageCheck className="h-5 w-5" /></span>
              <div><h2 id="recent-deliveries-title" className="text-lg font-semibold text-[#173A8A]">Recently arrived deliveries</h2><p className="mt-0.5 text-sm text-[#66748F]">Latest pieces received from stitching units</p></div>
              <span className="rounded-full bg-[#EAF6EF] px-2.5 py-1 text-sm font-semibold text-[#287344]">{recentDeliveries.length}</span>
            </div>
            <Button variant="outline" className="border-[#DCE5FF] text-[#173A8A]" onClick={() => onOpen("received")}>Open received <ArrowRight className="h-4 w-4" /></Button>
          </div>
          {deliveriesLoading ? <div className="px-6 py-10 text-center text-sm text-[#66748F]">Loading recent deliveries…</div> : recentDeliveries.length ? (
            <ul className="divide-y divide-[#EDF1F8]">
              {recentDeliveries.map((delivery, index) => <li key={`${delivery.jobOrderNumber}-${delivery.date}-${delivery.dcNumber}-${index}`}>
                <button type="button" onClick={() => onOpen("received")} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#F8FAFF] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#173A8A] sm:px-6">
                  <span className="min-w-0"><span className="block truncate font-semibold text-[#173A8A]">{delivery.jobOrderNumber}</span><span className="mt-1 block truncate text-sm text-[#405579]">{delivery.unitName || "Unit not entered"} · {delivery.articleName || "Article not entered"}</span><span className="mt-1 flex items-center gap-1 text-xs text-[#71809D]"><Truck className="h-3.5 w-3.5" />{delivery.dcNumber || "No delivery challan"} · {formatDate(delivery.date)}</span></span>
                  <span className="shrink-0 text-right"><span className="block whitespace-nowrap font-semibold text-[#17243B]">{Number(delivery.pieces || 0).toLocaleString("en-IN")} pcs</span><span className="mt-1 block text-xs text-[#71809D]">{Number(delivery.weightKg || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })} kg</span></span>
                </button>
              </li>)}
            </ul>
          ) : <EmptyQueue icon={PackageCheck} message="No deliveries have been recorded yet." />}
        </section>
      </div>
    </main>
  );
}

function EmptyQueue({ icon: Icon, message }: { icon: typeof ClipboardCheck; message: string }) {
  return <div className="flex flex-col items-center px-6 py-12 text-center"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#3459A6]"><Icon className="h-5 w-5" /></span><p className="mt-3 text-sm text-[#66748F]">{message}</p></div>;
}

function priorityDate(order: StitchingJobOrder) {
  return order.completionDate || order.createdAt || "9999-12-31";
}

function orderQuantityPieces(order: StitchingJobOrder) {
  const quantity = Number(order.itemCount) || 0;
  if (order.quantityUnit !== "meters") return quantity;
  const piPieces = Number(order.piTotalPieces) || 0;
  const consumption = Number(order.consumptionValue) || 0;
  return piPieces > 0 ? piPieces : consumption > 0 ? quantity * consumption : quantity;
}

function formatDate(value?: string) {
  if (!value) return "Date not set";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? "Date not set" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
