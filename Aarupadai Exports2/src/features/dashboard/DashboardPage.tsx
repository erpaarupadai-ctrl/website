import React, { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Camera,
  ClipboardCheck,
  FileSpreadsheet,
  Lock,
  Package,
  ShieldAlert,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import {
  daysSince,
  formatDateIST,
  formatDateTimeIST,
  formatINR,
  formatMeters,
  round2,
  sum2,
} from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";
import { isBillPayable } from "@/lib/store/verification";

export function DashboardPage() {
  const { user, roles, hasRole } = useAuth();
  const { state, vendorBalances } = useErpStore();

  const todayStr = formatDateIST(new Date());
  const billsToday = state.bills.filter((b) => formatDateIST(b.received_at) === todayStr);
  const deniedToday = billsToday.filter(
    (b) => b.status === "denied" || b.status === "verified_fail",
  );
  const pendingPoApprovals = state.purchaseOrders.filter((p) => p.status === "pending_approval");
  const pendingQc = state.qcInspections.filter((q) => q.status === "pending");
  const lockedPaymentsAmt = sum2(
    state.bills.filter((b) => !b.paid_at && !isBillPayable(b).payable).map((b) => b.amount ?? 0),
  );
  const totalPendingMeters = sum2(vendorBalances.map((r) => r.meters_pending));

  const overrideRequests = state.bills.filter((b) => b.status === "override_requested");
  const agingOver30 = vendorBalances.filter((r) => r.age_days >= 30 && r.meters_pending > 0);
  const deniedOlder24h = state.bills.filter(
    (b) =>
      (b.status === "denied" || b.status === "verified_fail") &&
      Date.now() - new Date(b.received_at).getTime() > 86400_000,
  );

  // Charts data
  const vendorSentReceivedData = useMemo(() => {
    return state.vendors.slice(0, 5).map((v) => {
      const rows = vendorBalances.filter((r) => r.vendor_id === v.id);
      return {
        vendor: v.name.split(" ")[0] ?? v.name,
        sent: round2(sum2(rows.map((r) => r.meters_sent))),
        received: round2(sum2(rows.map((r) => r.meters_received))),
      };
    });
  }, [state.vendors, vendorBalances]);

  const agingBucketsData = useMemo(() => {
    const active = vendorBalances.filter((r) => r.meters_pending > 0);
    return [
      { bucket: "0-10d", meters: sum2(active.filter((r) => r.age_days <= 10).map((r) => r.meters_pending)) },
      { bucket: "11-30d", meters: sum2(active.filter((r) => r.age_days >= 11 && r.age_days <= 30).map((r) => r.meters_pending)) },
      { bucket: "31-40d", meters: sum2(active.filter((r) => r.age_days >= 31 && r.age_days <= 40).map((r) => r.meters_pending)) },
      { bucket: "40+d", meters: sum2(active.filter((r) => r.age_days > 40).map((r) => r.meters_pending)) },
    ];
  }, [vendorBalances]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Welcome, ${user?.full_name ?? "Team"} (${roles.join(", ")})`}
        title="Operations Command Center"
        subtitle="Live textile procurement, AI gatekeeper exceptions, pending job-work fabric, and payment locks."
        actions={
          hasRole(["owner", "admin", "store"]) && (
            <Link to="/receive">
              <Button>
                <Camera className="h-4 w-4" />
                Receive Bill (Camera)
              </Button>
            </Link>
          )
        }
      />

      {/* Top Row of Glass StatCards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Bills Today" value={billsToday.length} icon={Camera} />
        <StatCard
          label="Denied Today"
          value={deniedToday.length}
          icon={ShieldAlert}
          highlight={deniedToday.length > 0 ? "danger" : "default"}
        />
        <StatCard
          label="Pending POs"
          value={pendingPoApprovals.length}
          icon={FileSpreadsheet}
          highlight="orange"
        />
        <StatCard
          label="Pending QC"
          value={pendingQc.length}
          icon={ClipboardCheck}
          highlight="warning"
        />
        <StatCard
          label="Payments Locked"
          value={formatINR(lockedPaymentsAmt)}
          icon={Lock}
          highlight="danger"
        />
        <StatCard
          label="Pending Fabric"
          value={formatMeters(totalPendingMeters)}
          icon={Package}
          highlight="orange"
        />
      </div>

      {/* Needs Your Attention Panel */}
      <Card className="glass-orange">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-[#FF8A3D]" />
            Needs Your Attention
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {pendingPoApprovals.map((po) => (
            <div
              key={po.id}
              className="flex items-center justify-between rounded-xl bg-black/30 px-4 py-3 text-xs"
            >
              <div>
                <div className="font-medium text-white">PO Approval: {po.po_number}</div>
                <div className="text-white/65">{formatINR(po.total_amount)}</div>
              </div>
              <Link to="/purchase-orders/$poId" params={{ poId: po.id }}>
                <Button size="sm">Review</Button>
              </Link>
            </div>
          ))}
          {overrideRequests.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between rounded-xl bg-black/30 px-4 py-3 text-xs"
            >
              <div>
                <div className="font-medium text-amber-200">
                  Override Requested: {b.invoice_number ?? b.id}
                </div>
                <div className="text-white/65 truncate max-w-[240px]">
                  {b.override_request_reason}
                </div>
              </div>
              <Link to="/bills/$billId" params={{ billId: b.id }}>
                <Button size="sm" variant="secondary">
                  Decide
                </Button>
              </Link>
            </div>
          ))}
          {agingOver30.map((r) => (
            <div
              key={`${r.vendor_id}-${r.lot_id}`}
              className="flex items-center justify-between rounded-xl bg-black/30 px-4 py-3 text-xs"
            >
              <div>
                <div className="font-medium text-red-200">
                  Aging Fabric ({r.age_days}d): {r.lot_number}
                </div>
                <div className="text-white/65">
                  {r.vendor_name} • {formatMeters(r.meters_pending)}
                </div>
              </div>
              <Link to="/fabric-tracker">
                <Button size="sm" variant="outline">
                  Inspect
                </Button>
              </Link>
            </div>
          ))}
          {deniedOlder24h.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between rounded-xl bg-black/30 px-4 py-3 text-xs"
            >
              <div>
                <div className="font-medium text-red-200">
                  Denied &gt;24h ({daysSince(b.received_at)}d): {b.invoice_number ?? b.id}
                </div>
                <div className="text-white/65">{b.supplier_name_raw}</div>
              </div>
              <Link to="/bills/$billId" params={{ billId: b.id }}>
                <Button size="sm" variant="destructive">
                  Fix
                </Button>
              </Link>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Responsive Recharts Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Meters Sent vs Received by Vendor</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vendorSentReceivedData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="vendor" tick={{ fill: "#fff", fontSize: 12 }} />
                <YAxis tick={{ fill: "#fff", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "rgba(16,16,20,0.92)",
                    border: "1px solid rgba(255,255,255,0.16)",
                    borderRadius: 12,
                    color: "#fff",
                  }}
                />
                <Bar dataKey="sent" name="Sent (m)" fill="#E65100" radius={[6, 6, 0, 0]} />
                <Bar dataKey="received" name="Received (m)" fill="#FFFFFF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending Fabric Aging Buckets (m)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingBucketsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="bucket" tick={{ fill: "#fff", fontSize: 12 }} />
                <YAxis tick={{ fill: "#fff", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "rgba(16,16,20,0.92)",
                    border: "1px solid rgba(255,255,255,0.16)",
                    borderRadius: 12,
                    color: "#fff",
                  }}
                />
                <Bar dataKey="meters" name="Pending (m)" fill="#FF8A3D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity Feed */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity (Audit Log)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {state.auditLog.slice(0, 8).map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs"
            >
              <div className="space-x-2">
                <StatusBadge status={entry.details.override ? "override_approved" : "active"} label={entry.action} />
                <span className="font-medium text-white">{entry.user_name}</span>
                <span className="text-white/70">{entry.details.summary ?? entry.entity_id}</span>
              </div>
              <span className="text-white/50">{formatDateTimeIST(entry.created_at)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
