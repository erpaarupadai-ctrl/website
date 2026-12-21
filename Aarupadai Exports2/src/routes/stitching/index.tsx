import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  FilePlus2,
  FileText,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  Scissors,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatINR, formatDateTimeIST } from "@/lib/format";
import { defaultLandingPathForRoles, useAuth } from "@/lib/auth";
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
  head: () => ({ meta: [{ title: "Stitching | Aarupadai Export" }] }),
  component: () => <StitchingWorkspaceGate><StitchingPage /></StitchingWorkspaceGate>,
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

function StitchingWorkspaceGate({ children }: { children: ReactNode }) {
  const { isAuthenticated, isPendingApproval, isLoading, canAccessRoute, roles, user, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) void navigate({ to: "/login", replace: true });
    else if (isPendingApproval) void navigate({ to: "/pending", replace: true });
  }, [isAuthenticated, isLoading, isPendingApproval, navigate]);

  if (isLoading) {
    return <main className="app-backdrop flex min-h-screen items-center justify-center text-sm text-white/70">Loading Stitching workspace…</main>;
  }
  if (!isAuthenticated || isPendingApproval) return null;
  if (!canAccessRoute("stitching")) {
    return (
      <main className="app-backdrop flex min-h-screen items-center justify-center p-6 text-white">
        <div className="glass max-w-lg rounded-2xl p-8 text-center">
          <h1 className="text-xl font-semibold">Stitching access restricted</h1>
          <p className="mt-2 text-sm text-white/65">Your current role ({roles.join(", ")}) cannot access the Stitching department.</p>
          <Button className="mt-5 bg-[#173A8A] hover:bg-[#102A70]" onClick={() => void navigate({ to: defaultLandingPathForRoles(roles) })}>Go to your workspace</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="app-backdrop min-h-screen w-full text-white">
      <header className="flex h-[68px] items-center justify-between border-b border-white/10 bg-[#07152b]/80 px-4 sm:px-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#173A8A] text-sm font-bold">AE</div>
          <div><p className="text-sm font-semibold tracking-wide text-white">Aarupadai Export</p><p className="text-[10px] uppercase tracking-[0.2em] text-[#A9BFFF]">Stitching Department</p></div>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-white/65 sm:inline">{user?.full_name ?? "Stitching user"}</span>
          <Button
            variant="ghost"
            size="sm"
            className="text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => void signOut().then(() => navigate({ to: "/login", replace: true }))}
          >
            <LogOut className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1800px] px-3 py-5 sm:px-6 lg:px-8">
        {children}
      </div>
    </main>
  );
}

