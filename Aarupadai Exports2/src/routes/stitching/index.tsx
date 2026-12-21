import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  ClipboardList,
  FilePlus2,
  FileText,
  LayoutDashboard,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Scissors,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatINR, formatDateTimeIST } from "@/lib/format";
import {
  formatJobOrderAmount,
  readStitchingJobOrders,
  type StitchingJobOrder,
} from "@/features/stitching/job-orders";

type StitchingSection = "overview" | "job-order" | "delivery" | "voucher";

export const Route = createFileRoute("/stitching/")({
  validateSearch: (search: Record<string, unknown>) => ({
    section:
      search.section === "job-order" || search.section === "delivery" || search.section === "voucher"
        ? search.section
        : "overview",
    jobOrder: typeof search.jobOrder === "string" ? search.jobOrder : "",
  }),
  head: () => ({ meta: [{ title: "Stitching | Aarupadai Exports" }] }),
  component: StitchingPage,
});

const MOCK_ORDERS = [
  {
    jobOrderNumber: "DEMO-JO-0001",
    purchaseOrderNumber: "DEMO-PO-1001",
    unitName: "Demo Stitching Unit",
    articleNumber: "ART-501",
    articleName: "Demo Cotton Shirt",
    itemCount: 120,
    quantityUnit: "pieces",
    issueStatus: "not_issued",
    createdAt: "2026-12-20T09:20:00+05:30",
    ratePerPiece: 2,
    bill: "without_gst",
    gstPercent: 5,
  },
  {
    jobOrderNumber: "DEMO-JO-0002",
    purchaseOrderNumber: "DEMO-PO-1001",
    unitName: "Demo Stitching Unit",
    articleNumber: "ART-501",
    articleName: "Demo Cotton Shirt",
    itemCount: 80,
    quantityUnit: "meters",
    issueStatus: "not_issued",
    createdAt: "2026-12-19T14:10:00+05:30",
    ratePerPiece: 4,
    bill: "without_gst",
    gstPercent: 5,
  },
  {
    jobOrderNumber: "DEMO-JO-0003",
    purchaseOrderNumber: "DEMO-PO-1002",
    unitName: "Demo Stitching Unit",
    articleNumber: "ART-502",
    articleName: "Demo Black Trousers",
    itemCount: 210,
    quantityUnit: "pieces",
    issueStatus: "not_issued",
    createdAt: "2026-12-18T11:45:00+05:30",
    ratePerPiece: 3,
    bill: "with_gst",
    gstPercent: 5,
  },
];

const SECTIONS: {
  id: StitchingSection;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "overview", label: "Overview", description: "Orders and activity", icon: LayoutDashboard },
  { id: "job-order", label: "Create job order", description: "Send work to a unit", icon: FilePlus2 },
  { id: "delivery", label: "Stitching delivery", description: "Review and issue work", icon: ClipboardList },
  { id: "voucher", label: "Piece issued voucher", description: "Record pieces issued", icon: PackageCheck },
];

