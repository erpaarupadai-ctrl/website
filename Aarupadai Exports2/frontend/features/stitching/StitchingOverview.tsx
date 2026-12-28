import { ArrowRight, ClipboardCheck, Clock3, FilePlus2, PackageCheck, Scissors } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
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
  const awaiting = orders.filter((order) => order.issueStatus !== "issued");
  const sorted = [...orders].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  const totalPieces = orders.reduce((sum, order) => sum + (Number(order.itemCount) || 0), 0);
  const totalValue = orders.reduce((sum, order) => sum + calculateJobOrderAmount(order), 0);
  const stats = [
    { label: "Total job orders", value: orders.length.toLocaleString("en-IN"), detail: "All recorded orders", icon: Scissors, tone: "bg-[#EEF3FF] text-[#3459A6]" },
    { label: "Awaiting issue", value: awaiting.length.toLocaleString("en-IN"), detail: "Ready to send to units", icon: Clock3, tone: "bg-[#FFF5DF] text-[#936300]" },
    { label: "Work issued", value: issuedCount.toLocaleString("en-IN"), detail: "Orders sent to units", icon: ClipboardCheck, tone: "bg-[#EAF6EF] text-[#287344]" },
    { label: "Pieces ordered", value: totalPieces.toLocaleString("en-IN"), detail: `Order value ₹${totalValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`, icon: PackageCheck, tone: "bg-[#F2ECFF] text-[#6543A5]" },
  ];

  return <main className="mx-auto w-full max-w-[1500px] space-y-6 p-4 sm:p-7 lg:p-9">
    <header className="flex flex-col gap-5 rounded-3xl bg-[#173A8A] px-5 py-6 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-8">
      <div><p className="text-sm font-medium text-[#C9D7FF]">STITCHING WORKSPACE</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Dashboard</h1><p className="mt-2 max-w-xl text-sm text-[#E1E9FF]">Review job order progress and move work through the stitching workflow.</p></div>
      <Button className="h-12 bg-white px-5 text-[#173A8A] hover:bg-[#EEF3FF]" onClick={() => onOpen("job-order")}><FilePlus2 className="h-4 w-4"/>Create job order</Button>
    </header>

    <section aria-label="Stitching summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, value, detail, icon: Icon, tone }) => <article key={label} className="rounded-2xl border border-[#E3EAF8] bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium text-[#5B6B8A]">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight text-[#173A8A]">{value}</p></div><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5"/></span></div><p className="mt-3 text-xs text-[#71809D]">{detail}</p></article>)}
    </section>

    <section aria-label="Stitching workflow" className="grid gap-3 md:grid-cols-3">
      <WorkflowCard title="Issue work" description={`${awaiting.length} job ${awaiting.length === 1 ? "order is" : "orders are"} waiting to be issued.`} action="Open issue list" icon={ClipboardCheck} onClick={() => onOpen("delivery")} />
      <WorkflowCard title="Record returned work" description="Enter quantities and delivery details received from units." action="Open received" icon={PackageCheck} onClick={() => onOpen("received")} />
      <WorkflowCard title="Check inventory" description="See issued, returned, and remaining quantities by article." action="Open inventory" icon={Scissors} onClick={() => onOpen("inventory")} />
    </section>

    <section className="overflow-hidden rounded-2xl border border-[#DCE5FF] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDFA] px-5 py-4 sm:px-6"><div><h2 className="text-lg font-semibold text-[#173A8A]">Recent job orders</h2><p className="mt-1 text-sm text-[#66748F]">Latest activity, with orders awaiting issue shown first.</p></div><Button variant="outline" className="border-[#DCE5FF] text-[#173A8A]" onClick={() => onOpen("delivery")}>View issue list<ArrowRight className="h-4 w-4"/></Button></div>
      {sorted.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[#F7F9FF] text-xs font-semibold uppercase tracking-wide text-[#5B6B8A]"><tr><th className="px-5 py-3">Job order</th><th className="px-4 py-3">Unit</th><th className="px-4 py-3">PI / Article</th><th className="px-4 py-3 text-right">Quantity</th><th className="px-4 py-3 text-right">Amount</th><th className="px-5 py-3">Status</th></tr></thead><tbody>{[...sorted.filter((order) => order.issueStatus !== "issued"), ...sorted.filter((order) => order.issueStatus === "issued")].slice(0, 8).map((order) => <tr key={order.jobOrderNumber} className="border-t border-[#EDF1F8] hover:bg-[#FAFBFF]"><td className="whitespace-nowrap px-5 py-3.5 font-semibold text-[#173A8A]">{order.jobOrderNumber}<span className="mt-0.5 block text-xs font-normal text-[#71809D]">{formatDate(order.createdAt)}</span></td><td className="px-4 py-3.5">{order.unitName || "—"}</td><td className="px-4 py-3.5"><span className="block">{order.piNumber || "—"}</span><span className="mt-0.5 block text-xs text-[#71809D]">{order.articleNumber}{order.articleName ? ` · ${order.articleName}` : ""}</span></td><td className="whitespace-nowrap px-4 py-3.5 text-right">{Number(order.itemCount || 0).toLocaleString("en-IN")} {order.quantityUnit}</td><td className="whitespace-nowrap px-4 py-3.5 text-right">₹{calculateJobOrderAmount(order).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td><td className="px-5 py-3.5"><StatusPill issued={order.issueStatus === "issued"}/></td></tr>)}</tbody></table></div> : <div className="px-6 py-12 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#3459A6]"><Scissors className="h-5 w-5"/></div><h3 className="mt-3 font-semibold text-[#173A8A]">No stitching job orders yet</h3><p className="mt-1 text-sm text-[#66748F]">Create a job order to start tracking stitching work.</p><Button className="mt-4 bg-[#173A8A] text-white" onClick={() => onOpen("job-order")}><FilePlus2 className="h-4 w-4"/>Create job order</Button></div>}
      {sorted.length > 8 && <div className="border-t border-[#E8EDFA] px-5 py-3 text-xs text-[#66748F]">Showing 8 of {sorted.length.toLocaleString("en-IN")} job orders.</div>}
    </section>
  </main>;
}

function WorkflowCard({ title, description, action, icon: Icon, onClick }: { title: string; description: string; action: string; icon: typeof Scissors; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="group flex min-h-40 flex-col rounded-2xl border border-[#DCE5FF] bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#AFC2F0] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173A8A]"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#3459A6]"><Icon className="h-5 w-5"/></span><span className="mt-4 font-semibold text-[#173A8A]">{title}</span><span className="mt-1 text-sm text-[#66748F]">{description}</span><span className="mt-auto flex items-center gap-1 pt-4 text-sm font-semibold text-[#3459A6]">{action}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5"/></span></button>;
}

function StatusPill({ issued }: { issued: boolean }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${issued ? "bg-[#EAF6EF] text-[#287344]" : "bg-[#FFF4DB] text-[#805A00]"}`}>{issued ? "Issued" : "Awaiting issue"}</span>;
}

function formatDate(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