function StitchingPage() {
  const [orders, setOrders] = useState<StitchingJobOrder[]>([]);
  const { section, jobOrder } = Route.useSearch();
  const navigate = Route.useNavigate();

  useEffect(() => setOrders(readStitchingJobOrders()), []);

  const openSection = (next: StitchingSection) => {
    void navigate({ search: { section: next, jobOrder: next === "voucher" ? jobOrder : "" } });
  };

  const activeSection = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];
  const issuedCount = MOCK_ORDERS.filter((order) => order.issueStatus === "issued").length;

  return (
    <div className="space-y-5">
      <PageHeader
        className="[&>div>p]:text-[#A9BFFF]"
        eyebrow="Production department"
        title="Stitching workspace"
        subtitle="Create job orders, issue work to stitching units, and record piece delivery from one place."
      />

      <div className="grid gap-5 lg:grid-cols-[238px_minmax(0,1fr)]">
        <aside className="glass h-fit rounded-2xl border border-white/10 p-3 lg:sticky lg:top-5">
          <div className="mb-3 px-3 pt-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A9BFFF]">Stitching</p>
            <p className="mt-1 text-xs text-white/50">Department sections</p>
          </div>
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
                  className={`flex min-w-[185px] items-center gap-3 rounded-xl px-3 py-3 text-left transition lg:min-w-0 ${
                    active
                      ? "bg-[#173A8A] text-white shadow-lg shadow-blue-950/25"
                      : "text-white/70 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className={`h-5 w-5 shrink-0 ${active ? "text-[#B8C8FF]" : "text-white/55"}`} />
                  <span className="min-w-0">
                    <span className="block whitespace-nowrap text-sm font-medium">{item.label}</span>
                    <span className={`mt-0.5 block whitespace-nowrap text-xs ${active ? "text-white/70" : "text-white/40"}`}>
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
          <div className="mt-4 hidden rounded-xl border border-white/10 bg-white/[0.03] p-3 lg:block">
            <div className="flex items-center gap-2 text-xs font-medium text-white/75">
              <BadgeCheck className="h-4 w-4 text-emerald-300" /> Workflow
            </div>
            <p className="mt-2 text-xs leading-5 text-white/45">Job order → delivery issue → piece issued voucher</p>
          </div>
        </aside>

        <section className="min-w-0">
          {section === "overview" ? (
            <Overview orders={orders} issuedCount={issuedCount} onOpen={openSection} />
          ) : (
            <div className="glass overflow-hidden rounded-2xl border border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#A9BFFF]">Stitching workflow</p>
                  <h2 className="mt-1 text-lg font-medium text-white">{activeSection.label}</h2>
                </div>
                <Button variant="outline" className="border-white/15 bg-white/5 text-white hover:bg-white/10" onClick={() => openSection("overview")}>
                  Back to overview
                </Button>
              </div>
              <iframe
                key={`${section}-${jobOrder}`}
                title={`Stitching ${activeSection.label}`}
                src={sectionSrc(section, jobOrder)}
                className="block h-[min(76vh,900px)] min-h-[620px] w-full border-0 bg-[#f3f6fc]"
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
    { label: "Work issued", value: String(issuedCount), icon: PackageCheck, tone: "text-emerald-300" },
    { label: "Awaiting issue", value: String(MOCK_ORDERS.length - issuedCount), icon: ClipboardList, tone: "text-amber-300" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="glass border-white/10">
            <CardContent className="flex items-center justify-between p-4">
              <div><p className="text-sm text-white/55">{label}</p><p className="mt-1 text-2xl font-semibold text-white">{value}</p></div>
              <Icon className={`h-5 w-5 ${tone}`} />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="glass border-white/10">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#A9BFFF]">Start a workflow</p>
            <h2 className="mt-1 text-lg font-medium text-white">What would you like to do?</h2>
            <p className="mt-1 text-sm text-white/55">Each section keeps the existing stitching form and workflow.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="bg-[#173A8A] hover:bg-[#102A70]" onClick={() => onOpen("job-order")}><Scissors className="h-4 w-4" /> New job order</Button>
            <Button variant="outline" className="border-white/15 bg-white/5 text-white hover:bg-white/10" onClick={() => onOpen("delivery")}><ClipboardList className="h-4 w-4" /> Stitching delivery</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="glass border-white/10">
        <CardContent className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-4">
            <div><h2 className="font-medium text-white">Sample job orders</h2><p className="mt-1 text-xs text-white/45">Mock data for preview · not saved to your account</p></div>
            <Button variant="ghost" className="text-[#B8C8FF] hover:bg-white/5 hover:text-white" onClick={() => onOpen("delivery")}>
              Open delivery <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-white/45">
                <tr className="border-b border-white/5"><th className="px-5 py-3 font-medium">Job order</th><th className="px-4 py-3 font-medium">Unit / article</th><th className="px-4 py-3 font-medium">PO</th><th className="px-4 py-3 text-right font-medium">Quantity</th><th className="px-4 py-3 text-right font-medium">Amount</th><th className="px-5 py-3 font-medium">Status</th></tr>
              </thead>
              <tbody>
                {MOCK_ORDERS.map((order) => (
                  <tr key={order.jobOrderNumber} className="border-b border-white/5 last:border-0">
                    <td className="px-5 py-3 font-medium text-[#B8C8FF]">{order.jobOrderNumber}</td>
                    <td className="px-4 py-3"><span className="block text-white">{order.unitName}</span><span className="text-xs text-white/45">{order.articleNumber} · {order.articleName}</span></td>
                    <td className="px-4 py-3 text-white/65">{order.purchaseOrderNumber}</td>
                    <td className="px-4 py-3 text-right text-white/75">{order.itemCount} {order.quantityUnit}</td>
                    <td className="px-4 py-3 text-right text-white/75">{formatINR(formatJobOrderAmount(order as StitchingJobOrder))}</td>
                    <td className="px-5 py-3"><StatusPill issued={order.issueStatus === "issued"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {orders.length > 0 && (
        <Card className="glass border-white/10">
          <CardContent className="p-0">
            <div className="border-b border-white/10 px-5 py-4"><h2 className="font-medium text-white">Saved on this device</h2><p className="mt-1 text-xs text-white/45">Orders created with the existing job order form</p></div>
            <div className="divide-y divide-white/5">
              {orders.map((order) => (
                <div key={order.jobOrderNumber} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="font-medium text-[#B8C8FF]">{order.jobOrderNumber}</p><p className="mt-1 text-sm text-white">{order.unitName} · {order.articleName}</p><p className="mt-1 text-xs text-white/45">{order.purchaseOrderNumber} · {formatDateTimeIST(order.createdAt)}</p></div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end"><div className="text-right"><p className="text-sm font-medium text-white">{formatINR(formatJobOrderAmount(order))}</p><p className="text-xs text-white/45">{order.itemCount} {order.quantityUnit}</p></div><Button size="sm" variant="outline" className="border-white/15 bg-white/5 text-white hover:bg-white/10" onClick={() => onOpen("delivery")}>Open delivery <ArrowRight className="h-3.5 w-3.5" /></Button></div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="glass border-white/10">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-medium text-white">Piece issue vouchers</p><p className="mt-1 text-sm text-white/50">Open the voucher section to choose an order or continue from a delivery issue.</p></div>
          <Button variant="outline" className="border-white/15 bg-white/5 text-white hover:bg-white/10" onClick={() => onOpen("voucher")}><PackageCheck className="h-4 w-4" /> Open vouchers</Button>
        </CardContent>
      </Card>
    </div>
  );
}

function StatusPill({ issued }: { issued: boolean }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${issued ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-200"}`}>
      {issued ? "Issued" : "Awaiting issue"}
    </span>
  );
}