function StitchingPage() {
  const [orders, setOrders] = useState<StitchingJobOrder[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const { section, jobOrder } = Route.useSearch();
  const navigate = Route.useNavigate();

  useEffect(() => setOrders(readStitchingJobOrders()), []);

  const openSection = (next: StitchingSection) => {
    void navigate({ search: { section: next, jobOrder: next === "voucher" ? jobOrder : "" } });
  };

  const activeSection = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];
  const issuedCount = MOCK_ORDERS.filter((order) => order.issueStatus === "issued").length;

  return (
    <div className="min-h-screen bg-white">
      <header className="flex h-[68px] items-center gap-3 border-b border-[#DCE5FF] px-4 sm:px-7">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#173A8A] text-sm font-bold text-white">AE</div>
        <h1 className="text-xl font-semibold tracking-wide text-[#173A8A]">Aarupadai Exports</h1>
      </header>

      <div className="grid min-h-[calc(100vh-68px)] transition-[grid-template-columns]" style={{ gridTemplateColumns: `${collapsed ? 68 : 250}px minmax(0, 1fr)` }}>
        <aside className="border-r border-[#DCE5FF] bg-white p-3">
          <button type="button" aria-label={collapsed ? "Expand section menu" : "Shrink section menu"} title={collapsed ? "Expand menu" : "Shrink menu"} onClick={() => setCollapsed((value) => !value)} className="mb-3 flex h-10 w-full items-center justify-center rounded-lg text-[#173A8A] hover:bg-[#F1F5FF]">
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
          <nav aria-label="Stitching sections" className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openSection(item.id)}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={`flex min-w-[48px] items-center gap-3 rounded-lg px-3 py-3 text-left transition lg:min-w-0 ${collapsed ? "justify-center" : ""} ${
                    active
                      ? "bg-[#173A8A] text-white"
                      : "text-[#173A8A] hover:bg-[#F1F5FF] hover:text-[#102A70]"
                  }`}
                >
                  <Icon className={`h-5 w-5 shrink-0 ${active ? "text-[#B8C8FF]" : "text-[#5B6B8A]"}`} />
                  {!collapsed && <span className="min-w-0">
                    <span className="block whitespace-nowrap text-sm font-medium">{item.label}</span>
                    <span className={`mt-0.5 block whitespace-nowrap text-xs ${active ? "text-[#173A8A]/80" : "text-[#5B6B8A]"}`}>
                      {item.description}
                    </span>
                  </span>}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="min-w-0 px-4 py-5 sm:px-7">
          {section === "overview" ? (
            <Overview orders={orders} issuedCount={issuedCount} onOpen={openSection} />
          ) : (
            <div className="bg-white">
              <iframe
                key={`${section}-${jobOrder}`}
                title={`Stitching ${activeSection.label}`}
                src={sectionSrc(section, jobOrder)}
                className="block h-[min(82vh,1000px)] min-h-[620px] w-full border-0 bg-white"
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function sectionSrc(section: StitchingSection, jobOrder: string) {
  if (section === "job-order") return "/aarupadai/stitching-job-order.html";
  if (section === "delivery") return "/aarupadai/stitching-job-order-issue-status.html";
  if (section === "voucher") {
    return `/aarupadai/stitching-piece-issued-voucher.html${jobOrder ? `?jobOrder=${encodeURIComponent(jobOrder)}` : ""}`;
  }
  return "about:blank";
}

function Overview({
  orders,
  issuedCount,
  onOpen,
}: {
  orders: StitchingJobOrder[];
  issuedCount: number;
  onOpen: (section: StitchingSection) => void;
}) {
  const stats = [
    { label: "Open job orders", value: String(MOCK_ORDERS.length), icon: FileText, tone: "text-[#B8C8FF]" },
    { label: "Work issued", value: String(issuedCount), icon: PackageCheck, tone: "text-[#A9BFFF]" },
    { label: "Awaiting issue", value: String(MOCK_ORDERS.length - issuedCount), icon: ClipboardList, tone: "text-[#DCE6FF]" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="glass border-[#DCE5FF]">
            <CardContent className="flex items-center justify-between p-4">
              <div><p className="text-sm text-[#5B6B8A]">{label}</p><p className="mt-1 text-2xl font-semibold text-[#173A8A]">{value}</p></div>
              <Icon className={`h-5 w-5 ${tone}`} />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="glass border-[#DCE5FF]">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#A9BFFF]">Start a workflow</p>
            <h2 className="mt-1 text-lg font-medium text-[#173A8A]">What would you like to do?</h2>
            <p className="mt-1 text-sm text-[#5B6B8A]">Each section keeps the existing stitching form and workflow.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="bg-[#173A8A] hover:bg-[#102A70]" onClick={() => onOpen("job-order")}><Scissors className="h-4 w-4" /> New job order</Button>
            <Button variant="outline" className="border-[#DCE5FF] bg-[#F4F7FF] text-[#173A8A] hover:bg-[#EEF3FF]" onClick={() => onOpen("delivery")}><ClipboardList className="h-4 w-4" /> Stitching delivery</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="glass border-[#DCE5FF]">
        <CardContent className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE5FF] px-5 py-4">
            <div><h2 className="font-medium text-[#173A8A]">Sample job orders</h2><p className="mt-1 text-xs text-[#5B6B8A]">Mock data for preview · not saved to your account</p></div>
            <Button variant="ghost" className="text-[#B8C8FF] hover:bg-[#F4F7FF] hover:text-[#173A8A]" onClick={() => onOpen("delivery")}>
              Open delivery <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-[#5B6B8A]">
                <tr className="border-b border-[#E8EDFA]"><th className="px-5 py-3 font-medium">Job order</th><th className="px-4 py-3 font-medium">Unit / article</th><th className="px-4 py-3 font-medium">PO</th><th className="px-4 py-3 text-right font-medium">Quantity</th><th className="px-4 py-3 text-right font-medium">Amount</th><th className="px-5 py-3 font-medium">Status</th></tr>
              </thead>
              <tbody>
                {MOCK_ORDERS.map((order) => (
                  <tr key={order.jobOrderNumber} className="border-b border-[#E8EDFA] last:border-0">
                    <td className="px-5 py-3 font-medium text-[#B8C8FF]">{order.jobOrderNumber}</td>
                    <td className="px-4 py-3"><span className="block text-[#173A8A]">{order.unitName}</span><span className="text-xs text-[#5B6B8A]">{order.articleNumber} · {order.articleName}</span></td>
                    <td className="px-4 py-3 text-[#405579]">{order.purchaseOrderNumber}</td>
                    <td className="px-4 py-3 text-right text-[#405579]">{order.itemCount} {order.quantityUnit}</td>
                    <td className="px-4 py-3 text-right text-[#405579]">{formatINR(formatJobOrderAmount(order as StitchingJobOrder))}</td>
                    <td className="px-5 py-3"><StatusPill issued={order.issueStatus === "issued"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {orders.length > 0 && (
        <Card className="glass border-[#DCE5FF]">
          <CardContent className="p-0">
            <div className="border-b border-[#DCE5FF] px-5 py-4"><h2 className="font-medium text-[#173A8A]">Saved on this device</h2><p className="mt-1 text-xs text-[#5B6B8A]">Orders created with the existing job order form</p></div>
            <div className="divide-y divide-white/5">
              {orders.map((order) => (
                <div key={order.jobOrderNumber} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="font-medium text-[#B8C8FF]">{order.jobOrderNumber}</p><p className="mt-1 text-sm text-[#173A8A]">{order.unitName} · {order.articleName}</p><p className="mt-1 text-xs text-[#5B6B8A]">{order.purchaseOrderNumber} · {formatDateTimeIST(order.createdAt)}</p></div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end"><div className="text-right"><p className="text-sm font-medium text-[#173A8A]">{formatINR(formatJobOrderAmount(order))}</p><p className="text-xs text-[#5B6B8A]">{order.itemCount} {order.quantityUnit}</p></div><Button size="sm" variant="outline" className="border-[#DCE5FF] bg-[#F4F7FF] text-[#173A8A] hover:bg-[#EEF3FF]" onClick={() => onOpen("delivery")}>Open delivery <ArrowRight className="h-3.5 w-3.5" /></Button></div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="glass border-[#DCE5FF]">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-medium text-[#173A8A]">Piece issue vouchers</p><p className="mt-1 text-sm text-[#173A8A]/50">Open the voucher section to choose an order or continue from a delivery issue.</p></div>
          <Button variant="outline" className="border-[#DCE5FF] bg-[#F4F7FF] text-[#173A8A] hover:bg-[#EEF3FF]" onClick={() => onOpen("voucher")}><PackageCheck className="h-4 w-4" /> Open vouchers</Button>
        </CardContent>
      </Card>
    </div>
  );
}

function StatusPill({ issued }: { issued: boolean }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${issued ? "bg-[#173A8A]/25 text-[#A9BFFF]" : "bg-[#173A8A]/25 text-[#DCE6FF]"}`}>
      {issued ? "Issued" : "Awaiting issue"}
    </span>
  );
}
